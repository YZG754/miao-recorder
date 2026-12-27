let settings = null;
let mode = 'fullscreen';
let sources = [];
let selectedSourceId = '';

const $ = (s) => document.querySelector(s);

async function refresh() {
  const data = await window.api.getSettings();
  settings = data.settings;
  I18N.applyI18n(data.lang);
  mode = settings.defaultMode && settings.defaultMode !== 'last' ? settings.defaultMode : (settings.mode || 'fullscreen');
  renderModes();
  $('#sysAudioBtn').classList.toggle('on', !!settings.systemAudio);
  $('#micBtn').classList.toggle('on', !!settings.microphone);
  if (mode === 'window') await openPicker();
  else closePicker();
}
function renderModes() {
  document.querySelectorAll('.mode').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
}
function closePicker() {
  $('#picker').classList.remove('open');
  window.api.toolbarResize(94);
}
async function openPicker() {
  $('#picker').classList.add('open');
  $('#pickerHint').textContent = '正在读取窗口列表…';
  window.api.toolbarResize(400);
  try {
    sources = (await window.api.listSources()).filter((s) => !s.isScreen);
  } catch (e) { sources = []; }
  const grid = $('#grid');
  grid.innerHTML = '';
  if (!sources.length) { $('#pickerHint').textContent = '没找到可录的窗口，打开一个窗口再试。'; return; }
  $('#pickerHint').textContent = '点选一个窗口，再按「开始」。';
  for (const s of sources) {
    const div = document.createElement('div');
    div.className = 'source' + (s.id === selectedSourceId ? ' active' : '');
    const img = document.createElement('img');
    if (s.thumbnail) img.src = s.thumbnail;
    const span = document.createElement('span');
    span.textContent = s.name;
    span.title = s.name;
    div.append(img, span);
    div.onclick = () => {
      selectedSourceId = s.id;
      grid.querySelectorAll('.source').forEach((el) => el.classList.remove('active'));
      div.classList.add('active');
    };
    div.ondblclick = () => start();
    grid.appendChild(div);
  }
  if (!selectedSourceId && sources.length) {
    selectedSourceId = sources[0].id;
    grid.firstChild.classList.add('active');
  }
}
document.querySelectorAll('.mode').forEach((b) => {
  b.onclick = async () => {
    mode = b.dataset.mode;
    renderModes();
    await window.api.setSettings({ mode });
    if (mode === 'window') openPicker(); else closePicker();
  };
});
$('#sysAudioBtn').onclick = async () => {
  settings.systemAudio = !settings.systemAudio;
  $('#sysAudioBtn').classList.toggle('on', settings.systemAudio);
  await window.api.setSettings({ systemAudio: settings.systemAudio });
};
$('#micBtn').onclick = async () => {
  settings.microphone = !settings.microphone;
  $('#micBtn').classList.toggle('on', settings.microphone);
  await window.api.setSettings({ microphone: settings.microphone });
};
$('#settingsBtn').onclick = () => window.api.openSettings();
$('#closeBtn').onclick = () => window.api.toolbarHide();

async function start() {
  try {
  if (mode === 'region') {
    const picked = await window.api.pickRegion();
    if (!picked) return; // Esc 取消，工具条已隐藏，快捷键再唤起
    window.api.startRecording({ mode, regionPick: picked });
    return;
  }
  if (mode === 'window') {
    if (!selectedSourceId) { $('#pickerHint').textContent = '先点选一个窗口。'; return; }
    window.api.startRecording({ mode, sourceId: selectedSourceId });
    return;
  }
  window.api.startRecording({ mode: 'fullscreen' });
  } catch (e) {
    $('#pickerHint').textContent = '开始失败：' + (e && e.message ? e.message : e);
    $('#picker').classList.add('open');
    window.api.toolbarResize(160);
  }
}
$('#startBtn').onclick = start;
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') window.api.toolbarHide();
  if (e.key === 'Enter') start();
});
window.api.on('toolbar-show', refresh);
refresh();
