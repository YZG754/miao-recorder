// 隐藏录制引擎窗口：采集画面+声音，MediaRecorder 直出 MP4（不支持则 webm）。
let recorder = null, streams = [], drawTimer = null, guardTimer = null, audioCtx = null;
let cursorPoint = null, busy = false, abort = false, saving = Promise.resolve(), lang = 'zh-CN';
let activeMs = 0, lastTick = 0, segmentStartMs = 0, totalBytes = 0;

const tr = (zh) => I18N.t(lang, zh);
const errText = (e) => (e && e.name ? e.name + ': ' : '') + (e && e.message ? e.message : String(e));

function cleanup() {
  clearInterval(drawTimer); clearInterval(guardTimer);
  drawTimer = guardTimer = null;
  for (const s of streams) s.getTracks().forEach((t) => t.stop());
  streams = [];
  if (audioCtx) { audioCtx.close().catch(() => {}); audioCtx = null; }
  recorder = null; busy = false; cursorPoint = null;
}

async function captureSource(sourceId, fps, withSystemAudio, showCursor) {
  const audio = withSystemAudio ? { mandatory: { chromeMediaSource: 'desktop' } } : false;
  const video = { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: sourceId, maxFrameRate: fps } };
  try {
    return await navigator.mediaDevices.getUserMedia({ audio, video: Object.assign({}, video, { cursor: showCursor ? 'always' : 'never' }) });
  } catch (e) {
    // 个别环境不认 cursor 约束，去掉重试一次；仍失败把原始错误抛出去
    if (e && (e.name === 'OverconstrainedError' || e.name === 'TypeError')) return navigator.mediaDevices.getUserMedia({ audio, video });
    throw e;
  }
}

function requestStop() {
  abort = true;
  if (recorder && recorder.state !== 'inactive') recorder.stop();
}

async function start(config) {
  const { settings } = config;
  const warnings = [];
  lang = config.lang || 'zh-CN';
  busy = true; abort = false;
  const checkAbort = () => { if (abort) throw new Error('aborted'); };
  try {
    let sourceId = config.sourceId || '';
    let pick = null, displayBounds = null;
    if (config.mode === 'fullscreen' || config.mode === 'region') {
      const screens = (await window.api.listSources(true)).filter((s) => s.isScreen);
      if (!screens.length) throw new Error(tr('找不到屏幕源'));
      const wanted = config.mode === 'region' && config.regionPick ? config.regionPick.displayId : settings.displayId;
      const target = screens.find((s) => String(s.displayId) === String(wanted)) || screens[0];
      if (config.mode === 'region') pick = config.regionPick;
      sourceId = target.id;
      displayBounds = (pick && pick.bounds) || target.bounds;
    }
    checkAbort();

    let screenStream;
    try {
      screenStream = await captureSource(sourceId, settings.fps, settings.systemAudio, settings.showCursor);
    } catch (e) {
      if (!settings.systemAudio) throw e;
      screenStream = await captureSource(sourceId, settings.fps, false, settings.showCursor);
      warnings.push(tr('系统声音没录上（采集失败），已只录画面'));
    }
    streams.push(screenStream);
    checkAbort();

    const video = document.createElement('video');
    video.muted = true;
    video.srcObject = new MediaStream(screenStream.getVideoTracks());
    const ready = new Promise((r) => { video.onloadedmetadata = r; });
    await video.play();
    if (!video.videoWidth) await ready;
    const srcW = video.videoWidth, srcH = video.videoHeight;
    if (!srcW || !srcH) throw new Error(tr('画面尺寸为 0，采集失败'));

    // 区域裁剪：遮罩坐标是 DIP，按实际采集宽度换算成像素
    const scale = displayBounds ? srcW / displayBounds.width : 1;
    let crop = null;
    if (pick) {
      crop = RecCore.cropRect(pick.region, scale, srcW, srcH);
      if (crop.width < 16 || crop.height < 16) throw new Error(tr('框选区域太小'));
    }
    const out = RecCore.outputSize(crop ? crop.width : srcW, crop ? crop.height : srcH, settings.resolution, { width: settings.customWidth, height: settings.customHeight, keepAspect: settings.keepAspect });
    const canvas = document.createElement('canvas');
    canvas.width = out.width; canvas.height = out.height;
    const ctx = canvas.getContext('2d');
    const draw = () => {
      // 窗口录制时窗口可能被缩放：按当前尺寸等比居中，不拉伸
      const c = crop || { x: 0, y: 0, width: video.videoWidth || srcW, height: video.videoHeight || srcH };
      let w = out.width, h = out.height;
      if (config.mode === 'window') {
        const k = Math.min(out.width / c.width, out.height / c.height);
        w = c.width * k; h = c.height * k;
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, out.width, out.height);
      }
      ctx.drawImage(video, c.x, c.y, c.width, c.height, (out.width - w) / 2, (out.height - h) / 2, w, h);
      if (settings.clickHighlight && cursorPoint && displayBounds) {
        const cx = ((cursorPoint.x - displayBounds.x) * scale - c.x) * (out.width / c.width);
        const cy = ((cursorPoint.y - displayBounds.y) * scale - c.y) * (out.height / c.height);
        if (cx >= 0 && cy >= 0 && cx <= out.width && cy <= out.height) {
          ctx.beginPath();
          ctx.arc(cx, cy, settings.highlightSize, 0, Math.PI * 2);
          ctx.strokeStyle = settings.highlightColor;
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      }
    };
    draw();
    // 录制窗口是隐藏的，rAF 会被节流/暂停，用定时器驱动绘制
    drawTimer = setInterval(draw, Math.max(8, Math.round(1000 / settings.fps)));
    const canvasStream = canvas.captureStream(settings.fps);
    streams.push(canvasStream);

    // 声音混音：系统声音 + 麦克风
    const sysAudio = screenStream.getAudioTracks();
    let micStream = null;
    if (settings.microphone) {
      try {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: settings.micDeviceId ? { exact: settings.micDeviceId } : undefined, noiseSuppression: !!settings.noiseSuppression, echoCancellation: true } });
        streams.push(micStream);
      } catch (e) {
        warnings.push(tr('麦克风没录上（') + e.name + tr('），检查麦克风权限/设备'));
      }
    }
    checkAbort();
    let audioTracks = [];
    if (sysAudio.length || micStream) {
      audioCtx = new AudioContext();
      const dest = audioCtx.createMediaStreamDestination();
      const mix = (stream, volume) => { const g = audioCtx.createGain(); g.gain.value = volume / 100; audioCtx.createMediaStreamSource(stream).connect(g); g.connect(dest); };
      if (sysAudio.length) mix(new MediaStream(sysAudio), settings.systemVolume);
      if (micStream) mix(micStream, settings.micVolume);
      audioTracks = dest.stream.getAudioTracks();
    } else if (settings.systemAudio && !warnings.length) {
      warnings.push(tr('系统声音轨道为空，可能没录上声音'));
    }

    const combined = new MediaStream([...canvasStream.getVideoTracks(), ...audioTracks]);
    const picked = RecCore.pickMimeType((t) => MediaRecorder.isTypeSupported(t), settings.format, audioTracks.length > 0);
    let failed = false;
    const fail = (message) => {
      if (failed) return;
      failed = true;
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      cleanup();
      window.api.recError(message);
    };
    const startSegment = () => {
      const chunks = [];
      const rec = new MediaRecorder(combined, {
        mimeType: picked.mimeType || undefined,
        videoBitsPerSecond: RecCore.videoBitrate(out.width, out.height, settings.fps, settings.bitrateMode),
        audioBitsPerSecond: 128000,
      });
      rec.ondataavailable = (e) => { if (e.data && e.data.size) { chunks.push(e.data); totalBytes += e.data.size; } };
      rec.onerror = (e) => fail(errText(e.error || e));
      rec.onstop = () => {
        const isFinal = recorder === rec; // 分段切换时 recorder 已指向新的一段
        const save = async () => {
          const blob = new Blob(chunks, { type: rec.mimeType || 'video/webm' });
          return window.api.saveRecording(await blob.arrayBuffer(), picked.ext);
        };
        const task = saving.then(save);
        saving = task.catch(() => {});
        task.then((file) => {
          if (isFinal && !failed) { cleanup(); window.api.recStopped(file); }
        }).catch((e) => fail(tr('保存失败：') + e.message));
      };
      recorder = rec;
      segmentStartMs = activeMs;
      recorder.start(1000);
    };

    activeMs = totalBytes = 0; lastTick = Date.now();
    startSegment();
    // 被录的窗口关掉 / 画面源断开时，自动收尾保存
    screenStream.getVideoTracks()[0].onended = requestStop;
    guardTimer = setInterval(() => {
      const now = Date.now();
      if (recorder.state === 'recording') activeMs += now - lastTick; // 暂停时间不计
      lastTick = now;
      const overTime = settings.autoStopMinutes > 0 && activeMs >= settings.autoStopMinutes * 60000;
      const overSize = settings.autoStopMB > 0 && totalBytes >= settings.autoStopMB * 1048576;
      if (overTime || overSize) { requestStop(); return; }
      if (settings.segmentMinutes > 0 && recorder.state === 'recording' && activeMs - segmentStartMs >= settings.segmentMinutes * 60000) {
        const old = recorder;
        startSegment(); // 先开新段再停旧段，减少段间丢帧
        old.stop();
      }
    }, 250);
    window.api.recStarted(warnings);
  } catch (e) {
    cleanup();
    if (abort) window.api.recStopped(null); else window.api.recError(errText(e));
  }
}

window.api.on('do-start', (config) => { if (!busy) start(config); });
window.api.on('request-stop', requestStop);
window.api.on('request-pause', () => {
  if (!recorder) return;
  if (recorder.state === 'recording') { recorder.pause(); window.api.recPaused(true); }
  else if (recorder.state === 'paused') { recorder.resume(); window.api.recPaused(false); }
});
window.api.on('cursor-pos', (p) => { cursorPoint = p; });
