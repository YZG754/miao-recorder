// 设置页逻辑：改完即时生效
let settings = null, defaultDir = '', lang = 'zh-CN', toastTimer = null, capturing = null;
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const tr = (zh) => I18N.t(lang, zh);
const pretty = (acc) => acc.replace('Control', 'Ctrl');

const CHECKS = ['keepAspect', 'hideDesktopIcons', 'showCursor', 'clickHighlight', 'pauseCountsInTimer', 'systemAudio', 'microphone', 'noiseSuppression', 'showDoneDialog', 'autoOpenFolder', 'copyPathAfterSave', 'screenshotCopyToClipboard', 'autoStart', 'showTrayIcon', 'taskbarFlash'];
const SELECTS = ['audioPreset', 'resolution', 'defaultMode', 'displayId', 'bitrateMode', 'micDeviceId', 'format', 'theme', 'language'];
const NUMBERS = ['customWidth', 'customHeight', 'countdownSec', 'autoStopMinutes', 'autoStopMB', 'segmentMinutes'];
const RANGES = { systemVolume: '%', micVolume: '%', highlightSize: ' px' };
const TEXTS = ['highlightColor', 'fileNameTemplate'];

function toast(msg, isError) {
  const el = $('#toast');
  el.textContent = msg;
  el.className = 'show' + (isError ? ' error' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), isError ? 5000 : 2200);
}
function render() {
  for (const id of CHECKS) $('#' + id).checked = !!settings[id];
  for (const id of [...SELECTS, ...NUMBERS, ...TEXTS]) $('#' + id).value = settings[id];
  for (const [id, unit] of Object.entries(RANGES)) {
    $('#' + id).value = settings[id];
    $('#' + id + 'Val').textContent = settings[id] + unit;
  }
  $('#fpsInput').value = settings.fps;
  const fps = [...$$('#fpsSeg button')];
  const index = fps.findIndex((b) => Number(b.dataset.fps) === settings.fps);
  fps.forEach((b, i) => b.classList.toggle('active', i === index));
  const pill = $('#fpsSeg i');
  pill.style.opacity = index < 0 ? 0 : 1;
  if (index >= 0) pill.style.transform = `translateX(${index * 100}%)`;
  $('#customRes').classList.toggle('show', settings.resolution === 'custom');
  $('#highlightOpts').classList.toggle('show', settings.clickHighlight);
  $('#saveDir').textContent = '\u200e' + (settings.saveDir || defaultDir);
  $('#saveDir').title = settings.saveDir || defaultDir;
  $$('.sc').forEach((b) => {
    b.classList.toggle('capturing', b === capturing);
    b.textContent = b === capturing ? tr('按下组合键…（Esc 取消）') : pretty(settings[b.dataset.key]);
  });
  $('#shortcutHint').textContent = pretty(settings.shortcut) + ' ' + tr('唤起工具条');
}
async function patch(p) {
  const res = await window.api.setSettings(p);
  settings = res.settings;
  if (res.error) toast(res.error, true);
  render();
  return res;
}
function fill(select, first, items) {
  select.replaceChildren(new Option(tr(first), ''), ...items.map(([value, label]) => new Option(label, value)));
}
async function refreshMics(requestPermission) {
  const sel = $('#micDeviceId');
  try {
    if (requestPermission) {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
    }
    const devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId);
    fill(sel, '系统默认麦克风', devices.map((d, i) => [d.deviceId, d.label || tr('麦克风') + ' ' + (i + 1)]));
    if (requestPermission) toast(devices.length ? tr('已检测到') + ' ' + devices.length + ' ' + tr('个麦克风。') : tr('没检测到麦克风。'), !devices.length);
  } catch (e) {
    fill(sel, '系统默认麦克风', []);
    if (requestPermission) toast(tr('麦克风检测失败：') + e.name + tr('，检查权限。'), true);
  }
  sel.value = settings.micDeviceId;
}

function capture(button) {
  capturing = button;
  window.api.captureShortcut(!!button);
  render();
}
document.addEventListener('keydown', async (e) => {
  if (!capturing) return;
  e.preventDefault();
  if (e.key === 'Escape') { capture(null); return; }
  const mods = [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super'].filter(Boolean);
  const key = RecCore.acceleratorKey(e.code);
  if (!key) return; // 只按了修饰键，继续等
  if (!mods.length) { toast(tr('要带 Ctrl/Alt/Shift 之一，再按一次。'), true); return; }
  const name = capturing.dataset.key;
  const acc = [...mods, key].join('+');
  capture(null);
  if (RecCore.SHORTCUT_KEYS.some((k) => k !== name && settings[k] === acc)) {
    toast(pretty(acc) + ' ' + tr('已被另一个功能占用，换一个。'), true);
    return;
  }
  const res = await patch({ [name]: acc });
  if (res.shortcutResults && res.shortcutResults[name] === false) toast(tr('注册失败，可能被别的软件占用，已保留原快捷键。'), true);
  else toast(pretty(acc) + tr('，正在使用。'));
});

function bind() {
  for (const id of CHECKS) $('#' + id).onchange = (e) => patch({ [id]: e.target.checked, ...(id === 'systemAudio' || id === 'microphone' ? { audioPreset: 'custom' } : {}) });
  $('#audioPreset').onchange = (e) => { const map = { systemOnly: { systemAudio: true, microphone: false }, micOnly: { systemAudio: false, microphone: true }, both: { systemAudio: true, microphone: true }, none: { systemAudio: false, microphone: false } }; patch(Object.assign({ audioPreset: e.target.value }, map[e.target.value] || {})); };
  for (const id of SELECTS) {
    $('#' + id).onchange = async (e) => {
      await patch({ [id]: e.target.value });
      if (id === 'language') location.reload();
    };
  }
  // 清空输入框时恢复原值，不当成 0
  for (const id of NUMBERS) $('#' + id).onchange = (e) => (e.target.value === '' ? render() : patch({ [id]: Number(e.target.value) }));
  for (const id of TEXTS) $('#' + id).onchange = (e) => patch({ [id]: e.target.value });
  for (const [id, unit] of Object.entries(RANGES)) {
    $('#' + id).oninput = (e) => { $('#' + id + 'Val').textContent = e.target.value + unit; };
    $('#' + id).onchange = (e) => patch({ [id]: Number(e.target.value) });
  }
  $$('#fpsSeg button').forEach((b) => { b.onclick = () => patch({ fps: Number(b.dataset.fps) }); });
  $('#fpsInput').onchange = (e) => {
    const v = Math.round(Number(e.target.value));
    if (v >= 5 && v <= 120) return patch({ fps: v });
    toast(tr('帧率要在 5–120 之间，已恢复为') + ' ' + settings.fps, true);
    render();
  };
  $$('.sc').forEach((b) => { b.onclick = () => capture(b); b.onblur = () => { if (capturing === b) capture(null); }; });
  $('#micRefresh').onclick = () => refreshMics(true);
  $('#openDir').onclick = () => window.api.openSaveDir();
  $('#chooseDir').onclick = async () => {
    const dir = await window.api.chooseSaveDir();
    if (!dir) return;
    const res = await patch({ saveDir: dir });
    if (!res.error) toast(tr('已设为：') + dir);
  };
}
async function init() {
  const data = await window.api.getSettings();
  settings = data.settings; defaultDir = data.defaultSaveDir; lang = data.lang;
  I18N.applyI18n(lang);
  $('#version').textContent = 'v' + data.version;
  let displays = [];
  try { displays = await window.api.listDisplays(); } catch (e) {}
  fill($('#displayId'), '跟随鼠标所在屏', displays.map((d) => [d.id, d.label]));
  await refreshMics(false);
  bind();
  render();
}
window.api.on('settings-changed', (s) => { settings = s; render(); });
init();
