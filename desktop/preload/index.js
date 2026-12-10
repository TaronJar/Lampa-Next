'use strict';

const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('lampaDesktop', {
    isDesktop: true
});
