let settings = null;
let mode = 'fullscreen';
let sources = [];
let selectedSourceId = '';
let lang = 'zh-CN';
const tr = (zh) => I18N.t(lang, zh);

const $ = (s) => document.querySelector(s);

async function refresh() {
  const data = await window.api.getSettings();
  settings = data.settings;
  lang = data.lang;
  I18N.applyI18n(lang);
  mode = settings.defaultMode && settings.defaultMode !== 'last' ? settings.defaultMode : (settings.mode || 'fullscreen');
  renderModes();
  renderAudio();
  if (mode === 'window') await openPicker();
  else closePicker();
}
function renderModes() {
  const buttons = [...document.querySelectorAll('.mode')];
  buttons.forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
  $('.pill').style.transform = `translateX(${buttons.findIndex((b) => b.dataset.mode === mode) * 100}%)`;
}
function renderAudio() {
  for (const [id, key, name] of [['#sysAudioBtn', 'systemAudio', '系统声音'], ['#micBtn', 'microphone', '麦克风']]) {
    $(id).classList.toggle('on', !!settings[key]);
    $(id).title = tr(name) + (lang === 'en-US' ? ': ' : '：') + tr(settings[key] ? '开' : '关');
  }
}
function closePicker() {
  $('#picker').classList.remove('open');
  window.api.toolbarResize(106);
}
async function openPicker() {
  $('#picker').classList.add('open');
  $('#pickerHint').textContent = tr('正在读取窗口列表…');
  window.api.toolbarResize(412);
  try {
    sources = (await window.api.listSources()).filter((s) => !s.isScreen);
  } catch (e) { sources = []; }
  if (mode !== 'window') return;
  if (!sources.some((s) => s.id === selectedSourceId)) selectedSourceId = sources.length ? sources[0].id : '';
  const grid = $('#grid');
  grid.innerHTML = '';
  if (!sources.length) { $('#pickerHint').textContent = tr('没找到可录的窗口，打开一个窗口再试。'); return; }
  $('#pickerHint').textContent = tr('点选窗口后按「开始」，双击直接录。');
  for (const [i, s] of sources.entries()) {
    const div = document.createElement('button');
    div.style.animationDelay = Math.min(i, 8) * 30 + 'ms';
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
}
document.querySelectorAll('.mode').forEach((b) => {
  b.onclick = async () => {
    mode = b.dataset.mode;
    renderModes();
    const pill = $('.pill');
    pill.classList.remove('wiggle'); void pill.offsetWidth; pill.classList.add('wiggle');
    await window.api.setSettings({ mode });
    if (mode === 'window') openPicker(); else closePicker();
  };
});
for (const [id, key] of [['#sysAudioBtn', 'systemAudio'], ['#micBtn', 'microphone']]) {
  $(id).onclick = async () => {
    settings[key] = !settings[key];
    renderAudio();
    await window.api.setSettings({ [key]: settings[key] });
  };
}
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
    if (!selectedSourceId) { $('#pickerHint').textContent = tr('先点选一个窗口。'); return; }
    window.api.startRecording({ mode, sourceId: selectedSourceId });
    return;
  }
  window.api.startRecording({ mode: 'fullscreen' });
  } catch (e) {
    $('#pickerHint').textContent = tr('开始失败：') + (e && e.message ? e.message : e);
    $('#picker').classList.add('open');
    window.api.toolbarResize(172);
  }
}
$('#startBtn').onclick = start;
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') window.api.toolbarHide();
  // 焦点在其他按钮上时回车只触发那个按钮，不顺带开录
  if (e.key === 'Enter' && !e.repeat && !e.target.closest('button')) start();
});
window.api.on('toolbar-show', () => {
  const bar = $('.bar');
  bar.classList.remove('enter'); void bar.offsetWidth; bar.classList.add('enter');
  refresh();
});
refresh();
