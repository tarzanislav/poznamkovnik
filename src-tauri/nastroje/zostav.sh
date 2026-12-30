#!/usr/bin/env bash
# SPDX-License-Identifier: MPL-2.0
# Zostaví APK. Verejné sklady knižníc (Maven Central, Google) občas odmietnu priveľa požiadaviek;
# len vtedy to skúsi znova, hneď zo záložnej kópie a potom ešte raz po 5 minútach. Chyba v kóde sa neopakuje.
#   zostav.sh <argumenty pre „tauri android build“>
set -uo pipefail

zaznam="$(mktemp)"
zrkadlo="${GRADLE_USER_HOME:-$HOME/.gradle}/init.d/poznamkovnik-zrkadlo.init.gradle"
trap 'rm -f "$zaznam" "$zrkadlo"' EXIT

# Licencie súčastí, ktoré sú len v APK; web ich nemá a nesťahuje.
cp "$(dirname "$0")/../licencie-android.txt" "$(dirname "$0")/../../app/dist/licencie-android.txt" || exit 1

# Stránka pre krátke zobudenie na pozadí (0020). Skúška s miestnym serverom si ju pripraví vopred.
[ -f "$(dirname "$0")/../gen/android/app/src/main/assets/pozadie/pozadie.html" ] || node "$(dirname "$0")/web-pozadie.mjs" || exit 1

for cakanie in 10 300 0; do
  tauri android build "$@" 2>&1 | tee "$zaznam"
  stav=${PIPESTATUS[0]}
  [ "$stav" = 0 ] && exit 0
  grep -qE 'status code (429|50[0-9])|Read timed out|Connection reset' "$zaznam" || exit "$stav"
  [ "$cakanie" = 0 ] && exit "$stav"
  echo "::warning::Sklad knižníc bol preťažený, o $cakanie s to skúsim znova zo záložnej kópie."
  mkdir -p "$(dirname "$zrkadlo")" && cp "$(dirname "$0")/zrkadlo.init.gradle" "$zrkadlo" || exit 1
  sleep "$cakanie"
done
