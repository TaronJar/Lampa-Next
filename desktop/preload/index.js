'use strict';

const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('lampaDesktop', {
    isDesktop: true,
    platform: process.platform,
    electronVersion: process.versions.electron
});
