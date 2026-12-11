'use strict';

const { app, BrowserWindow, dialog, ipcMain, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const createTorrServerManager = require('./torrserver-manager');
const initializeAppUpdater = require('./app-updater');

// Lampa Next: отдельная папка пользовательских данных
app.setName('Lampa Next');

const userDataPath = path.join(
    app.getPath('appData'),
    'Lampa Next'
);

fs.mkdirSync(userDataPath, { recursive: true });
app.setPath('userData', userDataPath);


let mainWindow;
let externalPlayerPath = null;
let externalPlayerProcess = null;
let torrServerManager = null;

const externalPlayerConfigPath = path.join(userDataPath, 'external-player.json');

try {
    const savedPlayer = JSON.parse(fs.readFileSync(externalPlayerConfigPath, 'utf8'));
    if (typeof savedPlayer.path === 'string' && path.isAbsolute(savedPlayer.path)) {
        externalPlayerPath = savedPlayer.path;
    }
} catch (error) {
    // Плеер ещё не выбран или настройки отсутствуют.
}

function isTrustedMainFrame(event) {
    return Boolean(
        mainWindow &&
        !mainWindow.isDestroyed() &&
        event.sender === mainWindow.webContents &&
        event.senderFrame === event.sender.mainFrame
    );
}

function getExternalPlayerMediaUrl(rawUrl, rawFileName) {
    const parsedUrl = new URL(rawUrl);

    // GST HLS нужен встроенному плееру Lampa, но внешние плееры
    // надёжнее работают с обычным потоком TorrServer.
    const gstPlaylistMatch = parsedUrl.pathname.match(/^\/gst\/([a-f0-9]+)\/master\.m3u8$/i);
    if (!gstPlaylistMatch) return parsedUrl.href;

    const fileIndex = parsedUrl.searchParams.get('index');
    if (fileIndex === null || !/^\d+$/.test(fileIndex)) return parsedUrl.href;

    const fileName = typeof rawFileName === 'string'
        ? rawFileName.replace(/\\/g, '/').split('/').pop().trim()
        : '';

    if (!fileName) {
        return new URL(`/play/${gstPlaylistMatch[1]}/${fileIndex}`, parsedUrl.origin).href;
    }

    const streamUrl = new URL(`/stream/${encodeURIComponent(fileName)}`, parsedUrl.origin);
    streamUrl.searchParams.set('link', gstPlaylistMatch[1]);
    streamUrl.searchParams.set('index', fileIndex);
    streamUrl.searchParams.set('play', '');
    return streamUrl.href;
}

function getExternalPlayerArgs(executablePath, mediaUrl) {
    const executable = path.basename(executablePath).toLowerCase();

    if (executable === 'vlc.exe') {
        return ['--fullscreen', '--play-and-exit', mediaUrl];
    }

    if (['mpv.exe', 'mpvnet.exe'].includes(executable)) {
        return ['--force-window=immediate', '--fullscreen', '--', mediaUrl];
    }

    if (['mpc-hc.exe', 'mpc-be.exe', 'mpc-qt.exe'].includes(executable)) {
        return [mediaUrl, '/play', '/close', '/fullscreen'];
    }

    return [mediaUrl];
}

function registerTorrServerHandlers() {
    const handlers = {
        'lampa-desktop:torrserver-status': () => torrServerManager.status(),
        'lampa-desktop:torrserver-install-progress-state': () => torrServerManager.getInstallProgress(),
        'lampa-desktop:torrserver-check-updates': () => torrServerManager.checkUpdates(),
        'lampa-desktop:torrserver-install': (event) => torrServerManager.install(progress => {
            if (!event.sender.isDestroyed()) event.sender.send('lampa-desktop:torrserver-install-progress', progress);
        }),
        'lampa-desktop:torrserver-start': () => torrServerManager.start(),
        'lampa-desktop:torrserver-stop': () => torrServerManager.stop(),
        'lampa-desktop:torrserver-restart': () => torrServerManager.restart(),
        'lampa-desktop:torrserver-autostart': (_event, enabled) => {
            if (typeof enabled !== 'boolean') return torrServerManager.status();
            return torrServerManager.toggleAutoStart(enabled);
        },
        'lampa-desktop:torrserver-open-folder': () => torrServerManager.openFolder(),
        'lampa-desktop:torrserver-open-logs': () => torrServerManager.openLogs(),
        'lampa-desktop:torrserver-uninstall': async () => {
            const result = await dialog.showMessageBox(mainWindow, {
                type: 'warning',
                buttons: ['Удалить', 'Отмена'],
                defaultId: 1,
                cancelId: 1,
                title: 'Удаление TorrServer GST',
                message: 'Удалить исполняемый файл TorrServer GST?',
                detail: 'Папки config и data останутся на компьютере. Их можно удалить вручную.'
            });

            if (result.response !== 0) return torrServerManager.status();
            return torrServerManager.uninstall();
        }
    };

    Object.entries(handlers).forEach(([channel, handler]) => {
        ipcMain.handle(channel, (event, ...args) => {
            if (!isTrustedMainFrame(event)) return null;
            return handler(event, ...args);
        });
    });
}

function registerExternalPlayerHandlers() {
    ipcMain.handle('lampa-desktop:select-external-player', async (event) => {
        if (!isTrustedMainFrame(event)) return null;

        const result = await dialog.showOpenDialog(mainWindow, {
            title: 'Выберите внешний видеоплеер',
            buttonLabel: 'Выбрать',
            properties: ['openFile'],
            filters: [{ name: 'Программы Windows', extensions: ['exe'] }]
        });

        if (result.canceled || !result.filePaths.length) return null;

        const selectedPath = result.filePaths[0];

        try {
            if (path.extname(selectedPath).toLowerCase() !== '.exe' || !fs.statSync(selectedPath).isFile()) {
                return null;
            }

            externalPlayerPath = selectedPath;
            fs.writeFileSync(
                externalPlayerConfigPath,
                JSON.stringify({ path: selectedPath }, null, 2),
                'utf8'
            );

            return { name: path.basename(selectedPath) };
        } catch (error) {
            console.error('[Desktop] Не удалось сохранить выбранный плеер:', error);
            return null;
        }
    });

    ipcMain.handle('lampa-desktop:play-external', async (event, rawUrl, rawFileName) => {
        if (!isTrustedMainFrame(event)) {
            return { ok: false, message: 'Запрос запуска плеера отклонён.' };
        }

        if (typeof rawUrl !== 'string' || rawUrl.length > 8192) {
            return { ok: false, message: 'Некорректная ссылка на видео.' };
        }

        let mediaUrl;

        try {
            const parsedUrl = new URL(rawUrl);
            if (!['http:', 'https:', 'rtsp:', 'rtmp:', 'udp:'].includes(parsedUrl.protocol)) {
                return { ok: false, message: 'Тип ссылки на видео не поддерживается.' };
            }
            mediaUrl = getExternalPlayerMediaUrl(parsedUrl.href, rawFileName);
        } catch (error) {
            return { ok: false, message: 'Некорректная ссылка на видео.' };
        }

        if (!externalPlayerPath || !path.isAbsolute(externalPlayerPath)) {
            return { ok: false, message: 'Сначала выберите внешний плеер в настройках.' };
        }

        try {
            if (!fs.existsSync(externalPlayerPath) || !fs.statSync(externalPlayerPath).isFile()) {
                externalPlayerPath = null;
                return { ok: false, message: 'Выбранный плеер не найден. Выберите его заново в настройках.' };
            }

            if (externalPlayerProcess && !externalPlayerProcess.killed) {
                externalPlayerProcess.kill();
            }

            const args = getExternalPlayerArgs(externalPlayerPath, mediaUrl);
            const child = require('node:child_process').spawn(externalPlayerPath, args, {
                shell: false,
                windowsHide: false,
                stdio: 'ignore'
            });

            externalPlayerProcess = child;

            child.once('error', (error) => {
                console.error('[Desktop] Ошибка запуска внешнего плеера:', error);
                if (externalPlayerProcess === child) externalPlayerProcess = null;
            });

            child.once('close', () => {
                if (externalPlayerProcess === child) externalPlayerProcess = null;
            });

            return await new Promise((resolve) => {
                child.once('spawn', () => resolve({ ok: true }));
                child.once('error', () => resolve({ ok: false, message: 'Не удалось запустить выбранный плеер.' }));
            });
        } catch (error) {
            console.error('[Desktop] Не удалось запустить внешний плеер:', error);
            return { ok: false, message: 'Не удалось запустить выбранный плеер.' };
        }
    });
}

const appEntry = path.resolve(__dirname, '../../build/web/index.html');
const iconPath = path.resolve(__dirname, '../assets/icon.ico');

function createWindow() {
    if (!fs.existsSync(appEntry)) {
        dialog.showErrorBox(
            'Lampa Next Desktop',
            'Не найдена собранная версия Lampa.\n\nСначала выполните команду: npm run desktop:build'
        );

        app.quit();
        return;
    }

    mainWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        minWidth: 800,
        minHeight: 600,
        show: false,
        autoHideMenuBar: true,
        backgroundColor: '#1d1f20',
        ...(fs.existsSync(iconPath) ? { icon: iconPath } : {}),
        ...(process.platform === 'win32' ? {
            titleBarStyle: 'hidden'
        } : {}),
        webPreferences: {
            preload: path.join(__dirname, '../preload/index.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
        }
    });

    mainWindow.on('maximize', () => {
        if (!mainWindow.isDestroyed()) {
            mainWindow.webContents.send('lampa-desktop:maximized', true);
        }
    });

    mainWindow.on('unmaximize', () => {
        if (!mainWindow.isDestroyed()) {
            mainWindow.webContents.send('lampa-desktop:maximized', false);
        }
    });

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });

    const window = mainWindow;

    // F11 управляет тем же HTML Fullscreen API, что и кнопка полноэкранного режима в Lampa.
    // userGesture=true сохраняет право Chromium на вызов requestFullscreen().
    window.webContents.on('before-input-event', (event, input) => {
        if (input.type !== 'keyDown' || input.key !== 'F11' || input.isAutoRepeat) return;

        event.preventDefault();

        window.webContents.executeJavaScript(
            `(async () => {
                if (document.fullscreenElement) {
                    await document.exitFullscreen();
                } else {
                    await document.documentElement.requestFullscreen();
                }
            })()`,
            true
        ).catch((error) => {
            console.warn('[Desktop] Не удалось переключить полноэкранный режим:', error);
        });
    });

    if (process.env.LAMPA_DEV === '1') {
        window.webContents.on('before-input-event', (event, input) => {
            if (input.type !== 'keyDown' || input.isAutoRepeat) return;

            const isF12 = input.key === 'F12';
            const isCtrlShiftI =
                input.control &&
                input.shift &&
                !input.alt &&
                !input.meta &&
                input.key.toLowerCase() === 'i';

            if (isF12 || isCtrlShiftI) {
                event.preventDefault();
                window.webContents.toggleDevTools();
            }
        });
    }
    let isClosing = false;

    window.once('close', () => {
        isClosing = true;
    });

    window.loadFile(appEntry).catch((error) => {
        const isAborted =
            error?.code === 'ERR_ABORTED' ||
            error?.errno === -3 ||
            /ERR_ABORTED\s*\(-3\)/i.test(error?.message || '');

        if (isClosing || isAborted || window.isDestroyed() || mainWindow !== window) {
            return;
        }

        dialog.showErrorBox(
            'Lampa Next Desktop',
            'Не удалось открыть Lampa.\n\n' + error.message
        );
    });
}

let reloadWatcher;
let reloadTimer;

const RELOAD_DEBOUNCE_MS = 300;

function watchDevelopmentBuild() {
    if (process.env.LAMPA_DEV !== '1') return;

    const reloadSignal = path.resolve(__dirname, '../../build/web/.desktop-reload');

    try {
        // Следим за каталогом, потому что файл-сигнал создаётся после первой сборки.
        // На Windows одно изменение может породить несколько событий fs.watch,
        // поэтому объединяем их в один перезапуск окна.
        reloadWatcher = fs.watch(path.dirname(reloadSignal), (eventType, filename) => {
            if (!filename || filename.toString() !== '.desktop-reload') return;

            clearTimeout(reloadTimer);

            reloadTimer = setTimeout(() => {
                reloadTimer = null;

                if (!mainWindow || mainWindow.isDestroyed()) return;

                const reloadMessage = '[RELOAD] Lampa window refreshed.';
                console.log(
                    process.stdout.isTTY && !process.env.NO_COLOR
                        ? '\u001b[32;1m' + reloadMessage + '\u001b[0m'
                        : reloadMessage
                );
                mainWindow.webContents.reload();
            }, RELOAD_DEBOUNCE_MS);
        });
    } catch (error) {
        console.error('[Desktop] Не удалось включить отслеживание сборки:', error);
    }
}

app.whenReady().then(() => {
    registerExternalPlayerHandlers();

    torrServerManager = createTorrServerManager(userDataPath, require('electron').shell);
    registerTorrServerHandlers();
    torrServerManager.startOnLaunch();

    if (process.platform === 'win32') {
        ipcMain.handle('lampa-desktop:window-control', (event, action) => {
            const window = BrowserWindow.fromWebContents(event.sender);

            if (!window || window !== mainWindow || window.isDestroyed()) {
                return null;
            }

            switch (action) {
                case 'minimize':
                    window.minimize();
                    return null;
                case 'toggle-maximize':
                    if (window.isMaximized()) {
                        window.unmaximize();
                    } else {
                        window.maximize();
                    }
                    return window.isMaximized();
                case 'is-maximized':
                    return window.isMaximized();
                case 'close':
                    window.close();
                    return null;
                default:
                    return null;
            }
        });
    }

    session.defaultSession.webRequest.onErrorOccurred(
        { urls: ['<all_urls>'] },
        (details) => {
            if (
                details.error.includes('ERR_CONNECTION_RESET') ||
                details.error.includes('ERR_SSL') ||
                details.error.includes('ERR_CERT')
            ) {
                console.warn(
                    process.env.NO_COLOR ? '[NET ERROR]' : '\u001b[31;1m[NET ERROR]\u001b[0m',
                    details.error,
                    details.resourceType,
                    details.url
                );
            }
        }
    );

    createWindow();
    initializeAppUpdater({ app, ipcMain, getWindow: () => mainWindow, isTrustedMainFrame });
    watchDevelopmentBuild();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('before-quit', () => {
    if (torrServerManager) torrServerManager.shutdown();
    if (reloadTimer) {
        clearTimeout(reloadTimer);
        reloadTimer = null;
    }

    if (reloadWatcher) {
        reloadWatcher.close();
        reloadWatcher = null;
    }
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
