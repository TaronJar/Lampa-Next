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

// Сообщение от локального dev-процесса: сборка Lampa завершена.
process.on('message', (message) => {
    if (
        message &&
        message.type === 'lampa:reload' &&
        mainWindow &&
        !mainWindow.isDestroyed()
    ) {
        mainWindow.webContents.reload();
    }
});

app.whenReady().then(() => {
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
