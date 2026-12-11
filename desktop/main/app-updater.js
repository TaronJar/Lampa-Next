'use strict';

const { autoUpdater } = require('electron-updater');

module.exports = function initializeAppUpdater({ app, dialog, getWindow }) {
    if (!app.isPackaged || process.platform !== 'win32') return;

    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;

    let downloadInProgress = false;
    let downloadErrorShown = false;

    function showMessage(options) {
        const window = getWindow();

        if (window && !window.isDestroyed()) {
            return dialog.showMessageBox(window, options);
        }

        return dialog.showMessageBox(options);
    }

    autoUpdater.on('update-available', async (info) => {
        const version = info?.version || 'новая версия';
        const result = await showMessage({
            type: 'info',
            title: 'Доступно обновление Lampa Next',
            message: 'Доступна новая версия Lampa Next: ' + version,
            detail: 'Текущая версия: ' + app.getVersion() + '\nОбновление будет установлено после перезапуска приложения.',
            buttons: ['Скачать обновление', 'Позже'],
            defaultId: 0,
            cancelId: 1
        });

        if (result.response !== 0 || downloadInProgress) return;

        downloadInProgress = true;
        downloadErrorShown = false;

        try {
            await autoUpdater.downloadUpdate();
        } catch (error) {
            downloadInProgress = false;
            const window = getWindow();
            if (window && !window.isDestroyed()) window.setProgressBar(-1);
            if (!downloadErrorShown) {
                downloadErrorShown = true;
                console.error('[Updater] Не удалось скачать обновление:', error);
                await showMessage({
                    type: 'error',
                    title: 'Ошибка обновления',
                    message: 'Не удалось скачать обновление Lampa Next.',
                    detail: error?.message || 'Неизвестная ошибка',
                    buttons: ['Закрыть']
                });
            }
        }
    });

    autoUpdater.on('download-progress', (progress) => {
        const window = getWindow();
        if (window && !window.isDestroyed()) {
            window.setProgressBar(Math.max(0, Math.min(1, progress.percent / 100)));
        }
    });

    autoUpdater.on('update-downloaded', async (info) => {
        downloadInProgress = false;

        const window = getWindow();
        if (window && !window.isDestroyed()) window.setProgressBar(-1);

        autoUpdater.autoInstallOnAppQuit = true;

        const version = info?.version || 'новая версия';
        const result = await showMessage({
            type: 'info',
            title: 'Обновление загружено',
            message: 'Lampa Next ' + version + ' готова к установке.',
            detail: 'Если выбрать «Позже», обновление установится автоматически при следующем закрытии приложения.',
            buttons: ['Перезапустить сейчас', 'Позже'],
            defaultId: 0,
            cancelId: 1
        });

        if (result.response === 0) {
            autoUpdater.quitAndInstall(false, true);
        }
    });

    autoUpdater.on('error', (error) => {
        console.warn('[Updater] Ошибка проверки обновлений:', error);
    });

    // Проверяем только установленную сборку. В режиме разработки релизы не проверяются.
    setTimeout(() => {
        autoUpdater.checkForUpdates().catch((error) => {
            console.warn('[Updater] Не удалось проверить обновления:', error);
        });
    }, 8000);
};
