#!/usr/bin/env bash
# SPDX-License-Identifier: MPL-2.0
# Zostaví APK. Verejné sklady knižníc (Maven Central, Google) občas odmietnu priveľa požiadaviek;
# len vtedy to skúsi znova, po 2 a potom po 5 minútach. Chyba v kóde sa neopakuje.
#   zostav.sh <argumenty pre „tauri android build“>
set -uo pipefail

zaznam="$(mktemp)"
trap 'rm -f "$zaznam"' EXIT

# Licencie súčastí, ktoré sú len v APK; web ich nemá a nesťahuje.
cp "$(dirname "$0")/../licencie-android.txt" "$(dirname "$0")/../../app/dist/licencie-android.txt" || exit 1

for cakanie in 120 300 0; do
  tauri android build "$@" 2>&1 | tee "$zaznam"
  stav=${PIPESTATUS[0]}
  [ "$stav" = 0 ] && exit 0
  grep -qE 'status code (429|50[0-9])|Read timed out|Connection reset' "$zaznam" || exit "$stav"
  [ "$cakanie" = 0 ] && exit "$stav"
  echo "::warning::Sklad knižníc bol preťažený, o $cakanie s to skúsim znova."
  sleep "$cakanie"
done
