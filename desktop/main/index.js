'use strict';

const { app, BrowserWindow, dialog } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

let mainWindow;

const appEntry = path.resolve(__dirname, '../../build/web/index.html');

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
        backgroundColor: '#111111',
        webPreferences: {
            preload: path.join(__dirname, '../preload/index.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
        }
    });

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });

    mainWindow.loadFile(appEntry).catch((error) => {
        dialog.showErrorBox(
            'Lampa Next Desktop',
            'Не удалось открыть Lampa.\n\n' + error.message
        );
    });
}

let reloadWatcher;

function watchDevelopmentBuild() {
    if (process.env.LAMPA_DEV !== '1') return;

    const reloadSignal = path.resolve(__dirname, '../../build/web/.desktop-reload');

    try {
        // Следим за каталогом, потому что файл-сигнал создаётся после первой сборки.
        reloadWatcher = fs.watch(path.dirname(reloadSignal), (eventType, filename) => {
            if (
                filename &&
                filename.toString() === '.desktop-reload' &&
                mainWindow &&
                !mainWindow.isDestroyed()
            ) {
                console.log('[Desktop] Новая сборка. Обновляем окно Lampa.');
                mainWindow.webContents.reload();
            }
        });
    } catch (error) {
        console.error('[Desktop] Не удалось включить отслеживание сборки:', error);
    }
}

app.whenReady().then(() => {
    createWindow();
    watchDevelopmentBuild();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('before-quit', () => {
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
