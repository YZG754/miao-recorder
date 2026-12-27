// 设置页逻辑：分组折叠，改完即时生效
let settings = null, defaultDir = '';
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

function showStatus(msg, ok) {
  const el = $('#status');
  el.textContent = msg || '';
  el.classList.toggle('ok', !!ok);
}
function render() {
  $('#defaultMode').value = settings.defaultMode;
  $('#fpsInput').value = settings.fps;
  $$('#fpsSeg button').forEach((b) => b.classList.toggle('active', Number(b.dataset.fps) === settings.fps));
  $$('#resSeg button').forEach((b) => b.classList.toggle('active', b.dataset.res === settings.resolution));
  $('#customResRow').style.display = settings.resolution === 'custom' ? '' : 'none';
  $('#customWidth').value = settings.customWidth;
  $('#customHeight').value = settings.customHeight;
  $('#bitrateMode').value = settings.bitrateMode;
  $('#highlightColor').value = settings.highlightColor;
  $('#highlightSize').value = settings.highlightSize;
  $('#countdownSec').value = settings.countdownSec;
  $('#autoStopMinutes').value = settings.autoStopMinutes;
  $('#autoStopMB').value = settings.autoStopMB;
  $('#segmentMinutes').value = settings.segmentMinutes;
  $('#audioPreset').value = settings.audioPreset;
  $('#systemVolume').value = settings.systemVolume;
  $('#systemVolumeVal').textContent = settings.systemVolume + '%';
  $('#micVolume').value = settings.micVolume;
  $('#micVolumeVal').textContent = settings.micVolume + '%';
  $('#saveDir').value = settings.saveDir || defaultDir;
  $('#format').value = settings.format;
  $('#fileNameTemplate').value = settings.fileNameTemplate;
  $('#theme').value = settings.theme;
  $('#language').value = settings.language;
  for (const id of ['keepAspect','showCursor','clickHighlight','hideDesktopIcons','pauseCountsInTimer','systemAudio','microphone','noiseSuppression','showDoneDialog','autoOpenFolder','copyPathAfterSave','screenshotCopyToClipboard','autoStart','showTrayIcon','taskbarFlash']) {
    $('#' + id).checked = !!settings[id];
  }
  $$('.sc').forEach((b) => { b.textContent = settings[b.dataset.key].replace('Control', 'Ctrl'); });
  $('#shortcutHint').textContent = '托盘常驻，按 ' + settings.shortcut.replace('Control', 'Ctrl') + ' 唤起工具条';
}
async function patch(p) {
  const res = await window.api.setSettings(p);
  settings = res.settings;
  if (res.error) showStatus(res.error);
  render();
  return res;
}
async function init() {
  const data = await window.api.getSettings();
  settings = data.settings; defaultDir = data.defaultSaveDir;
  I18N.applyI18n(data.lang);
  $('#version').textContent = 'v' + data.version;
  try {
    const displays = await window.api.listDisplays();
    const sel = $('#displayId');
    sel.innerHTML = '<option value="">跟随鼠标所在屏</option>' + displays.map((d) => `<option value="${d.id}">${d.label}</option>`).join('');
    sel.value = settings.displayId || '';
  } catch (e) {}
  render();
  refreshMics(false);
}
async function refreshMics(requestPermission) {
  const sel = $('#micDeviceId');
  try {
    if (requestPermission) {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
    }
    const devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput');
    sel.innerHTML = '<option value="">系统默认麦克风</option>' + devices.map((d, i) =>
      `<option value="${d.deviceId}">${d.label || '麦克风 ' + (i + 1)}</option>`).join('');
    sel.value = settings.micDeviceId || '';
    if (requestPermission) showStatus(devices.length ? '已检测到 ' + devices.length + ' 个麦克风。' : '没检测到麦克风。', !!devices.length);
  } catch (e) {
    sel.innerHTML = '<option value="">系统默认麦克风</option>';
    if (requestPermission) showStatus('麦克风检测失败：' + e.name + '，检查权限。');
  }
}
$('#micRefresh').onclick = () => refreshMics(true);
$('#micDeviceId').onchange = (e) => patch({ micDeviceId: e.target.value });
$('#displayId').onchange = (e) => patch({ displayId: e.target.value });
$('#defaultMode').onchange = (e) => patch({ defaultMode: e.target.value });
$('#bitrateMode').onchange = (e) => patch({ bitrateMode: e.target.value });
$('#format').onchange = (e) => patch({ format: e.target.value });
$('#theme').onchange = (e) => patch({ theme: e.target.value });
$('#language').onchange = async (e) => { await patch({ language: e.target.value }); location.reload(); };
$('#audioPreset').onchange = (e) => {
  const v = e.target.value;
  const map = { systemOnly: { systemAudio: true, microphone: false }, micOnly: { systemAudio: false, microphone: true }, both: { systemAudio: true, microphone: true }, none: { systemAudio: false, microphone: false } };
  patch(Object.assign({ audioPreset: v }, map[v] || {}));
};
for (const id of ['keepAspect','showCursor','clickHighlight','hideDesktopIcons','pauseCountsInTimer','systemAudio','microphone','noiseSuppression','showDoneDialog','autoOpenFolder','copyPathAfterSave','screenshotCopyToClipboard','autoStart','showTrayIcon','taskbarFlash']) {
  $('#' + id).addEventListener('change', (e) => patch({ [id]: e.target.checked, ...(id === 'systemAudio' || id === 'microphone' ? { audioPreset: 'custom' } : {}) }));
}
$$('#fpsSeg button').forEach((b) => b.onclick = () => { $('#fpsMsg').textContent = '自定义 5–120，点档位快速选。'; patch({ fps: Number(b.dataset.fps) }); });
$('#fpsInput').addEventListener('change', (e) => {
  const v = Math.round(Number(e.target.value));
  if (!Number.isFinite(v) || v < 5 || v > 120) {
    $('#fpsMsg').textContent = '帧率要在 5–120 之间，已恢复为 ' + settings.fps + '。';
    $('#fpsMsg').style.color = 'var(--red)';
    e.target.value = settings.fps;
    return;
  }
  $('#fpsMsg').textContent = '已设为 ' + v + ' fps。';
  $('#fpsMsg').style.color = '';
  patch({ fps: v });
});
$$('#resSeg button').forEach((b) => b.onclick = () => patch({ resolution: b.dataset.res }));
for (const id of ['customWidth','customHeight','countdownSec','autoStopMinutes','autoStopMB','segmentMinutes']) {
  $('#' + id).addEventListener('change', (e) => patch({ [id]: Number(e.target.value) }));
}
$('#highlightColor').addEventListener('change', (e) => patch({ highlightColor: e.target.value }));
$('#highlightSize').addEventListener('input', (e) => patch({ highlightSize: Number(e.target.value) }));
$('#systemVolume').addEventListener('input', (e) => { $('#systemVolumeVal').textContent = e.target.value + '%'; patch({ systemVolume: Number(e.target.value) }); });
$('#micVolume').addEventListener('input', (e) => { $('#micVolumeVal').textContent = e.target.value + '%'; patch({ micVolume: Number(e.target.value) }); });
$('#fileNameTemplate').addEventListener('change', (e) => patch({ fileNameTemplate: e.target.value }));
$('#chooseDir').onclick = async () => {
  const dir = await window.api.chooseSaveDir();
  if (!dir) return;
  const res = await patch({ saveDir: dir });
  $('#dirMsg').textContent = res.error || ('已设为：' + dir);
  $('#dirMsg').style.color = res.error ? 'var(--red)' : '';
};
$('#openDir').onclick = () => window.api.openSaveDir();

let capturingKey = null;
$$('.sc').forEach((b) => b.onclick = () => {
  capturingKey = b.dataset.key;
  b.textContent = '按下组合键…';
  $('#shortcutMsg').textContent = 'Esc 取消。';
});
document.addEventListener('keydown', async (e) => {
  if (!capturingKey) return;
  e.preventDefault();
  const keyName = capturingKey;
  if (e.key === 'Escape') { capturingKey = null; render(); return; }
  const mods = [];
  if (e.ctrlKey) mods.push('Control');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  if (e.metaKey) mods.push('Super');
  const key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  if (['Control','Alt','Shift','Meta'].includes(key)) return;
  if (!mods.length) { $('#shortcutMsg').textContent = '要带 Ctrl/Alt/Shift 之一，再按一次。'; return; }
  capturingKey = null;
  const acc = [...mods, key].join('+');
  const dup = RecCore.SHORTCUT_KEYS.find((k) => k !== keyName && settings[k] === acc);
  if (dup) { $('#shortcutMsg').textContent = acc.replace('Control','Ctrl') + ' 已被另一个功能占用，换一个。'; $('#shortcutMsg').style.color = 'var(--red)'; render(); return; }
  const res = await patch({ [keyName]: acc });
  const ok = !res.shortcutResults || res.shortcutResults[keyName] !== false;
  $('#shortcutMsg').textContent = ok ? '已设为 ' + acc.replace('Control','Ctrl') + '。' : '注册失败，可能被别的软件占用，换一个试试。';
  $('#shortcutMsg').style.color = ok ? '' : 'var(--red)';
});
window.api.on('settings-changed', (s) => { settings = s; render(); });
init();
