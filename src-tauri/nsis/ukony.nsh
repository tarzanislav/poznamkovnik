; SPDX-License-Identifier: MPL-2.0
; Doplnky k inštalátoru, ktorý skladá Tauri (docs/rozhodnutia/0015-windows.md).

; Bežiacu aplikáciu požiada, aby všetko uložila a skončila. Keby neposlúchla, inštalátor ju potom zavrie sám.
!macro UkonciAplikaciu
  ${If} ${FileExists} "$INSTDIR\${MAINBINARYNAME}.exe"
    ExecWait '"$INSTDIR\${MAINBINARYNAME}.exe" --ukonci'
  ${EndIf}
!macroend

!macro NSIS_HOOK_PREINSTALL
  !insertmacro UkonciAplikaciu
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  !insertmacro UkonciAplikaciu
!macroend

; Pri novšej verzii je predvolené nechať starú nainštalovanú a len ju nahradiť. Predvoľba Tauri je najprv odinštalovať,
; a pri tom by si človek mohol omylom zmazať aj poznámky.
!define MUI_CUSTOMFUNCTION_GUIINIT PredvolNahradenie
!macro NSIS_HOOK_PREFINISHPAGE
  Function PredvolNahradenie
    ReadRegStr $0 SHCTX "${UNINSTKEY}" "DisplayVersion"
    ${If} $0 != ""
      nsis_tauri_utils::SemverCompare "${VERSION}" $0
      Pop $0
      ${If} $0 = 1
        StrCpy $ReinstallPageCheck 2
      ${EndIf}
    ${EndIf}
  FunctionEnd

  ; Tichá alebo samočinná aktualizácia sa nepodarila a aplikácia už skončila: spustí sa tá, ktorá v priečinku je, aby sa
  ; pripomienky ozývali ďalej.
  Function .onInstFailed
    ${If} $PassiveMode = 1
    ${OrIf} ${Silent}
      ClearErrors
      ${GetOptions} $CMDLINE "/R" $R0
      ${IfNot} ${Errors}
      ${AndIf} ${FileExists} "$INSTDIR\${MAINBINARYNAME}.exe"
        ${GetOptions} $CMDLINE "/ARGS" $R0
        nsis_tauri_utils::RunAsUser "$INSTDIR\${MAINBINARYNAME}.exe" "$R0"
      ${EndIf}
    ${EndIf}
  FunctionEnd
!macroend
