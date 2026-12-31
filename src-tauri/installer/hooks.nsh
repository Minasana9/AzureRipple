; Use Tauri's normal engine for extraction, updates, uninstallation and CLI modes.
; The interactive shell is compiled into the setup at packaging time.
!define TWICE_FRAMEWORK "$%WINDIR%\Microsoft.NET\Framework\v4.0.30319"
!define TWICE_UI "${TAURIDIR}\installer"
!tempfile TWICE_SHELL
!system '"${TWICE_FRAMEWORK}\csc.exe" /nologo /target:winexe /platform:anycpu /codepage:65001 /out:"${TWICE_SHELL}" /r:"${TWICE_FRAMEWORK}\WPF\PresentationFramework.dll" /r:"${TWICE_FRAMEWORK}\WPF\PresentationCore.dll" /r:"${TWICE_FRAMEWORK}\WPF\WindowsBase.dll" /r:System.Xaml.dll /r:System.Windows.Forms.dll /resource:"${TWICE_UI}\Window.xaml",Window.xaml /resource:"${TWICE_UI}\welcome.jpg",welcome.jpg /resource:"${TAURIDIR}\..\LICENSE",License.txt /win32icon:"${TAURIDIR}\icons\icon.ico" "${TWICE_UI}\Wizard.cs"' = 0

!define MUI_CUSTOMFUNCTION_GUIINIT TwicePalInteractiveSetup
Function TwicePalInteractiveSetup
  IfSilent done
  ${GetParameters} $0
  StrCmp $0 "" 0 done
  InitPluginsDir
  File /oname=$PLUGINSDIR\TwicePalWizard.exe "${TWICE_SHELL}"
  ClearErrors
  ExecWait '"$PLUGINSDIR\TwicePalWizard.exe" "$EXEPATH" "$INSTDIR"' $0
  IfErrors done
  ; If the managed UI is unavailable, allow the standard Tauri wizard to run.
  StrCmp $0 0 success
  StrCmp $0 1 cancel done
  success:
    SetErrorLevel 0
    Quit
  cancel:
    SetErrorLevel 1
    Quit
  done:
FunctionEnd
!delfile "${TWICE_SHELL}"

; Keep the local portable copy in sync with the actual NSIS payload.
; MAINBINARYSRCPATH becomes available after Tauri includes this file.
!macro NSIS_HOOK_POSTINSTALL
  !if /FileExists "${TAURIDIR}\..\TwicePal.exe"
    !finalize 'node "${TAURIDIR}\..\scripts\sync-portable.mjs" "${MAINBINARYSRCPATH}"' = 0
  !endif
!macroend
