const { app, BrowserWindow, Tray, Menu, ipcMain, desktopCapturer, screen, globalShortcut, dialog, shell, nativeImage, nativeTheme, clipboard, ClipboardItem } = require('electron');
const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const core = require('./core');
const I18N = require('./i18n');
function lang() { return I18N.resolveLang(settings.language, app.getLocale()); }
function T(zh) { return I18N.t(lang(), zh); }

const APP_NAME = '喵喵录屏';
let settingsWin = null, toolbarWin = null, overlayWin = null, controlWin = null, recorderWin = null, tray = null;
let settings = core.sanitizeSettings(null);
let recording = false, paused = false, recordStartedAt = 0, pausedTotal = 0, pauseBegan = 0;
let regionResolve = null, tickTimer = null, cursorTimer = null;
let borderWin = null;
let starting = false, quitting = false, countdownTimer = null, capturingShortcut = false;

const settingsPath = () => path.join(app.getPath('userData'), 'settings.json');
function loadSettings() {
  try { settings = core.sanitizeSettings(JSON.parse(fs.readFileSync(settingsPath(), 'utf8'))); }
  catch (e) { settings = core.sanitizeSettings(null); }
  return settings;
}
function saveSettings() {
  const p = settingsPath();
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = p + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(settings, null, 2), 'utf8');
  fs.renameSync(tmp, p);
}
function defaultSaveDir() { return settings.saveDir || path.join(app.getPath('videos'), APP_NAME); }
function iconPath(name) { return path.join(__dirname, 'assets', name); }
// Electron 45 起 clipboard 换 W3C 新 API：writeImage 已移除，
// 复制图片要用 clipboard.write([new ClipboardItem({'image/png': Blob})])，writeText 返回 Promise。
async function copyImageToClipboard(pngBuffer) {
  await clipboard.write([new ClipboardItem({ 'image/png': new Blob([pngBuffer], { type: 'image/png' }) })]);
}
function copyTextToClipboard(text) {
  try { const r = clipboard.writeText(text); if (r && r.catch) r.catch(() => {}); } catch (e) {}
}
function notify(title, body) {
  try { if (tray && tray.displayBalloon) { tray.displayBalloon({ title, content: body || '' }); return; } } catch (e) {}
}
function applyAutoStart() {
  if (!app.isPackaged) return;
  try {
    app.setLoginItemSettings({ openAtLogin: false }); // 清掉旧版用默认名写的自启项
    app.setLoginItemSettings({ openAtLogin: !!settings.autoStart, name: 'MiaoRecorder', path: process.execPath, args: ['--tray'] });
  } catch (e) { /* 失败不阻断 */ }
}

function baseOpts(extra) {
  return Object.assign({
    icon: iconPath('icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
  }, extra);
}
function createRecorderWindow() {
  if (recorderWin && !recorderWin.isDestroyed()) return recorderWin;
  recorderWin = new BrowserWindow(baseOpts({
    show: false, width: 320, height: 240,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  }));
  recorderWin.loadFile(path.join(__dirname, 'recorder.html'));
  recorderWin.on('closed', () => { recorderWin = null; });
  recorderWin.webContents.on('render-process-gone', () => {
    if (recorderWin) recorderWin.destroy();
    if (recording || starting) failRecording(T('录制进程意外退出'));
  });
  return recorderWin;
}
function showToolbar() {
  if (recording) { if (controlWin && !controlWin.isDestroyed()) controlWin.show(); return; }
  if (toolbarWin && !toolbarWin.isDestroyed()) { toolbarWin.show(); toolbarWin.focus(); toolbarWin.webContents.send('toolbar-show'); return; }
  const disp = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  toolbarWin = new BrowserWindow(baseOpts({
    width: 560, height: 106,
    x: Math.round(disp.workArea.x + (disp.workArea.width - 560) / 2), y: disp.workArea.y + 14,
    frame: false, transparent: true, alwaysOnTop: true, resizable: false, skipTaskbar: true, hasShadow: false,
  }));
  toolbarWin.setAlwaysOnTop(true, 'screen-saver');
  try { toolbarWin.setContentProtection(true); } catch (e) {}
  toolbarWin.loadFile(path.join(__dirname, 'toolbar.html'));
  // 不做失焦自动关闭：只能点右上角 ×、按 Esc、或再按一遍唤起快捷键关闭（用户要求）
  toolbarWin.on('closed', () => { toolbarWin = null; });
}
function hideToolbar() { if (toolbarWin && !toolbarWin.isDestroyed()) toolbarWin.hide(); }
function toggleToolbar() {
  if (toolbarWin && !toolbarWin.isDestroyed() && toolbarWin.isVisible()) { hideToolbar(); return; }
  showToolbar();
}
function showSettings() {
  if (settingsWin && !settingsWin.isDestroyed()) { settingsWin.show(); settingsWin.focus(); return; }
  settingsWin = new BrowserWindow(baseOpts({
    width: 440, height: 640, minWidth: 400, minHeight: 480, title: T('喵喵录屏 设置'),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#14261f' : '#edf5f0',
  }));
  settingsWin.setMenuBarVisibility(false);
  settingsWin.loadFile(path.join(__dirname, 'index.html'));
  settingsWin.on('closed', () => {
    settingsWin = null;
    if (capturingShortcut) { capturingShortcut = false; registerShortcut(); }
  });
}
function createControlWindow() {
  if (controlWin && !controlWin.isDestroyed()) { controlWin.show(); return controlWin; }
  const disp = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  controlWin = new BrowserWindow(baseOpts({
    width: 252, height: 72,
    x: Math.round(disp.workArea.x + (disp.workArea.width - 252) / 2), y: disp.workArea.y + 14,
    frame: false, transparent: true, alwaysOnTop: true, resizable: false, skipTaskbar: !settings.taskbarFlash, hasShadow: false,
  }));
  controlWin.setAlwaysOnTop(true, 'screen-saver');
  try { controlWin.setContentProtection(true); } catch (e) {}
  controlWin.loadFile(path.join(__dirname, 'control.html'));
  controlWin.on('closed', () => { controlWin = null; });
  return controlWin;
}
function trayImage(rec) {
  const img = nativeImage.createFromPath(iconPath(rec ? 'tray-rec.png' : 'tray.png'));
  return img.isEmpty() ? nativeImage.createEmpty() : img.resize({ width: 16, height: 16 });
}
function elapsedMs() {
  if (!recording) return 0;
  if (settings.pauseCountsInTimer) return Date.now() - recordStartedAt;
  return Date.now() - recordStartedAt - pausedTotal - (paused ? Date.now() - pauseBegan : 0);
}
function accel(a) { return a.replace('Control', 'Ctrl'); }
function updateTooltip() {
  if (!tray) return;
  const state = recording ? T(paused ? '已暂停' : '录制中') + ' ' + core.formatElapsed(elapsedMs()) : accel(settings.shortcut) + ' ' + T('唤起工具条');
  tray.setToolTip(T(APP_NAME) + '（' + state + '）');
}
function updateTray() {
  if (!tray) return;
  tray.setImage(trayImage(recording));
  updateTooltip();
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: T(recording ? '停止录制' : '开始录制'), click: () => (recording ? stopRecording() : showToolbar()) },
    { label: T('录制设置'), click: () => showSettings() },
    { label: T('打开录像文件夹'), click: () => openSaveFolder() },
    { label: T('区域截图'), click: () => takeScreenshot() },
    { type: 'separator' },
    { label: T('开机自启'), type: 'checkbox', checked: !!settings.autoStart, click: (item) => {
        settings.autoStart = item.checked; saveSettings(); applyAutoStart(); updateTray(); notifySettingsChanged();
      } },
    { type: 'separator' },
    { label: T('退出'), click: () => quitApp() },
  ]));
}
function notifySettingsChanged() {
  if (settingsWin && !settingsWin.isDestroyed()) settingsWin.webContents.send('settings-changed', settings);
}
function showError(message, detail) {
  return dialog.showMessageBox({ type: 'error', title: T(APP_NAME), message: T(message), detail: String(detail || ''), buttons: [T('知道了')] });
}
function openSaveFolder() {
  try { shell.openPath(ensureSaveDir()); } catch (e) { showError('录像文件夹不可用', e.message); }
}
// 录制中退出：等文件保存完再退，15 秒兜底
function quitApp() {
  if (!recording) { app.quit(); return; }
  quitting = true; stopRecording();
  setTimeout(() => app.quit(), 15000);
}
function createTray() {
  tray = new Tray(trayImage(false));
  tray.on('click', () => (recording ? createControlWindow() : toggleToolbar()));
  updateTray();
}
function startTicking() {
  stopTicking();
  tickTimer = setInterval(() => {
    updateTooltip();
    sendRecState();
  }, 250);
}
function sendRecState() {
  for (const w of [controlWin, borderWin]) if (w && !w.isDestroyed()) w.webContents.send('rec-state', { recording, paused, elapsed: elapsedMs() });
}
// 录制区域描边：画在区域外侧、鼠标穿透，并开内容保护，不进画面
function showBorder(pick) {
  hideBorder();
  const pad = 6, r = pick.region;
  const bounds = { x: Math.round(pick.bounds.x + r.x - pad), y: Math.round(pick.bounds.y + r.y - pad), width: r.width + pad * 2, height: r.height + pad * 2 };
  borderWin = new BrowserWindow(baseOpts(Object.assign({ frame: false, transparent: true, alwaysOnTop: true, resizable: false, movable: false, focusable: false, skipTaskbar: true, hasShadow: false, fullscreenable: false, enableLargerThanScreen: true, show: false }, bounds)));
  borderWin.setIgnoreMouseEvents(true);
  borderWin.setAlwaysOnTop(true, 'screen-saver');
  try { borderWin.setContentProtection(true); } catch (e) {}
  borderWin.loadFile(path.join(__dirname, 'border.html'));
  const win = borderWin;
  win.once('ready-to-show', () => { if (!win.isDestroyed()) { win.setBounds(bounds); win.showInactive(); } });
}
function hideBorder() {
  if (borderWin && !borderWin.isDestroyed()) borderWin.destroy();
  borderWin = null;
}
function stopTicking() { if (tickTimer) clearInterval(tickTimer); tickTimer = null; }
function stopRecording() {
  if (recorderWin && !recorderWin.isDestroyed()) recorderWin.webContents.send('request-stop', {});
}
function registerShortcut() {
  globalShortcut.unregisterAll();
  const actions = {
    shortcut: () => { if (recording) stopRecording(); else if (starting) cancelStart(); else toggleToolbar(); },
    pauseShortcut: () => { if (recording && recorderWin && !recorderWin.isDestroyed()) recorderWin.webContents.send('request-pause', {}); },
    screenshotShortcut: () => takeScreenshot(),
    regionShortcut: async () => {
      if (recording || starting) return;
      const picked = await pickRecordRegion();
      if (picked) startWithCountdown({ mode: 'region', regionPick: picked });
    },
    fullscreenShortcut: () => startWithCountdown({ mode: 'fullscreen' }),
    folderShortcut: () => openSaveFolder(),
  };
  const results = {};
  for (const k of core.SHORTCUT_KEYS) {
    try { results[k] = globalShortcut.register(settings[k], actions[k]); } catch (e) { results[k] = false; }
  }
  return results;
}
function validateSaveDir(dir) {
  try {
    if (!fs.existsSync(dir)) return { ok: false, error: T('路径不存在：') + dir + T('。请在设置里重新选择保存文件夹。') };
    if (!fs.statSync(dir).isDirectory()) return { ok: false, error: T('路径不是文件夹：') + dir };
    const probe = path.join(dir, '.miao-write-test-' + process.pid);
    fs.writeFileSync(probe, 'ok'); fs.unlinkSync(probe);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: T('保存文件夹无写入权限：') + dir + '（' + e.message + T('）。请换一个文件夹。') };
  }
}
function ensureSaveDir() {
  const dir = defaultSaveDir();
  if (!settings.saveDir) fs.mkdirSync(dir, { recursive: true });
  const v = validateSaveDir(dir);
  if (!v.ok) throw new Error(v.error);
  return dir;
}
// 重名时追加 (1)(2)…，不叠加后缀
function uniquePath(file) {
  const { dir, name, ext } = path.parse(file);
  let out = file;
  for (let n = 1; fs.existsSync(out); n++) out = path.join(dir, `${name} (${n})${ext}`);
  return out;
}
async function takeScreenshot() {
  if (overlayWin) return;
  // 区域截图（QQ/微信式）：先冻住当前画面，再全屏遮罩拖框，松手出小工具条选复制/保存/取消
  try {
    hideToolbar();
    await new Promise((r) => setTimeout(r, 160)); // 等工具条藏好再截
    const disp = settings.displayId ? screen.getAllDisplays().find(d=>String(d.id)===String(settings.displayId)) : screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const target = disp || screen.getPrimaryDisplay();
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: Math.round(target.bounds.width*target.scaleFactor), height: Math.round(target.bounds.height*target.scaleFactor) } });
    const src = sources.find(x=>String(x.display_id)===String(target.id)) || sources[0];
    if (!src || src.thumbnail.isEmpty()) throw new Error(T('截图采集为空'));
    const full = src.thumbnail;
    const picked = await pickRegion({ purpose: 'screenshot', display: target, imageDataUrl: full.toDataURL() });
    if (!picked || !picked.region || picked.action === 'cancel') return; // Esc/右键/取消
    const size = full.getSize();
    const rect = core.cropRect(picked.region, size.width / target.bounds.width, size.width, size.height);
    const cropped = full.crop(rect);
    if (cropped.isEmpty()) throw new Error(T('截图采集为空'));
    const png = cropped.toPNG();
    if (picked.action === 'save') {
      const dir = ensureSaveDir();
      const file = uniquePath(path.join(dir, core.recordingFileName(new Date(), 'png', '喵喵截图_{datetime}')));
      fs.writeFileSync(file, png);
      if (settings.screenshotCopyToClipboard) await copyImageToClipboard(png);
      if (settings.copyPathAfterSave) copyTextToClipboard(file);
      notify(APP_NAME, T(settings.screenshotCopyToClipboard ? '截图已保存并复制到剪贴板' : '截图已保存') + '\n' + file);
    } else {
      await copyImageToClipboard(png);
      notify(APP_NAME, T('截图已复制到剪贴板'));
    }
  } catch (e) {
    dialog.showMessageBox({ type:'error', title:APP_NAME, message:T('截图失败'), detail:(e && e.message) || String(e), buttons:[T('知道了')] });
  }
}
let countdownWin = null, startWatchdog = null;
function clearStartTimers() {
  if (startWatchdog) clearTimeout(startWatchdog);
  if (countdownTimer) clearTimeout(countdownTimer);
  startWatchdog = countdownTimer = null;
  if (countdownWin && !countdownWin.isDestroyed()) countdownWin.close();
  countdownWin = null;
}
function cancelStart() {
  if (!starting) return;
  starting = false; clearStartTimers(); hideBorder(); stopRecording();
}
function startWithCountdown(config) {
  if (recording || starting) return; // 防止连点/连按开出两路录制
  starting = true;
  hideToolbar();
  if (config.mode === 'region' && config.regionPick) showBorder(config.regionPick);
  const sec = settings.countdownSec || 0;
  const begin = () => {
    const w = createRecorderWindow();
    const send = () => {
      if (!starting) return;
      w.webContents.send('do-start', Object.assign({}, config, { settings, lang: lang() }));
      // 看门狗：15 秒没收到 rec-started/rec-error 就明确报错，不静默没反应
      startWatchdog = setTimeout(() => { cancelStart(); showError('录制没能开始', T('录制启动超时，采集没响应')).then(showToolbar); }, 15000);
    };
    if (w.webContents.isLoading()) w.webContents.once('did-finish-load', send); else send();
  };
  if (!sec) { begin(); return; }
  const disp = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const win = countdownWin = new BrowserWindow(baseOpts({ width: 160, height: 160, x: Math.round(disp.workArea.x + (disp.workArea.width - 160) / 2), y: Math.round(disp.workArea.y + (disp.workArea.height - 160) / 2), frame: false, transparent: true, alwaysOnTop: true, resizable: false, skipTaskbar: true, hasShadow: false }));
  win.setAlwaysOnTop(true, 'screen-saver');
  try { win.setContentProtection(true); } catch (e) {}
  win.loadFile(path.join(__dirname, 'countdown.html'), { query: { sec: String(sec), lang: lang() } });
  countdownTimer = setTimeout(() => {
    countdownTimer = null;
    if (countdownWin && !countdownWin.isDestroyed()) countdownWin.close();
    countdownWin = null;
    setTimeout(begin, 80); // 等倒计时窗口消失再开录
  }, sec * 1000);
}
let iconsHidden = false;
function setDesktopIcons(hidden) {
  if (process.platform !== 'win32') return;
  execFile('reg.exe', ['add','HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced','/v','HideIcons','/t','REG_DWORD','/d',hidden?'1':'0','/f'], () => {});
  iconsHidden = hidden;
}
function resetRecordingState() {
  clearStartTimers();
  hideBorder();
  starting = recording = paused = false;
  if (iconsHidden) setDesktopIcons(false);
  stopTicking();
  if (cursorTimer) clearInterval(cursorTimer);
  cursorTimer = null;
  if (controlWin && !controlWin.isDestroyed()) controlWin.close();
  updateTray();
}
async function failRecording(message) {
  resetRecordingState();
  await showError('录制没能开始', message || T('未知错误'));
  if (quitting) app.quit(); else showToolbar();
}
function applyThemeAndTray() {
  nativeTheme.themeSource = settings.theme || 'system';
  if (settings.showTrayIcon && !tray) createTray();
  if (!settings.showTrayIcon && tray) { tray.destroy(); tray = null; }
  updateTray();
}
function pickRegion(opts) {
  const purpose = (opts && opts.purpose) || 'record';
  return new Promise((resolve) => {
    if (overlayWin && !overlayWin.isDestroyed()) { resolve(null); return; }
    regionResolve = resolve;
    const disp = (opts && opts.display) || (settings.displayId && screen.getAllDisplays().find(d=>String(d.id)===String(settings.displayId))) || screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    overlayWin = new BrowserWindow(baseOpts({
      x: disp.bounds.x, y: disp.bounds.y, width: disp.bounds.width, height: disp.bounds.height,
      frame: false, transparent: purpose !== 'screenshot', alwaysOnTop: true, resizable: false, movable: false,
      skipTaskbar: true, hasShadow: false, fullscreenable: false,
      backgroundColor: purpose === 'screenshot' ? '#000000' : undefined,
    }));
    overlayWin.setAlwaysOnTop(true, 'screen-saver');
    overlayWin.loadFile(path.join(__dirname, 'overlay.html'));
    overlayWin.webContents.once('did-finish-load', () => {
      if (overlayWin && !overlayWin.isDestroyed()) {
        overlayWin.webContents.send('overlay-init', {
          width: disp.bounds.width, height: disp.bounds.height, purpose,
          imageDataUrl: (opts && opts.imageDataUrl) || '',
          copyDefault: !!settings.screenshotCopyToClipboard, lang: lang(),
        });
      }
    });
    overlayWin.on('closed', () => {
      overlayWin = null;
      if (regionResolve) { const r = regionResolve; regionResolve = null; r(null); }
    });
    overlayWin.focus();
  });
}

ipcMain.handle('get-settings', () => ({ settings, defaultSaveDir: path.join(app.getPath('videos'), APP_NAME), version: app.getVersion(), recording, lang: lang() }));
ipcMain.handle('set-settings', (e, patch) => {
  if (patch && typeof patch.saveDir === 'string' && patch.saveDir) {
    const v = validateSaveDir(patch.saveDir);
    if (!v.ok) return { settings, shortcutResults: {}, error: v.error };
  }
  const prev = Object.assign({}, settings);
  const prevLang = lang();
  settings = core.sanitizeSettings(Object.assign({}, settings, patch));
  let shortcutResults = {};
  const changed = core.SHORTCUT_KEYS.filter(k => settings[k] !== prev[k]);
  if (changed.length) {
    shortcutResults = registerShortcut();
    // 新组合键注册失败就退回旧的，避免功能直接失效
    const failed = changed.filter(k => !shortcutResults[k]);
    if (failed.length) { failed.forEach(k => { settings[k] = prev[k]; }); registerShortcut(); }
  }
  saveSettings(); applyAutoStart(); applyThemeAndTray();
  if (lang() !== prevLang && toolbarWin && !toolbarWin.isDestroyed()) toolbarWin.destroy();
  if (settingsWin && e.sender !== settingsWin.webContents) notifySettingsChanged();
  return { settings, shortcutResults };
});
// 设置页录制快捷键时先解除全局占用，否则按到已注册的组合键会直接触发功能
ipcMain.on('capture-shortcut', (_e, on) => {
  if (on) globalShortcut.unregisterAll(); else if (capturingShortcut) registerShortcut();
  capturingShortcut = !!on;
});
ipcMain.handle('list-displays', () => screen.getAllDisplays().map((d,i)=>({ id:String(d.id), label:(lang()==='en-US'?'Display ':'显示器 ')+(i+1)+'（'+d.bounds.width+'×'+d.bounds.height+(d.id===screen.getPrimaryDisplay().id?(lang()==='en-US'?', primary':'，主屏'):'')+'）' })));
ipcMain.handle('list-sources', async (_e, screensOnly) => {
  // 开录时只要屏幕 ID，不生成缩略图，启动更快
  const sources = await desktopCapturer.getSources(screensOnly ? { types: ['screen'], thumbnailSize: { width: 0, height: 0 } } : { types: ['screen', 'window'], thumbnailSize: { width: 320, height: 200 } });
  const displays = screen.getAllDisplays();
  return sources.map((s) => {
    const disp = displays.find((d) => String(d.id) === String(s.display_id));
    return {
      id: s.id, name: s.name, displayId: s.display_id || '', isScreen: s.id.startsWith('screen:'),
      thumbnail: s.thumbnail && !s.thumbnail.isEmpty() ? s.thumbnail.toDataURL() : '',
      bounds: disp ? disp.bounds : null, scaleFactor: disp ? disp.scaleFactor : 1,
    };
  });
});
async function pickRecordRegion() {
  if (overlayWin) return null;
  const disp = (settings.displayId && screen.getAllDisplays().find(d=>String(d.id)===String(settings.displayId))) || screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  hideToolbar();
  const picked = await pickRegion({ display: disp });
  if (!picked) return null;
  return { displayId: String(disp.id), bounds: disp.bounds, scaleFactor: disp.scaleFactor, region: picked };
}
ipcMain.handle('pick-region', () => pickRecordRegion());
ipcMain.on('overlay-done', (_e, payload) => {
  const r = regionResolve; regionResolve = null;
  if (overlayWin && !overlayWin.isDestroyed()) overlayWin.close();
  if (r) r(payload || null);
});
ipcMain.handle('choose-save-dir', async () => {
  const res = await dialog.showOpenDialog(settingsWin, { properties: ['openDirectory', 'createDirectory'], defaultPath: defaultSaveDir() });
  return res.canceled || !res.filePaths.length ? null : res.filePaths[0];
});
ipcMain.handle('save-recording', async (_e, { buffer, ext }) => {
  const dir = ensureSaveDir(); // 自定义路径失效时抛错，不静默存别处
  const seq = fs.readdirSync(dir).length + 1;
  const file = uniquePath(path.join(dir, core.recordingFileName(new Date(), ext === 'mp4' ? 'mp4' : 'webm', settings.fileNameTemplate, seq)));
  fs.writeFileSync(file, Buffer.from(buffer));
  return file;
});
ipcMain.on('start-recording', (_e, config) => startWithCountdown(config));
ipcMain.on('toolbar-resize', (_e, height) => {
  if (toolbarWin && !toolbarWin.isDestroyed()) {
    toolbarWin.__pinned = height > 106;
    const b = toolbarWin.getBounds();
    toolbarWin.setBounds({ x: b.x, y: b.y, width: 560, height: Math.max(106, Math.min(472, height)) });
  }
});
ipcMain.on('toolbar-hide', () => hideToolbar());
ipcMain.on('open-settings', () => { hideToolbar(); showSettings(); });
ipcMain.on('rec-started', (_e, warnings) => {
  if (!starting) { stopRecording(); return; }
  clearStartTimers(); starting = false;
  if (warnings && warnings.length) notify(T(APP_NAME), warnings.join('；'));
  recording = true; paused = false; recordStartedAt = Date.now(); pausedTotal = 0;
  hideToolbar(); createControlWindow(); startTicking(); updateTray();
  if (settings.hideDesktopIcons) setDesktopIcons(true);
  if (settings.taskbarFlash && controlWin) controlWin.flashFrame(true);
  cursorTimer = setInterval(() => {
    if (settings.clickHighlight && recorderWin && !recorderWin.isDestroyed()) recorderWin.webContents.send('cursor-pos', screen.getCursorScreenPoint());
  }, 33);
});
ipcMain.on('rec-paused', (_e, isPaused) => {
  if (isPaused && !paused) { paused = true; pauseBegan = Date.now(); }
  if (!isPaused && paused) { paused = false; pausedTotal += Date.now() - pauseBegan; }
  updateTray(); sendRecState();
});
ipcMain.on('rec-error', (_e, message) => failRecording(message));
ipcMain.on('rec-stopped', async (_e, filePath) => {
  resetRecordingState();
  if (filePath && settings.copyPathAfterSave) copyTextToClipboard(filePath);
  if (quitting) { app.quit(); return; }
  if (!filePath) return;
  if (settings.autoOpenFolder) { shell.showItemInFolder(filePath); return; }
  if (!settings.showDoneDialog) { notify(T(APP_NAME), T('录制完成喵~') + '\n' + filePath); return; }
  const { response } = await dialog.showMessageBox({
    type: 'info', title: T(APP_NAME), message: T('录制完成喵~'), detail: filePath,
    buttons: [T('打开文件'), T('打开文件夹'), T('再录一个'), T('关闭')], defaultId: 0, cancelId: 3,
  });
  if (response === 0) shell.openPath(filePath);
  else if (response === 1) shell.showItemInFolder(filePath);
  else if (response === 2) showToolbar();
});
ipcMain.on('control-action', (_e, action) => {
  if (!recorderWin || recorderWin.isDestroyed()) return;
  if (action === 'stop') recorderWin.webContents.send('request-stop', {});
  if (action === 'pause') recorderWin.webContents.send('request-pause', {});
});
ipcMain.on('open-save-dir', () => openSaveFolder());

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
else {
  app.on('second-instance', () => showToolbar());
  app.whenReady().then(() => {
    loadSettings(); applyAutoStart();
    createRecorderWindow();
    nativeTheme.themeSource = settings.theme || 'system';
    if (settings.showTrayIcon) createTray();
    const results = registerShortcut();
    if (!process.argv.includes('--tray')) showToolbar();
    const failed = core.SHORTCUT_KEYS.filter(k => !results[k]);
    if (failed.length) dialog.showMessageBox({ type: 'warning', title: APP_NAME, message: T('部分快捷键注册失败'), detail: failed.map(k=>settings[k]).join('、') + ' 可能被别的软件占用，去托盘「录制设置」里换一个。', buttons: [T('知道了')] });
  });
  app.on('window-all-closed', () => { /* 托盘常驻 */ });
  app.on('will-quit', () => globalShortcut.unregisterAll());
}
