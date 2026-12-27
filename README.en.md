# Miao Recorder

A simple Windows screen recorder that feels like a system feature: tray resident, hotkey-summoned toolbar, no taskbar clutter.

![Toolbar](docs/preview-toolbar.png)
![Settings](docs/preview-settings.png)

## Usage

- After install it launches at startup and lives in the tray (can be turned off in tray menu / settings).
- Press **Ctrl+Shift+R** (customizable) to summon the top toolbar: pick Full screen / Window / Region, toggle audio, hit Start.
- While recording only a small floating bar remains (red dot timer, pause, stop), draggable; the hotkey also stops.
- Tray menu: Start recording, Recording settings, Open recordings folder, Take screenshot, Launch at startup, Quit.
- When done, choose Open file / Open folder / Record another. Default folder: `Videos\Miao Recorder`, timestamped file names.
- Settings are grouped: Recording / Audio / Files / Hotkeys / General. Custom fps (5–120), resolution presets + custom size, cursor highlight, countdown, auto-stop, segment recording, volumes, mic device, file name template, theme, language (简体中文 / English, follows system by default).

## Format and audio

- MP4 first via MediaRecorder; falls back to WebM when unsupported, saved with the real extension. No bundled ffmpeg.
- System audio + microphone can be mixed; failures are reported honestly.

## Floating bar stays out of recordings

The toolbar and floating bar call Electron `setContentProtection(true)` (Windows `WDA_EXCLUDEFROMCAPTURE`, Win10 2004+ / Win11 21H2). The region overlay closes before recording starts. Some GPU drivers / remote desktop may ignore content protection; drag the bar outside the region then. Real-device verification pending.

## Install

Run `MiaoRecorder-Setup-1.0.3.exe`: custom path, shortcuts, in-place upgrade keeps settings, uninstall removes the startup entry (settings stay in `%APPDATA%\miao-recorder`).

Not code-signed: SmartScreen may warn — click "More info → Run anyway". A portable zip is also provided.

## Limitations

- Region recording captures the display under the cursor (or the selected display); full screen uses the selected/primary display.
- DRM-protected content may record as black; that's a system restriction.

## Build

```bash
electron src            # run (needs Electron)
node test/core.test.js  # core logic tests
# Package: unzip Electron win32-x64 -> resources/app.asar (asar pack src)
# -> replace exe icon with resedit -> trim locales -> makensis installer.nsi
```

## License

MIT
