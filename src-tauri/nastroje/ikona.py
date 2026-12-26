#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""Prenesie ikonu z app/zostavenie/ikona-android.svg (jeden tvar, farba „Pozadie #rrggbb“ v komentári)
do prostriedkov Androidu. Spusti po každej zmene ikony: python3 src-tauri/nastroje/ikona.py"""
import pathlib
import re

KOREN = pathlib.Path(__file__).resolve().parents[2]
ZDROJ = KOREN / "app/zostavenie/ikona-android.svg"
RES = KOREN / "src-tauri/gen/android/app/src/main/res"

svg = ZDROJ.read_text(encoding="utf-8")
(tvar,) = re.findall(r'<path[^>]*\sd="([^"]+)"', svg)
(farba,) = re.findall(r"Pozadie #([0-9a-fA-F]{6})", svg)

cesta = f'''<path
        android:fillColor="#FFFFFFFF"
        android:fillType="evenOdd"
        android:pathData="{tvar}" />'''


def obrazok(meno, velkost, okno, obsah):
    (RES / f"drawable/{meno}.xml").write_text(f'''<?xml version="1.0" encoding="utf-8"?>
<!-- Vyrobil src-tauri/nastroje/ikona.py z app/zostavenie/ikona-android.svg. -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="{velkost}dp"
    android:height="{velkost}dp"
    android:viewportWidth="{okno}"
    android:viewportHeight="{okno}">
    {obsah}
</vector>
''', encoding="utf-8")


obrazok("ikona_popredie", 108, 108, cesta)
# Malá ikona pri upozornení: ten istý tvar bez okraja, ktorý si spúšťač orezáva. Farbu jej dáva systém.
obrazok("ikona_upozornenia", 24, 46, f'''<group android:translateX="-31" android:translateY="-31">
    {cesta}
    </group>''')

farby = RES / "values/colors.xml"
farby.write_text(
    re.sub(r'(<color name="ikona_pozadie">#FF)[0-9A-F]{6}', rf"\g<1>{farba.upper()}", farby.read_text(encoding="utf-8")),
    encoding="utf-8",
)

# Windows: jeden súbor s viacerými veľkosťami zo znaku aplikácie (app/zostavenie/ikony.py). Malé si systém berie k hodinám.
try:
    from PIL import Image
except ImportError:
    raise SystemExit("Ikona pre Windows sa nezmenila, treba knižnicu Pillow.")
znak = Image.open(KOREN / "app/public/ikony/ikona-512.png").convert("RGBA")
velkosti = [16, 20, 24, 32, 40, 48, 64, 128, 256]
obrazky = [znak.resize((v, v), Image.LANCZOS) for v in velkosti]
obrazky[-1].save(KOREN / "src-tauri/ikony/ikona.ico", append_images=obrazky[:-1], sizes=[(v, v) for v in velkosti])
