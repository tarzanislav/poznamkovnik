#!/usr/bin/env bash
# SPDX-License-Identifier: MPL-2.0
# Zostaví APK. Verejné sklady knižníc (Maven Central, Google) občas odmietnu priveľa požiadaviek;
# len vtedy po minúte skúsi raz znova. Chyba v kóde sa neopakuje.
#   zostav.sh <argumenty pre „tauri android build“>
set -uo pipefail

zaznam="$(mktemp)"
trap 'rm -f "$zaznam"' EXIT

tauri android build "$@" 2>&1 | tee "$zaznam"
stav=${PIPESTATUS[0]}
if [ "$stav" != 0 ] && grep -qE 'status code (429|50[0-9])|Read timed out|Connection reset' "$zaznam"; then
  echo '::warning::Sklad knižníc bol preťažený, o minútu to skúsim znova.'
  sleep 60
  tauri android build "$@"
  stav=$?
fi
exit "$stav"
