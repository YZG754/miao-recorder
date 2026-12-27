const assert = require('assert');
const core = require('../src/core');
let n = 0;
const eq = (a, b, msg) => { assert.deepStrictEqual(a, b, msg); n++; };

// 区域归一化：任意拖向、钳制、太小取消
eq(core.normalizeRegion(100, 100, 300, 250, { width: 1920, height: 1080 }), { x: 100, y: 100, width: 200, height: 150 });
eq(core.normalizeRegion(300, 250, 100, 100, { width: 1920, height: 1080 }), { x: 100, y: 100, width: 200, height: 150 });
eq(core.normalizeRegion(1900, 1000, 2500, 1400, { width: 1920, height: 1080 }), { x: 1900, y: 1000, width: 20, height: 80 });
eq(core.normalizeRegion(10, 10, 20, 20, { width: 1920, height: 1080 }), null);

// 输出尺寸
eq(core.outputSize(1920, 1080, 'original'), { width: 1920, height: 1080 });
eq(core.outputSize(2560, 1440, '1080p'), { width: 1920, height: 1080 });
eq(core.outputSize(1920, 1080, '720p'), { width: 1280, height: 720 });
eq(core.outputSize(801, 601, 'original'), { width: 800, height: 600 });

// 文件名
eq(core.recordingFileName(new Date(2026, 11, 27, 18, 5, 9), 'mp4'), '喵喵录屏_20261227_180509.mp4');

// MIME 选择：MP4 优先、回退 webm、全不支持
eq(core.pickMimeType(() => true).ext, 'mp4');
eq(core.pickMimeType((t) => t.startsWith('video/webm')).ext, 'webm');
eq(core.pickMimeType(() => false), { mimeType: '', ext: 'webm' });
eq(core.pickMimeType(() => { throw new Error('x'); }).ext, 'webm');

// 设置清洗
const s = core.sanitizeSettings({ mode: 'bad', fps: 24, resolution: '4k', shortcut: 'R', autoStart: 0 });
eq([s.mode, s.fps, s.resolution, s.shortcut, s.autoStart], ['fullscreen', 24, 'original', 'Control+Shift+R', false]);
eq(core.sanitizeSettings(null).autoStart, true);
eq(core.sanitizeSettings({ fps: 60 }).fps, 60);

// 快捷键校验
eq(core.isValidShortcut('Control+Shift+R'), true);
eq(core.isValidShortcut('Alt+F9'), true);
eq(core.isValidShortcut('R'), false);
eq(core.isValidShortcut('Control+Shift'), false);
eq(core.isValidShortcut(''), false);

// 码率与计时
eq(core.videoBitrate(1920, 1080, 30), 10000000);
eq(core.videoBitrate(1920, 1080, 60), 20000000);
eq(core.formatElapsed(65000), '01:05');
eq(core.formatElapsed(3661000), '01:01:01');

console.log(`core tests passed: ${n}`);

// 扩展设置
eq(core.sanitizeSettings({ fps: 999 }).fps, 120);
eq(core.sanitizeSettings({ fps: 1 }).fps, 5);
eq(core.sanitizeSettings({ fps: 'abc' }).fps, 30);
eq(core.outputSize(1920, 1080, '480p'), { width: 852, height: 480 });
eq(core.outputSize(1920, 1080, 'custom', { width: 1000, height: 1000, keepAspect: true }), { width: 1000, height: 562 });
eq(core.outputSize(1920, 1080, 'custom', { width: 1000, height: 1000, keepAspect: false }), { width: 1000, height: 1000 });
eq(core.recordingFileName(new Date(2026,11,27,18,5,9), 'mp4', '录像_{date}_{seq}', 7), '录像_20261227_007.mp4');
eq(core.recordingFileName(new Date(), 'mp4', 'a/b:c'), 'a_b_c.mp4');
eq(core.pickMimeType(() => true, 'webm').ext, 'webm');
eq(core.sanitizeSettings({ highlightColor: 'red' }).highlightColor, '#57b894');
console.log('extended tests ok');

// v1.0.1 修复回归
eq(core.cropRect({x:100,y:50,width:200,height:100}, 1.5, 2880, 1620), {x:150,y:75,width:300,height:150});
eq(core.cropRect({x:1900,y:1000,width:200,height:200}, 1, 1920, 1080), {x:1900,y:1000,width:20,height:80});
eq(core.cropRect({x:0,y:0,width:100,height:100}, 0, 800, 600), {x:0,y:0,width:100,height:100});
eq(core.sanitizeSettings(null).screenshotCopyToClipboard, true);
eq(core.sanitizeSettings({screenshotCopyToClipboard:false}).screenshotCopyToClipboard, false);
const noAudioMime = core.pickMimeType(() => true, 'auto', false);
eq(noAudioMime.mimeType.includes('mp4a'), false);
const fs = require('fs');
const recorderSrc = fs.readFileSync(__dirname + '/../src/recorder.js', 'utf8');
eq((recorderSrc.match(/recorder\.start\(/g) || []).length, 1); // 二次 start 是 v1.0.0 开始没用根源
const mainSrc = fs.readFileSync(__dirname + '/../src/main.js', 'utf8');
eq(mainSrc.includes('clipboard.writeImage('), false); // Electron 45 已移除
eq(mainSrc.includes("on('blur'"), false); // 工具条不失焦关闭
eq(mainSrc.includes('toggleToolbar'), true);
eq(mainSrc.includes('ClipboardItem'), true);
console.log('v1.0.1 regression tests ok');

// 快捷键按键名：Electron accelerator 格式
eq(['KeyR', 'Digit1', 'F9', 'ArrowUp', 'Numpad3', 'Space', 'ShiftLeft'].map(core.acceleratorKey), ['R', '1', 'F9', 'Up', 'num3', 'Space', '']);
console.log('accelerator tests ok');

// 框选微调：移动不出屏，缩放不小于 16
const B = { width: 800, height: 600 }, R = { x: 100, y: 100, width: 200, height: 100 };
eq(core.adjustRegion(R, 'move', 9999, -9999, B), { x: 600, y: 0, width: 200, height: 100 });
eq(core.adjustRegion(R, 'se', 50, 20, B), { x: 100, y: 100, width: 250, height: 120 });
eq(core.adjustRegion(R, 'nw', 9999, 9999, B), { x: 284, y: 184, width: 16, height: 16 });
console.log('adjust tests ok');
