const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('electronApp', {
  version: process.versions.electron
});
