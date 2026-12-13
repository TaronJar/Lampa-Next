'use strict';

const { autoUpdater } = require('electron-updater');
const fs = require('fs');
const path = require('path');

module.exports = function initializeAppUpdater({ app, ipcMain, getWindow, isTrustedMainFrame }) {
    const preferencesPath = path.join(app.getPath('userData'), 'app-updater-preferences.json');
    let autoDownloadEnabled = false;

    try {
        const preferences = JSON.parse(fs.readFileSync(preferencesPath, 'utf8'));
        autoDownloadEnabled = preferences.autoDownloadEnabled === true;
    } catch (error) {
        // Отсутствующий или повреждённый файл настроек означает безопасный режим: авто-загрузка выключена.
    }

    const state = {
        currentVersion: app.getVersion(),
        autoDownloadEnabled,
        status: 'idle',
        availableVersion: null,
        progress: 0,
        transferred: 0,
        total: 0,
        bytesPerSecond: 0,
        etaSeconds: null,
        error: null
    };

    let checkInProgress = false;
    let downloadInProgress = false;

    function getState() {
        return { ...state };
    }

    function publishState() {
        const window = getWindow();
        if (window && !window.isDestroyed()) {
            window.webContents.send('lampa-desktop:app-updater-state', getState());
        }
    }

    function setState(patch) {
        Object.assign(state, patch);
        publishState();
    }


    if (app.isPackaged && process.platform === 'win32') {
        autoUpdater.autoDownload = false;
        autoUpdater.autoInstallOnAppQuit = false;

        autoUpdater.on('checking-for-update', () => {
            setState({ status: 'checking', error: null });
        });

        autoUpdater.on('update-available', (info) => {
            setState({
                status: 'available',
                availableVersion: info?.version || null,
                progress: 0,
                transferred: 0,
                total: 0,
                bytesPerSecond: 0,
                etaSeconds: null,
                error: null
            });

            const window = getWindow();
            if (info?.version && window && !window.isDestroyed()) {
                window.webContents.send('lampa-desktop:app-update-available', { version: info.version });
            }

            if (autoDownloadEnabled) {
                downloadUpdate().catch((error) => {
                    console.warn('[Updater] Не удалось автоматически скачать обновление:', error);
                });
            }
        });

        autoUpdater.on('update-not-available', () => {
            setState({
                status: 'current',
                availableVersion: null,
                progress: 0,
                error: null
            });
        });

        autoUpdater.on('download-progress', (progress) => {
            const percent = Math.max(0, Math.min(100, Number(progress.percent) || 0));
            const transferred = Math.max(0, Number(progress.transferred) || 0);
            const total = Math.max(0, Number(progress.total) || 0);
            const bytesPerSecond = Math.max(0, Number(progress.bytesPerSecond) || 0);
            const remainingBytes = Math.max(0, total - transferred);
            const etaSeconds = bytesPerSecond > 0 && total > 0
                ? Math.ceil(remainingBytes / bytesPerSecond)
                : null;

            setState({
                status: 'downloading',
                progress: percent,
                transferred,
                total,
                bytesPerSecond,
                etaSeconds,
                error: null
            });

            const window = getWindow();
            if (window && !window.isDestroyed()) {
                window.setProgressBar(percent / 100);
            }
        });

        autoUpdater.on('update-downloaded', (info) => {
            downloadInProgress = false;
            const window = getWindow();
            if (window && !window.isDestroyed()) window.setProgressBar(-1);

            setState({
                status: 'downloaded',
                availableVersion: info?.version || state.availableVersion,
                progress: 100,
                transferred: state.total || state.transferred,
                total: state.total,
                bytesPerSecond: 0,
                etaSeconds: 0,
                error: null
            });
        });

        autoUpdater.on('error', (error) => {
            checkInProgress = false;
            downloadInProgress = false;
            const window = getWindow();
            if (window && !window.isDestroyed()) window.setProgressBar(-1);

            console.warn('[Updater] Ошибка обновления:', error);
            setState({
                status: 'error',
                error: error?.message || 'Не удалось выполнить операцию обновления.'
            });
        });
    } else {
        state.status = 'unsupported';
    }

    async function checkForUpdates() {
        if (!app.isPackaged || process.platform !== 'win32') return getState();
        if (checkInProgress || downloadInProgress || state.status === 'downloaded') return getState();

        checkInProgress = true;
        setState({ status: 'checking', error: null });

        try {
            await autoUpdater.checkForUpdates();
        } catch (error) {
            setState({ status: 'error', error: error?.message || 'Не удалось проверить обновления.' });
        } finally {
            checkInProgress = false;
        }

        return getState();
    }

    async function downloadUpdate() {
        if (!app.isPackaged || process.platform !== 'win32') return getState();
        if (downloadInProgress || state.status !== 'available') return getState();

        downloadInProgress = true;
        setState({
            status: 'downloading',
            progress: 0,
            transferred: 0,
            total: 0,
            bytesPerSecond: 0,
            etaSeconds: null,
            error: null
        });

        try {
            await autoUpdater.downloadUpdate();
        } catch (error) {
            downloadInProgress = false;
            const window = getWindow();
            if (window && !window.isDestroyed()) window.setProgressBar(-1);
            setState({ status: 'error', error: error?.message || 'Не удалось скачать обновление.' });
        }

        return getState();
    }

    function setAutoDownloadEnabled(enabled) {
        autoDownloadEnabled = enabled === true;
        state.autoDownloadEnabled = autoDownloadEnabled;

        try {
            fs.mkdirSync(path.dirname(preferencesPath), { recursive: true });
            fs.writeFileSync(preferencesPath, JSON.stringify({ autoDownloadEnabled }, null, 2), 'utf8');
        } catch (error) {
            console.warn('[Updater] Не удалось сохранить настройки автообновления:', error);
            autoDownloadEnabled = false;
            state.autoDownloadEnabled = false;
            setState({ error: 'Не удалось сохранить настройку автоматической загрузки обновлений.' });
            return getState();
        }

        setState({ autoDownloadEnabled });

        if (autoDownloadEnabled && state.status === 'available') {
            downloadUpdate().catch((error) => {
                console.warn('[Updater] Не удалось автоматически скачать обновление:', error);
            });
        }

        return getState();
    }

    function installUpdate() {
        if (state.status !== 'downloaded') return getState();

        // Установка начинается только по отдельному действию пользователя.
        autoUpdater.quitAndInstall(false, true);
        return getState();
    }

    ipcMain.handle('lampa-desktop:app-updater-state', (event) => {
        if (!isTrustedMainFrame(event)) return null;
        return getState();
    });

    ipcMain.handle('lampa-desktop:app-updater-check', async (event) => {
        if (!isTrustedMainFrame(event)) return null;
        return checkForUpdates();
    });

    ipcMain.handle('lampa-desktop:app-updater-download', async (event) => {
        if (!isTrustedMainFrame(event)) return null;
        return downloadUpdate();
    });

    ipcMain.handle('lampa-desktop:app-updater-auto-download', (event, enabled) => {
        if (!isTrustedMainFrame(event)) return null;
        return setAutoDownloadEnabled(enabled);
    });

    ipcMain.handle('lampa-desktop:app-updater-install', (event) => {
        if (!isTrustedMainFrame(event)) return null;
        return installUpdate();
    });

    // Тихая проверка после запуска. Никаких окон, скачивания или установки без выбора пользователя.
    if (app.isPackaged && process.platform === 'win32') {
        setTimeout(() => {
            checkForUpdates().catch((error) => {
                console.warn('[Updater] Не удалось проверить обновления:', error);
            });
        }, 8000);
    }

    return { getState };
};
