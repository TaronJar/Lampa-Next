'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { Notification } = require('electron');
const { autoUpdater } = require('electron-updater');

module.exports = function initializeAppUpdater({ app, ipcMain, getWindow, isTrustedMainFrame }) {
    const state = {
        currentVersion: app.getVersion(),
        status: 'idle',
        availableVersion: null,
        progress: 0,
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

    function notifyUpdateAvailable(version) {
        if (!version || !Notification.isSupported()) return;

        const notificationPath = path.join(app.getPath('userData'), 'app-update-notification.json');
        let lastNotifiedVersion = '';

        try {
            const saved = JSON.parse(fs.readFileSync(notificationPath, 'utf8'));
            if (typeof saved.version === 'string') lastNotifiedVersion = saved.version;
        } catch (error) {
            // Уведомление ещё не показывалось.
        }

        if (lastNotifiedVersion === version) return;

        try {
            const notification = new Notification({
                title: 'Доступно обновление Lampa Next',
                body: 'Вышла версия ' + version + '. Откройте настройки приложения и перейдите в раздел «Обновления», чтобы скачать её.'
            });

            notification.on('click', () => {
                const window = getWindow();
                if (!window || window.isDestroyed()) return;

                if (window.isMinimized()) window.restore();
                window.show();
                window.focus();
            });

            notification.show();
            fs.writeFileSync(notificationPath, JSON.stringify({ version }), 'utf8');
        } catch (error) {
            console.warn('[Updater] Не удалось показать уведомление об обновлении:', error);
        }
    }

    if (app.isPackaged && process.platform === 'win32') {
        autoUpdater.autoDownload = false;
        autoUpdater.autoInstallOnAppQuit = false;

        autoUpdater.on('checking-for-update', () => {
            setState({ status: 'checking', error: null });
        });

        autoUpdater.on('update-available', (info) => {
            notifyUpdateAvailable(info?.version);
            setState({
                status: 'available',
                availableVersion: info?.version || null,
                progress: 0,
                error: null
            });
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
            setState({ status: 'downloading', progress: percent, error: null });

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
        setState({ status: 'downloading', progress: 0, error: null });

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
