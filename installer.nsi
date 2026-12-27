; 喵喵录屏 NSIS 安装脚本（手工脚本，Linux 交叉打包）
; 用法: makensis -DAPP_DIR=<win-unpacked目录> -DOUT_FILE=<输出exe> installer.nsi
Unicode True
!include "MUI2.nsh"
!include "LogicLib.nsh"

!ifndef APP_DIR
  !define APP_DIR "release\win-unpacked"
!endif
!ifndef OUT_FILE
  !define OUT_FILE "release\MiaoRecorder-Setup-1.0.2.exe"
!endif

Name "喵喵录屏"
OutFile "${OUT_FILE}"
InstallDir "$LOCALAPPDATA\Programs\MiaoRecorder"
InstallDirRegKey HKCU "Software\MiaoRecorder" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma
BrandingText "喵喵录屏 1.0.2"

!define MUI_ICON "build\icon.ico"
!define MUI_UNICON "build\icon.ico"
!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\MiaoRecorder.exe"
!define MUI_FINISHPAGE_RUN_TEXT "$(RunNow)"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_UNPAGE_FINISH
!insertmacro MUI_LANGUAGE "SimpChinese"
!insertmacro MUI_LANGUAGE "English"
LangString RunNow ${LANG_SIMPCHINESE} "立即启动（托盘常驻，按 Ctrl+Shift+R 唤起）"
LangString RunNow ${LANG_ENGLISH} "Launch now (tray resident, Ctrl+Shift+R to summon)"
LangString RunningMsg ${LANG_SIMPCHINESE} "检测到喵喵录屏正在运行。点「确定」将关闭它并覆盖升级（设置保留），点「取消」退出安装。"
LangString RunningMsg ${LANG_ENGLISH} "Miao Recorder is running. OK closes it and upgrades in place (settings kept), Cancel exits setup."

Function .onInit
  ReadRegStr $0 HKCU "Software\MiaoRecorder" "InstallDir"
  ${If} $0 == ""
    ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MiaoRecorder" "InstallLocation"
  ${EndIf}
  ${If} $0 != ""
    StrCpy $INSTDIR $0
  ${EndIf}
FunctionEnd

Section "安装" SecMain
  nsExec::ExecToStack 'cmd /c tasklist /FI "IMAGENAME eq MiaoRecorder.exe" /NH | find /I "MiaoRecorder.exe"'
  Pop $0
  Pop $1
  ${If} $0 == 0
    MessageBox MB_OKCANCEL|MB_ICONINFORMATION "$(RunningMsg)" IDOK +2
    Abort
    nsExec::Exec 'taskkill /IM MiaoRecorder.exe /F'
    Sleep 800
  ${EndIf}
  SetOutPath "$INSTDIR"
  File /r "${APP_DIR}\*.*"
  File "/oname=miaorecorder.ico" "build\icon.ico"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\喵喵录屏.lnk" "$INSTDIR\MiaoRecorder.exe" "" "$INSTDIR\miaorecorder.ico" 0
  CreateDirectory "$SMPROGRAMS\喵喵录屏"
  CreateShortcut "$SMPROGRAMS\喵喵录屏\喵喵录屏.lnk" "$INSTDIR\MiaoRecorder.exe" "" "$INSTDIR\miaorecorder.ico" 0
  CreateShortcut "$SMPROGRAMS\喵喵录屏\卸载喵喵录屏.lnk" "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\MiaoRecorder" "InstallDir" "$INSTDIR"
  ; 开机自启（默认开，应用设置/托盘菜单可关；应用启动时也会按设置同步此项）
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "MiaoRecorder" '"$INSTDIR\MiaoRecorder.exe" --tray'
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MiaoRecorder" "DisplayName" "喵喵录屏 1.0.2"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MiaoRecorder" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MiaoRecorder" "DisplayIcon" '"$INSTDIR\miaorecorder.ico",0'
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MiaoRecorder" "Publisher" "YZG754"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MiaoRecorder" "DisplayVersion" "1.0.2"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MiaoRecorder" "InstallLocation" "$INSTDIR"
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /IM MiaoRecorder.exe /F'
  Sleep 500
  Delete "$DESKTOP\喵喵录屏.lnk"
  RMDir /r "$SMPROGRAMS\喵喵录屏"
  RMDir /r "$INSTDIR"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "MiaoRecorder"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "喵喵录屏"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MiaoRecorder"
  DeleteRegKey HKCU "Software\MiaoRecorder"
  ; 设置在 %APPDATA%\miao-recorder，卸载保留（重装不丢），如需彻底清除手动删该文件夹
SectionEnd
