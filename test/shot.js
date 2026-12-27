// 无头截图：electron test/shot.js <html> <out.png> <w> <h>
const { app, BrowserWindow } = require('electron');
const path = require('path');
const _i = process.argv.findIndex(a=>a.endsWith('shot.js')); const [html, out, w, h] = process.argv.slice(_i+1);
app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: Number(w) || 560, height: Number(h) || 400, show: false,
    backgroundColor: '#888888',
    webPreferences: { preload: path.join(__dirname, 'shot-preload.js'), contextIsolation: true },
  });
  win.webContents.on('console-message',(_e,l,m)=>console.log('PAGE',m));
  await win.loadFile(path.join(__dirname, '..', 'src', html));
  await new Promise((r) => setTimeout(r, 2500));
  const img = await win.webContents.capturePage();
  require('fs').writeFileSync(out, img.toPNG());
  console.log('saved', out);
  app.quit();
});
