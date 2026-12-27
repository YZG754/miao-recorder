// 语言包：简体中文为源文案，English 映射表。加语言时在此新增一张表即可。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.I18N = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const en = {
    '喵喵录屏': 'Miao Recorder', '喵喵录屏 设置': 'Miao Recorder Settings',
    '托盘常驻，快捷键唤起工具条': 'Lives in the tray; hotkey summons the toolbar',
    '录制': 'Recording', '声音': 'Audio', '文件': 'Files', '快捷键': 'Hotkeys', '通用': 'General',
    '默认录制范围': 'Default capture area', '上次用的': 'Last used', '全屏': 'Full screen', '窗口': 'Window', '区域': 'Region',
    '显示器': 'Display', '跟随鼠标所在屏': 'Screen under cursor', '主屏': 'primary',
    '帧率 (fps)': 'Frame rate (fps)', '自定义 5–120，点档位快速选。': 'Custom 5–120, or tap a preset.',
    '分辨率': 'Resolution', '原画': 'Original', '自定义': 'Custom', '自定义宽 × 高': 'Custom width × height',
    '保持比例缩放': 'Keep aspect ratio', '画质 / 码率': 'Quality / bitrate', '自动': 'Auto', '高': 'High', '中': 'Medium', '低（文件小）': 'Low (small file)',
    '显示鼠标指针': 'Show mouse cursor', '鼠标高亮圈': 'Cursor highlight ring', '高亮圈颜色 / 大小': 'Ring color / size',
    '录制倒计时（秒）': 'Countdown (seconds)', '录制时隐藏桌面图标': 'Hide desktop icons while recording',
    '自动停止：录满（分钟，0=关）': 'Auto-stop after (minutes, 0=off)', '自动停止：文件达（MB，0=关）': 'Auto-stop at file size (MB, 0=off)',
    '分段录制：每（分钟，0=关）': 'Split every (minutes, 0=off)', '暂停计入时长显示': 'Count paused time in timer',
    '预设': 'Preset', '只录系统声': 'System audio only', '只录麦克风': 'Microphone only', '都录': 'Both', '都不录': 'None',
    '系统声音': 'System audio', '系统声音音量': 'System volume', '麦克风': 'Microphone', '麦克风音量': 'Mic volume',
    '麦克风设备': 'Microphone device', '系统默认麦克风': 'System default microphone', '检测': 'Detect', '麦克风降噪': 'Mic noise suppression',
    '保存文件夹': 'Save folder', '打开文件夹': 'Open folder', '浏览…': 'Browse…',
    '默认「视频\\喵喵录屏」。选任意路径，路径失效会明确报错、不会偷偷存别处。': 'Default: Videos\\Miao Recorder. Pick any path; invalid paths error out, never silently save elsewhere.',
    '格式': 'Format', '自动（MP4 优先）': 'Auto (MP4 preferred)', '文件名模板': 'File name template',
    '变量：{datetime} 日期时间、{date}、{time}、{seq} 序号。': 'Variables: {datetime}, {date}, {time}, {seq}.',
    '录完弹窗': 'Show dialog when done', '录完自动打开文件夹': 'Open folder when done', '保存后复制文件路径': 'Copy file path after saving',
    '唤起工具条 / 停止': 'Summon toolbar / Stop', '暂停 / 继续': 'Pause / Resume', '区域录制直达': 'Record region directly',
    '全屏录制直达': 'Record full screen directly', '截图一张': 'Take screenshot', '打开录像文件夹': 'Open recordings folder',
    '点按钮后按下新组合键（需含 Ctrl/Alt/Shift），冲突会明确提示。': 'Click a button, then press a combo (must include Ctrl/Alt/Shift). Conflicts are reported.',
    '开机自启': 'Launch at startup', '界面深浅色': 'Appearance', '跟随系统': 'Follow system', '浅色': 'Light', '深色': 'Dark',
    '显示托盘图标': 'Show tray icon', '录制时任务栏提醒': 'Taskbar alert while recording',
    '改完即时生效，不用重启。悬浮条已开启内容保护，不进录制画面。': 'Changes apply instantly. The floating bar uses content protection and stays out of recordings.',
    '语言': 'Language', '简体中文': '简体中文', 'English': 'English',
    '● 开始': '● Start', '■ 停止': '■ Stop', '暂停': 'Pause', '继续': 'Resume', '关闭': 'Close',
    '开始录制': 'Start recording', '停止录制': 'Stop recording', '录制设置': 'Recording settings', '退出': 'Quit',
    '录制中': 'Recording', '已暂停': 'Paused', '唤起工具条': 'summon toolbar',
    '正在读取窗口列表…': 'Loading window list…', '没找到可录的窗口，打开一个窗口再试。': 'No recordable window found. Open one and retry.',
    '点选一个窗口，再按「开始」。': 'Pick a window, then press Start.', '先点选一个窗口。': 'Pick a window first.',
    '拖框选择录制区域，Esc 取消': 'Drag to select area, Esc to cancel', '太小了': 'Too small', '框选区域': 'Select region',
    '录制完成喵~': 'Recording done!', '打开文件': 'Open file', '再录一个': 'Record another', '知道了': 'OK',
    '录制没能开始': 'Recording failed to start', '未知错误': 'Unknown error',
    '截图已保存（图片已复制到剪贴板）': 'Screenshot saved (image copied to clipboard)', '截图失败': 'Screenshot failed',
    '截图采集为空': 'Screenshot capture was empty', '录像文件夹不可用': 'Recordings folder unavailable',
    '部分快捷键注册失败': 'Some hotkeys failed to register',
    '可能被别的软件占用，去托盘「录制设置」里换一个。': 'may be taken by another app; change it in tray > Recording settings.',
    '按下组合键…': 'Press combo…', 'Esc 取消。': 'Esc to cancel.',
    '要带 Ctrl/Alt/Shift 之一，再按一次。': 'Must include Ctrl/Alt/Shift, try again.',
    '注册失败，可能被别的软件占用，换一个试试。': 'Registration failed, maybe taken by another app.',
    '已被另一个功能占用，换一个。': 'is already used by another action.',
    '帧率要在 5–120 之间，已恢复为': 'Frame rate must be 5–120, restored to',
    '找不到屏幕源': 'No screen source found', '框选区域太小': 'Selected region too small',
    '画面尺寸为 0，采集失败': 'Capture size is 0, capture failed',
    '系统声音没录上（采集失败），已只录画面': 'System audio failed; recorded video only',
    '系统声音轨道为空，可能没录上声音': 'System audio track empty; audio may be missing',
    '保存失败：': 'Save failed: ', '路径不存在：': 'Path does not exist: ', '路径不是文件夹：': 'Path is not a folder: ',
    '。请在设置里重新选择保存文件夹。': '. Choose a save folder again in Settings.',
    '保存文件夹无写入权限：': 'Save folder is not writable: ', '）。请换一个文件夹。': '). Choose another folder.',
    '没检测到麦克风。': 'No microphone detected.', '已检测到': 'Detected', '个麦克风。': ' microphone(s).',
    '麦克风检测失败：': 'Mic detection failed: ', '，检查权限。': ', check permissions.',
    '麦克风没录上（': 'Microphone not recorded (', '），检查麦克风权限/设备': '), check mic permission/device',
    '已设为': 'Set to', '已设为：': 'Set to: ',
    '区域截图': 'Region screenshot', '截图后复制到剪贴板': 'Copy screenshot to clipboard',
    '复制': 'Copy', '保存': 'Save', '取消': 'Cancel', '关闭工具条': 'Close toolbar',
    '拖框选择截图区域，Esc 取消': 'Drag to select screenshot area, Esc to cancel',
    '截图已复制到剪贴板': 'Screenshot copied to clipboard', '截图已保存': 'Screenshot saved',
    '截图已保存并复制到剪贴板': 'Screenshot saved and copied to clipboard',
    '录制启动超时，采集没响应': 'Recording start timed out, capture did not respond',
    '开始失败：': 'Start failed: ', '开始': 'Start',
    '框选录制': 'Select area & record', '框选录制（备用键）': 'Select area & record (alternate)',
    '拖框选择录制区域，回车录全屏，Esc 取消': 'Drag to select; Enter records full screen; Esc cancels',
    '拖动边框或圆点微调，方向键移动，回车开始录制': 'Drag to adjust, arrows to move, Enter to record',
    '拖动边框或圆点微调，回车确认，Esc 取消': 'Drag to adjust, Enter to confirm, Esc to cancel',
    '开': 'on', '关': 'off', '停止录制': 'Stop recording', '录制进程意外退出': 'The recording process exited unexpectedly',
    '点选窗口后按「开始」，双击直接录。': 'Pick a window and press Start, or double-click it.',
    '画面': 'Video', '更多': 'More', '常用': 'Basics', '帧率': 'Frame rate', '自定义帧率（5–120）': 'Custom frame rate (5–120)',
    '倒计时（秒）': 'Countdown (s)', '保存到': 'Save to', '文件与录完后': 'Files & after recording',
    '高亮圈颜色': 'Ring color', '高亮圈大小': 'Ring size', '默认范围': 'Default area',
    '按下组合键…（Esc 取消）': 'Press keys… (Esc cancels)', '，正在使用。': ' is now active.',
    '注册失败，可能被别的软件占用，已保留原快捷键。': 'Registration failed (in use elsewhere); kept the old hotkey.',
  };
  function resolveLang(setting, systemLocale) {
    if (setting === 'zh-CN' || setting === 'en-US') return setting;
    return /^zh/i.test(systemLocale || '') ? 'zh-CN' : 'en-US';
  }
  function t(lang, zh) {
    if (lang !== 'en-US') return zh;
    return en[zh] || zh;
  }
  // 渲染层：按源文案替换文本节点与 title
  function applyI18n(lang) {
    if (lang !== 'en-US' || typeof document === 'undefined') return;
    document.title = t(lang, document.title);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      const trimmed = n.nodeValue.trim();
      if (trimmed && en[trimmed]) n.nodeValue = n.nodeValue.replace(trimmed, en[trimmed]);
    }
    document.querySelectorAll('[title]').forEach((el) => { el.title = t(lang, el.title); });
  }
  return { en, resolveLang, t, applyI18n, languages: ['auto', 'zh-CN', 'en-US'] };
});
