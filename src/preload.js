const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getSettings: () => ipcRenderer.invoke('get-settings'),
  setSettings: (patch) => ipcRenderer.invoke('set-settings', patch),
  listSources: (screensOnly) => ipcRenderer.invoke('list-sources', screensOnly),
  listDisplays: () => ipcRenderer.invoke('list-displays'),
  pickRegion: () => ipcRenderer.invoke('pick-region'),
  overlayDone: (region) => ipcRenderer.send('overlay-done', region),
  chooseSaveDir: () => ipcRenderer.invoke('choose-save-dir'),
  saveRecording: (buffer, ext) => ipcRenderer.invoke('save-recording', { buffer, ext }),
  startRecording: (config) => ipcRenderer.send('start-recording', config),
  toolbarResize: (h) => ipcRenderer.send('toolbar-resize', h),
  toolbarHide: () => ipcRenderer.send('toolbar-hide'),
  openSettings: () => ipcRenderer.send('open-settings'),
  recStarted: (warnings) => ipcRenderer.send('rec-started', warnings || []),
  recPaused: (p) => ipcRenderer.send('rec-paused', p),
  recStopped: (file) => ipcRenderer.send('rec-stopped', file),
  recError: (msg) => ipcRenderer.send('rec-error', msg),
  controlAction: (a) => ipcRenderer.send('control-action', a),
  openSaveDir: () => ipcRenderer.send('open-save-dir'),
  captureShortcut: (on) => ipcRenderer.send('capture-shortcut', on),
  on: (channel, fn) => {
    const allowed = ['do-start', 'request-stop', 'request-pause', 'rec-state', 'cursor-pos', 'overlay-init', 'toolbar-show', 'settings-changed'];
    if (allowed.includes(channel)) ipcRenderer.on(channel, (_e, payload) => fn(payload));
  },
});
