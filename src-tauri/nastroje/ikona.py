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

(RES / "drawable/ikona_popredie.xml").write_text(f'''<?xml version="1.0" encoding="utf-8"?>
<!-- Vyrobil src-tauri/nastroje/ikona.py z app/zostavenie/ikona-android.svg. -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#FFFFFFFF"
        android:fillType="evenOdd"
        android:pathData="{tvar}" />
</vector>
''', encoding="utf-8")

farby = RES / "values/colors.xml"
farby.write_text(
    re.sub(r'(<color name="ikona_pozadie">#FF)[0-9A-F]{6}', rf"\g<1>{farba.upper()}", farby.read_text(encoding="utf-8")),
    encoding="utf-8",
)
