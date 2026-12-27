// 无头截图：区域截图遮罩（冻屏图+选框+小工具条）
const { app, BrowserWindow, nativeImage } = require('electron');
const path = require('path'); const fs = require('fs');
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 960, height: 600, show: false, backgroundColor: '#000',
    webPreferences: { preload: path.join(__dirname, 'shot-preload.js'), contextIsolation: true } });
  await win.loadFile(path.join(__dirname, '..', 'src', 'overlay.html'));
  // 生成一张假桌面图（渐变+色块）当冻屏
  const fake = await win.webContents.executeJavaScript(`(() => {
    const c = document.createElement('canvas'); c.width = 960; c.height = 600;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0,0,960,600); g.addColorStop(0,'#7fb8a4'); g.addColorStop(1,'#3a5a8c');
    x.fillStyle = g; x.fillRect(0,0,960,600);
    x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(120,90,420,300);
    x.fillStyle = '#234'; x.font = '28px sans-serif'; x.fillText('Fake Desktop', 150, 150);
    x.fillStyle = 'rgba(255,220,120,.9)'; x.fillRect(620,320,240,180);
    return c.toDataURL();
  })()`);
  await win.webContents.executeJavaScript(`window.api.__emit('overlay-init',{width:960,height:600,purpose:'screenshot',imageDataUrl:${JSON.stringify(fake)},copyDefault:true,lang:'zh-CN'})`);
  const dbg = await win.webContents.executeJavaScript(`(() => {
    const opts = (x,y) => ({clientX:x, clientY:y, button:0, bubbles:true});
    document.body.dispatchEvent(new MouseEvent('mousedown', opts(200,140)));
    document.body.dispatchEvent(new MouseEvent('mousemove', opts(640,420)));
    document.body.dispatchEvent(new MouseEvent('mouseup', opts(640,420)));
    return document.querySelector('#box').style.cssText + ' | ' + document.querySelector('#actions').style.cssText;
  })()`);
  console.log('DBG', dbg);
  await new Promise(r => setTimeout(r, 500));
  const img = await win.webContents.capturePage();
  fs.writeFileSync(path.join(__dirname, '..', 'release', 'preview-screenshot-region.png'), img.toPNG());
  console.log('saved preview-screenshot-region.png');
  app.quit();
});
