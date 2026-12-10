'use strict';

const { app, BrowserWindow, dialog, ipcMain, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

let mainWindow;
let splashWindow;

const appEntry = path.resolve(__dirname, '../../build/web/index.html');
const logoPath = path.resolve(__dirname, '../assets/logo.png');
const splashPath = path.resolve(__dirname, '../assets/splash.png');

function closeSplashWindow() {
    if (splashWindow && !splashWindow.isDestroyed()) {
        splashWindow.close();
    }

    splashWindow = null;
}

function createSplashWindow() {
    if (!fs.existsSync(splashPath)) return;

    splashWindow = new BrowserWindow({
        width: 960,
        height: 540,
        show: false,
        frame: false,
        resizable: false,
        movable: false,
        center: true,
        skipTaskbar: true,
        backgroundColor: '#1d1f20',
        ...(fs.existsSync(logoPath) ? { icon: logoPath } : {}),
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
        }
    });

    const imageUrl = require('node:url').pathToFileURL(splashPath).href;
    const splashHtml = `<!doctype html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        * { box-sizing: border-box; }
        html, body { width: 100%; height: 100%; margin: 0; overflow: hidden; background: #1d1f20; }
        img { display: block; width: 100%; height: 100%; object-fit: contain; }
    </style>
</head>
<body><img src="${imageUrl}" alt="Lampa Next"></body>
</html>`;

    splashWindow.once('ready-to-show', () => {
        if (splashWindow && !splashWindow.isDestroyed() && (!mainWindow || !mainWindow.isVisible())) {
            splashWindow.show();
        }
    });

    splashWindow.on('closed', () => {
        splashWindow = null;
    });

    splashWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(splashHtml)).catch((error) => {
        console.warn('[Desktop] Не удалось открыть заставку:', error);
        closeSplashWindow();
    });
}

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
        ...(fs.existsSync(logoPath) ? { icon: logoPath } : {}),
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
        closeSplashWindow();
        mainWindow.show();
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });

    const window = mainWindow;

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

        closeSplashWindow();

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

    createSplashWindow();
    createWindow();
    watchDevelopmentBuild();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('before-quit', () => {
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
