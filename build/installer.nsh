; Pages of the Windows installer and uninstaller.
; Installing: welcome, progress, done. Updating: progress only, then the app reopens.

!define MUI_ABORTWARNING

; The icon's colours on every page: blush paper, plum text and a pink progress bar.
!define MUI_BGCOLOR "FFF4F7"
!define MUI_TEXTCOLOR "4A1630"
!define MUI_INSTFILESPAGE_COLORS "FF4F81 FFF4F7"
!define MUI_INSTFILESPAGE_PROGRESSBAR "colored"

; Always install for the current user, so no administrator rights are asked for.
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

!macro customWelcomePage
  !insertmacro skipPageIfUpdated
  !define MUI_WELCOMEPAGE_TITLE "Hi, I'm Mech Click!"
  !define MUI_WELCOMEPAGE_TEXT "I give your keyboard the sound of real mechanical switches.$\r$\n$\r$\nSetup takes a few seconds and needs no administrator rights.$\r$\n$\r$\nClick Next to begin."
  !insertmacro MUI_PAGE_WELCOME
!macroend

!macro customPageAfterChangeDir
  !define MUI_PAGE_HEADER_TEXT "Getting your switches ready"
  !define MUI_PAGE_HEADER_SUBTEXT "This only takes a moment."
!macroend

!macro customInstall
  ; An update closes the progress window by itself.
  ${if} ${isUpdated}
    SetAutoClose true
  ${endif}
!macroend

!macro customFinishPage
  Function StartApp
    ${if} ${isUpdated}
      StrCpy $1 "--updated"
    ${else}
      StrCpy $1 ""
    ${endif}
    ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "$1"
  FunctionEnd

  Function finishPre
    ${if} ${isUpdated}
      Call StartApp
      Abort
    ${endif}
  FunctionEnd

  !define MUI_PAGE_CUSTOMFUNCTION_PRE finishPre
  !define MUI_FINISHPAGE_TITLE "All set!"
  !define MUI_FINISHPAGE_TEXT "Mech Click is installed. Look for the yellow M near the clock, then start typing."
  !define MUI_FINISHPAGE_RUN
  !define MUI_FINISHPAGE_RUN_TEXT "Open Mech Click"
  !define MUI_FINISHPAGE_RUN_FUNCTION StartApp
  !insertmacro MUI_PAGE_FINISH
!macroend

!macro customUnWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "Time to say goodbye?"
  !define MUI_WELCOMEPAGE_TEXT "This removes Mech Click from your computer.$\r$\n$\r$\nClick Next to continue."
  !insertmacro MUI_UNPAGE_WELCOME
!macroend

!macro customUninstallPage
  !define MUI_FINISHPAGE_TITLE "Mech Click has left"
  !define MUI_FINISHPAGE_TEXT "Thanks for typing with me."
!macroend

!macro customUnInstall
  ; Updates run the old uninstaller too; leave the user's choices alone then.
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "app.mechclick.desktop"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Mech Click"
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Also remove your Mech Click settings?" /SD IDNO IDNO keepSettings
      RMDir /r "$APPDATA\Mech Click"
    keepSettings:
  ${endif}
!macroend
