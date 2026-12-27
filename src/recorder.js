// 隐藏录制引擎窗口：采集画面+声音，MediaRecorder 直出 MP4（不支持则 webm）。
let recorder = null, chunks = [], streams = [], rafId = 0, drawTimer = null, audioCtx = null;
let currentExt = 'webm', cursorPoint = null, drawState = null, pausedFlag = false;
let combinedStream = null, segmentTimer = null, guardTimer = null, finalStop = true, pendingSegment = false, recSettings = null, startedAtMs = 0, totalBytes = 0;
const warnings = [];

function stopAllTracks() {
  if (segmentTimer) clearInterval(segmentTimer); segmentTimer = null;
  if (guardTimer) clearInterval(guardTimer); guardTimer = null;
  for (const s of streams) s.getTracks().forEach((t) => t.stop());
  streams = [];
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
  if (drawTimer) clearInterval(drawTimer);
  drawTimer = null;
  if (audioCtx) { audioCtx.close().catch(() => {}); audioCtx = null; }
}

async function captureSource(sourceId, fps, withSystemAudio, showCursor) {
  const base = {
    audio: withSystemAudio ? { mandatory: { chromeMediaSource: 'desktop' } } : false,
    video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: sourceId, maxFrameRate: fps } },
  };
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: base.audio,
      video: Object.assign({}, base.video, { cursor: showCursor ? 'always' : 'never' }),
    });
  } catch (e) {
    // 个别环境不认 cursor 约束，去掉重试一次；仍失败把原始错误抛出去
    if (e && (e.name === 'OverconstrainedError' || e.name === 'TypeError')) {
      return navigator.mediaDevices.getUserMedia(base);
    }
    throw e;
  }
}

async function start(config) {
  const { settings } = config;
  warnings.length = 0;
  try {
    let sourceId = config.sourceId || '';
    let region = null, scaleFactor = 1, displayBounds = null;
    if (config.mode === 'fullscreen' || config.mode === 'region') {
      const sources = await window.api.listSources();
      const screens = sources.filter((s) => s.isScreen);
      if (!screens.length) throw new Error('找不到屏幕源');
      let target = (settings.displayId && screens.find((x) => String(x.displayId) === String(settings.displayId))) || screens[0];
      if (config.mode === 'region' && config.regionPick) {
        target = screens.find((s) => String(s.displayId) === String(config.regionPick.displayId)) || screens[0];
        region = config.regionPick.region;
        scaleFactor = config.regionPick.scaleFactor || 1;
        displayBounds = config.regionPick.bounds;
      }
      sourceId = target.id;
      if (target.bounds) displayBounds = displayBounds || target.bounds;
      scaleFactor = target.scaleFactor || scaleFactor;
    }

    let screenStream;
    try {
      screenStream = await captureSource(sourceId, settings.fps, settings.systemAudio, settings.showCursor);
    } catch (e) {
      if (settings.systemAudio) {
        warnings.push('系统声音没录上（采集失败），已只录画面');
        screenStream = await captureSource(sourceId, settings.fps, false, settings.showCursor);
      } else throw e;
    }
    streams.push(screenStream);

    const video = document.createElement('video');
    video.srcObject = new MediaStream(screenStream.getVideoTracks());
    video.muted = true;
    await video.play();
    await new Promise((r) => {
      if (video.videoWidth) r();
      else video.onloadedmetadata = r;
    });
    const srcW = video.videoWidth, srcH = video.videoHeight;
    if (!srcW || !srcH) throw new Error('画面尺寸为 0，采集失败');

    // 区域裁剪：遮罩坐标是 DIP，乘 scaleFactor 换算到采集像素
    let crop = { x: 0, y: 0, width: srcW, height: srcH };
    if (region) {
      crop = {
        x: Math.round(region.x * scaleFactor), y: Math.round(region.y * scaleFactor),
        width: Math.round(region.width * scaleFactor), height: Math.round(region.height * scaleFactor),
      };
      crop.width = Math.min(crop.width, srcW - crop.x);
      crop.height = Math.min(crop.height, srcH - crop.y);
      if (crop.width < 16 || crop.height < 16) throw new Error('框选区域太小');
    }
    const out = RecCore.outputSize(crop.width, crop.height, settings.resolution, { width: settings.customWidth, height: settings.customHeight, keepAspect: settings.keepAspect });
    const canvas = document.createElement('canvas');
    canvas.width = out.width; canvas.height = out.height;
    const ctx = canvas.getContext('2d');
    drawState = { video, ctx, crop, out, settings, displayBounds, scaleFactor };
    const draw = () => {
      if (!drawState) return;
      ctx.drawImage(video, crop.x, crop.y, crop.width, crop.height, 0, 0, out.width, out.height);
      if (settings.clickHighlight && cursorPoint && displayBounds) {
        const cx = (cursorPoint.x - displayBounds.x - (region ? region.x : 0)) * scaleFactor * (out.width / crop.width);
        const cy = (cursorPoint.y - displayBounds.y - (region ? region.y : 0)) * scaleFactor * (out.height / crop.height);
        if (cx >= 0 && cy >= 0 && cx <= out.width && cy <= out.height) {
          ctx.beginPath();
          ctx.arc(cx, cy, settings.highlightSize || 28, 0, Math.PI * 2);
          ctx.strokeStyle = settings.highlightColor || '#57b894';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      }
    };
    draw();
    // 录制窗口是隐藏的，rAF 会被节流/暂停，用定时器驱动绘制
    drawTimer = setInterval(draw, Math.max(8, Math.round(1000 / (settings.fps || 30))));
    const canvasStream = canvas.captureStream(settings.fps);
    streams.push(canvasStream);

    // 声音混音：系统声音 + 麦克风
    const audioTracks = [];
    const sysAudio = screenStream.getAudioTracks();
    let micStream = null;
    if (settings.microphone) {
      try {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: settings.micDeviceId ? { exact: settings.micDeviceId } : undefined, noiseSuppression: !!settings.noiseSuppression, echoCancellation: true }, video: false });
        streams.push(micStream);
      } catch (e) {
        warnings.push('麦克风没录上（' + e.name + '），检查麦克风权限/设备');
      }
    }
    if (sysAudio.length || micStream) {
      audioCtx = new AudioContext();
      const dest = audioCtx.createMediaStreamDestination();
      if (sysAudio.length) { const g = audioCtx.createGain(); g.gain.value = (settings.systemVolume ?? 100) / 100; audioCtx.createMediaStreamSource(new MediaStream(sysAudio)).connect(g); g.connect(dest); }
      if (micStream) { const g = audioCtx.createGain(); g.gain.value = (settings.micVolume ?? 100) / 100; audioCtx.createMediaStreamSource(micStream).connect(g); g.connect(dest); }
      audioTracks.push(...dest.stream.getAudioTracks());
    } else if (settings.systemAudio && !warnings.length) {
      warnings.push('系统声音轨道为空，可能没录上声音');
    }

    combinedStream = new MediaStream([...canvasStream.getVideoTracks(), ...audioTracks]);
    recSettings = settings;
    const picked = RecCore.pickMimeType((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t), settings.format, audioTracks.length > 0);
    currentExt = picked.ext;
    finalStop = true; pendingSegment = false; totalBytes = 0; startedAtMs = Date.now();
    const startSegment = () => {
      chunks = [];
      recorder = new MediaRecorder(combinedStream, {
        mimeType: picked.mimeType || undefined,
        videoBitsPerSecond: RecCore.videoBitrate(out.width, out.height, settings.fps, settings.bitrateMode),
        audioBitsPerSecond: 128000,
      });
      recorder.ondataavailable = (e) => { if (e.data && e.data.size) { chunks.push(e.data); totalBytes += e.data.size; } };
      recorder.onstop = async () => {
        const isFinal = !pendingSegment; pendingSegment = false;
        try {
          const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
          const buf = await blob.arrayBuffer();
          const file = await window.api.saveRecording(buf, currentExt);
          if (isFinal) { drawState = null; stopAllTracks(); window.api.recStopped(file); recorder = null; }
          else startSegment();
        } catch (e) {
          drawState = null; stopAllTracks(); window.api.recError('保存失败：' + e.message); recorder = null;
        }
        chunks = [];
      };
      recorder.start(1000);
    };
    startSegment();
    if (settings.segmentMinutes > 0) {
      segmentTimer = setInterval(() => {
        if (recorder && recorder.state === 'recording') { pendingSegment = true; recorder.stop(); }
      }, settings.segmentMinutes * 60000);
    }
    if (settings.autoStopMinutes > 0 || settings.autoStopMB > 0) {
      guardTimer = setInterval(() => {
        const overTime = settings.autoStopMinutes > 0 && Date.now() - startedAtMs >= settings.autoStopMinutes * 60000;
        const overSize = settings.autoStopMB > 0 && totalBytes >= settings.autoStopMB * 1024 * 1024;
        if ((overTime || overSize) && recorder && recorder.state !== 'inactive') { finalStop = true; recorder.stop(); }
      }, 1000);
    }
    pausedFlag = false;
    // 注意：startSegment() 里已经 start 过，这里不能再 start，
    // 二次 start 会抛 InvalidStateError 把整次录制打掉（v1.0.0「开始没用」根源）。
    window.api.recStarted(warnings.slice());
  } catch (e) {
    drawState = null;
    stopAllTracks();
    window.api.recError((e && e.name ? e.name + ': ' : '') + (e && e.message ? e.message : String(e)));
  }
}

window.api.on('do-start', (config) => {
  if (recorder && recorder.state !== 'inactive') return;
  start(config);
});
window.api.on('request-stop', () => {
  finalStop = true; if (recorder && recorder.state !== 'inactive') recorder.stop();
});
window.api.on('request-pause', () => {
  if (!recorder) return;
  if (recorder.state === 'recording') { recorder.pause(); pausedFlag = true; window.api.recPaused(true); }
  else if (recorder.state === 'paused') { recorder.resume(); pausedFlag = false; window.api.recPaused(false); }
});
window.api.on('cursor-pos', (p) => { cursorPoint = p; });
