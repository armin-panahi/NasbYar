const { contextBridge, ipcRenderer } = require('electron');

// Keep the renderer API intentionally small. Never expose ipcRenderer itself.
contextBridge.exposeInMainWorld('nasbyar', {
  getSystemInfo: () => ipcRenderer.invoke('system:get-info'),
  searchPackages: (query) => ipcRenderer.invoke('packages:search', query),
  getInstalledPackages: () => ipcRenderer.invoke('packages:installed'),
  getUpdates: () => ipcRenderer.invoke('packages:updates'),
  getPackageDetails: (id) => ipcRenderer.invoke('packages:details', id),
  installPackage: (id) => ipcRenderer.invoke('packages:install', id),
  updatePackage: (id) => ipcRenderer.invoke('packages:update', id),
  updateAllPackages: () => ipcRenderer.invoke('packages:update-all'),
  uninstallPackage: (id) => ipcRenderer.invoke('packages:uninstall', id),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),
  openWingetGuide: () => ipcRenderer.invoke('app:open-winget-guide'),
  openLogsFolder: () => ipcRenderer.invoke('app:open-logs'),
  onTaskOutput: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('task:output', listener);
    return () => ipcRenderer.removeListener('task:output', listener);
  },
});
