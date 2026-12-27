// 纯逻辑模块：主进程/渲染层/测试共用，无 Electron 依赖。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RecCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const DEFAULT_SETTINGS = {
    mode: 'fullscreen', defaultMode: 'last', displayId: '',
    fps: 30, resolution: 'original', customWidth: 1280, customHeight: 720, keepAspect: true,
    systemAudio: true, microphone: false, micDeviceId: '',
    systemVolume: 100, micVolume: 100, noiseSuppression: true, audioPreset: 'custom',
    showCursor: true, clickHighlight: false, highlightColor: '#57b894', highlightSize: 28,
    saveDir: '', fileNameTemplate: '喵喵录屏_{datetime}', format: 'auto',
    countdownSec: 0, autoOpenFolder: false, copyPathAfterSave: false, showDoneDialog: true, screenshotCopyToClipboard: true,
    bitrateMode: 'auto', autoStart: true,
    hideDesktopIcons: false, autoStopMinutes: 0, autoStopMB: 0, segmentMinutes: 0, pauseCountsInTimer: false,
    theme: 'system', language: 'auto', showTrayIcon: true, taskbarFlash: false,
    shortcut: 'Control+Shift+R', pauseShortcut: 'Control+Shift+P', screenshotShortcut: 'Control+Shift+S',
    regionShortcut: 'Control+Shift+A', fullscreenShortcut: 'Control+Shift+F', folderShortcut: 'Control+Shift+O',
  };
  const SHORTCUT_KEYS = ['shortcut', 'pauseShortcut', 'screenshotShortcut', 'regionShortcut', 'fullscreenShortcut', 'folderShortcut'];

  function clampInt(v, min, max, fallback) {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  }
  function sanitizeSettings(raw) {
    const s = Object.assign({}, DEFAULT_SETTINGS, raw && typeof raw === 'object' ? raw : {});
    if (!['fullscreen', 'window', 'region'].includes(s.mode)) s.mode = 'fullscreen';
    if (!['last', 'fullscreen', 'window', 'region'].includes(s.defaultMode)) s.defaultMode = 'last';
    s.fps = clampInt(s.fps, 5, 120, 30);
    if (!['original', '1080p', '720p', '480p', 'custom'].includes(s.resolution)) s.resolution = 'original';
    s.customWidth = clampInt(s.customWidth, 160, 7680, 1280);
    s.customHeight = clampInt(s.customHeight, 120, 4320, 720);
    s.systemVolume = clampInt(s.systemVolume, 0, 150, 100);
    s.micVolume = clampInt(s.micVolume, 0, 150, 100);
    s.highlightSize = clampInt(s.highlightSize, 10, 80, 28);
    if (!/^#[0-9a-fA-F]{6}$/.test(s.highlightColor || '')) s.highlightColor = '#57b894';
    s.countdownSec = clampInt(s.countdownSec, 0, 10, 0);
    s.autoStopMinutes = clampInt(s.autoStopMinutes, 0, 1440, 0);
    s.autoStopMB = clampInt(s.autoStopMB, 0, 102400, 0);
    s.segmentMinutes = clampInt(s.segmentMinutes, 0, 240, 0);
    if (!['auto', 'mp4', 'webm'].includes(s.format)) s.format = 'auto';
    if (!['auto', 'high', 'medium', 'low'].includes(s.bitrateMode)) s.bitrateMode = 'auto';
    if (!['custom', 'systemOnly', 'micOnly', 'both', 'none'].includes(s.audioPreset)) s.audioPreset = 'custom';
    if (!['system', 'light', 'dark'].includes(s.theme)) s.theme = 'system';
    if (!['auto', 'zh-CN', 'en-US'].includes(s.language)) s.language = 'auto';
    for (const k of ['keepAspect','systemAudio','microphone','noiseSuppression','showCursor','clickHighlight','autoOpenFolder','copyPathAfterSave','showDoneDialog','screenshotCopyToClipboard','autoStart','hideDesktopIcons','pauseCountsInTimer','showTrayIcon','taskbarFlash']) s[k] = !!s[k];
    for (const k of ['saveDir','fileNameTemplate','micDeviceId','displayId']) if (typeof s[k] !== 'string') s[k] = DEFAULT_SETTINGS[k];
    if (!s.fileNameTemplate.trim()) s.fileNameTemplate = DEFAULT_SETTINGS.fileNameTemplate;
    for (const k of SHORTCUT_KEYS) if (!isValidShortcut(s[k])) s[k] = DEFAULT_SETTINGS[k];
    return s;
  }
  function isValidShortcut(acc) {
    if (typeof acc !== 'string' || !acc) return false;
    const parts = acc.split('+').map((p) => p.trim()).filter(Boolean);
    if (parts.length < 2) return false;
    const mods = ['Control','Ctrl','Alt','Shift','Super','CommandOrControl','Meta'];
    const key = parts[parts.length - 1];
    if (mods.includes(key)) return false;
    return parts.slice(0, -1).every((p) => mods.includes(p));
  }
  // KeyboardEvent.code → Electron accelerator 键名（用 code 避免 Shift+1 变成 "!"）
  function acceleratorKey(code) {
    const m = /^(?:Key([A-Z])|Digit(\d)|(F\d{1,2})|Arrow(Up|Down|Left|Right))$/.exec(code || '');
    if (m) return m[1] || m[2] || m[3] || m[4];
    const n = /^Numpad(\d)$/.exec(code || '');
    if (n) return 'num' + n[1];
    const map = { Space: 'Space', Enter: 'Enter', Tab: 'Tab', Backspace: 'Backspace', Delete: 'Delete', Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', PrintScreen: 'PrintScreen', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backquote: '`' };
    return map[code] || '';
  }
  function normalizeRegion(x1, y1, x2, y2, bounds) {
    let x = Math.min(x1, x2), y = Math.min(y1, y2);
    let w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
    if (bounds) {
      x = Math.max(0, Math.min(x, bounds.width));
      y = Math.max(0, Math.min(y, bounds.height));
      w = Math.min(w, bounds.width - x);
      h = Math.min(h, bounds.height - y);
    }
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    if (w < 16 || h < 16) return null;
    return { x, y, width: w, height: h };
  }
  // 框选微调：handle 为 'move' 或 n/s/e/w 的组合（如 'nw'）
  function adjustRegion(r, handle, dx, dy, bounds, min) {
    const m = min || 16;
    const clamp = (v, lo, hi) => Math.round(Math.min(hi, Math.max(lo, v)));
    if (handle === 'move') return { x: clamp(r.x + dx, 0, bounds.width - r.width), y: clamp(r.y + dy, 0, bounds.height - r.height), width: r.width, height: r.height };
    let x1 = r.x, y1 = r.y, x2 = r.x + r.width, y2 = r.y + r.height;
    if (handle.includes('w')) x1 = clamp(x1 + dx, 0, x2 - m);
    if (handle.includes('e')) x2 = clamp(x2 + dx, x1 + m, bounds.width);
    if (handle.includes('n')) y1 = clamp(y1 + dy, 0, y2 - m);
    if (handle.includes('s')) y2 = clamp(y2 + dy, y1 + m, bounds.height);
    return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
  }
  function outputSize(srcW, srcH, resolution, custom) {
    const even = (n) => Math.max(2, Math.floor(n / 2) * 2);
    if (resolution === 'custom' && custom) {
      const cw = clampInt(custom.width, 160, 7680, srcW), ch = clampInt(custom.height, 120, 4320, srcH);
      if (!custom.keepAspect) return { width: even(cw), height: even(ch) };
      const scale = Math.min(cw / srcW, ch / srcH, 1);
      return { width: even(srcW * scale), height: even(srcH * scale) };
    }
    const cap = resolution === '1080p' ? 1080 : resolution === '720p' ? 720 : resolution === '480p' ? 480 : 0;
    const scale = cap && srcH > cap ? cap / srcH : 1;
    return { width: even(srcW * scale), height: even(srcH * scale) };
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  function sanitizeFileName(name) {
    return String(name).replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 120) || '喵喵录屏';
  }
  function recordingFileName(date, ext, template, seq) {
    const d = date instanceof Date ? date : new Date(date);
    const dateStr = `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}`;
    const timeStr = `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
    let base = (template || '喵喵录屏_{datetime}')
      .replace(/\{datetime\}/g, `${dateStr}_${timeStr}`)
      .replace(/\{date\}/g, dateStr)
      .replace(/\{time\}/g, timeStr)
      .replace(/\{seq\}/g, String(seq || 1).padStart(3, '0'));
    return sanitizeFileName(base) + '.' + ext;
  }
  function pickMimeType(isSupported, format, hasAudio) {
    const mp4 = hasAudio === false
      ? ['video/mp4;codecs=avc1.640034','video/mp4;codecs=avc1','video/mp4']
      : ['video/mp4;codecs=avc1.640034,mp4a.40.2','video/mp4;codecs=avc1,mp4a.40.2','video/mp4'];
    const webm = hasAudio === false
      ? ['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm']
      : ['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'];
    const candidates = format === 'webm' ? [...webm, ...mp4] : [...mp4, ...webm];
    for (const c of candidates) {
      try { if (isSupported(c)) return { mimeType: c, ext: c.startsWith('video/mp4') ? 'mp4' : 'webm' }; } catch (e) {}
    }
    return { mimeType: '', ext: 'webm' };
  }
  function videoBitrate(width, height, fps, mode) {
    const px = width * height;
    let base = px >= 2560*1440 ? 16000000 : px >= 1920*1080 ? 10000000 : px >= 1280*720 ? 6000000 : 3500000;
    if (fps > 30) base = Math.round(base * Math.min(2, fps / 30));
    if (mode === 'high') base = Math.round(base * 1.6);
    if (mode === 'medium') base = Math.round(base * 0.7);
    if (mode === 'low') base = Math.round(base * 0.4);
    return base;
  }
  function cropRect(region, scaleFactor, imgW, imgH) {
    const sf = Number(scaleFactor) > 0 ? Number(scaleFactor) : 1;
    let x = Math.round(region.x * sf), y = Math.round(region.y * sf);
    let w = Math.round(region.width * sf), h = Math.round(region.height * sf);
    x = Math.max(0, Math.min(x, imgW - 1)); y = Math.max(0, Math.min(y, imgH - 1));
    w = Math.max(1, Math.min(w, imgW - x)); h = Math.max(1, Math.min(h, imgH - y));
    return { x, y, width: w, height: h };
  }
  function formatElapsed(ms) {
    const s = Math.floor(ms / 1000);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return (h > 0 ? pad(h) + ':' : '') + pad(m) + ':' + pad(sec);
  }
  return { DEFAULT_SETTINGS, SHORTCUT_KEYS, sanitizeSettings, isValidShortcut, acceleratorKey, normalizeRegion, adjustRegion, outputSize, recordingFileName, sanitizeFileName, pickMimeType, videoBitrate, cropRect, formatElapsed, clampInt };
});
