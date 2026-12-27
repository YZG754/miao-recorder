const { contextBridge } = require('electron');
const __handlers = {};
const settings={mode:'fullscreen',defaultMode:'last',displayId:'',fps:30,resolution:'original',customWidth:1280,customHeight:720,keepAspect:true,systemAudio:true,microphone:false,micDeviceId:'',systemVolume:100,micVolume:100,noiseSuppression:true,audioPreset:'custom',showCursor:true,clickHighlight:false,highlightColor:'#57b894',highlightSize:28,saveDir:'',fileNameTemplate:'喵喵录屏_{datetime}',format:'auto',countdownSec:0,autoOpenFolder:false,copyPathAfterSave:false,screenshotCopyToClipboard:true,showDoneDialog:true,bitrateMode:'auto',autoStart:true,hideDesktopIcons:false,autoStopMinutes:0,autoStopMB:0,segmentMinutes:0,pauseCountsInTimer:false,theme:'system',language:'auto',showTrayIcon:true,taskbarFlash:false,shortcut:'Control+Shift+R',pauseShortcut:'Control+Shift+P',screenshotShortcut:'Control+Shift+S',regionShortcut:'Control+Shift+A',fullscreenShortcut:'Control+Shift+F',folderShortcut:'Control+Shift+O'};
contextBridge.exposeInMainWorld('api', {
  getSettings: async () => ({ settings, defaultSaveDir: 'C:\\Users\\YZG754\\Videos\\喵喵录屏', version: '1.0.1', recording: false, lang: 'zh-CN' }),
  setSettings: async (p) => ({ settings: Object.assign(settings, p), shortcutOk: true }),
  listSources: async () => [], listDisplays: async () => [{id:'1',label:'显示器 1（1920×1080，主屏）'}],
  pickRegion: async () => null,
  overlayDone: () => {}, chooseSaveDir: async () => null,
  saveRecording: async () => '', startRecording: () => {},
  toolbarResize: () => {}, toolbarHide: () => {}, openSettings: () => {},
  recStarted: () => {}, recPaused: () => {}, recStopped: () => {}, recError: () => {},
  controlAction: () => {}, openSaveDir: () => {}, on: (ch, fn) => { __handlers[ch] = fn; }, __emit: (ch, payload) => { if (__handlers[ch]) __handlers[ch](payload); },
});
