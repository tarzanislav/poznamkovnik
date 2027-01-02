#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""Skontroluje APK cvičnej predajne (docs/rozhodnutia/0034): Id, nijaké povolenie, jediné okno, záloha vypnutá, podpis.

    skontroluj_apk.py <priečinok build-tools> <súbor.apk> <očakávané Id>
"""
import re
import subprocess
import sys
import zipfile

nastroje, apk, ocakavane = sys.argv[1:]
chyby = []


def spusti(program, *argumenty):
    return subprocess.run([f"{nastroje}/{program}", *argumenty], check=True, capture_output=True, text=True).stdout


def over(podmienka, text):
    print(("v poriadku  " if podmienka else "CHYBA       ") + text)
    if not podmienka:
        chyby.append(text)


popis = spusti("aapt2", "dump", "badging", apk)
manifest = spusti("aapt2", "dump", "xmltree", "--file", "AndroidManifest.xml", apk)
over(re.search(r"package: name='([^']+)'", popis)[1] == ocakavane, f"Id je {ocakavane}")
# Vnútorné povolenie knižnice AndroidX pre vlastný prijímač; systém ho nikomu neukazuje a k ničomu nepustí.
povolenia = set(re.findall(r"uses-permission: name='([^']+)'", popis)) - {f"{ocakavane}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION"}
over(not povolenia, f"nemá nijaké povolenie, ani na internet {sorted(povolenia) or ''}")
okna = re.findall(r"E: activity.*?:name\(0x[0-9a-f]+\)=\"([^\"]+)\"", manifest, re.S)
over(okna == ["app.poznamkovnik.predajna.MainActivity"], f"jediné okno {okna}")
over(re.search(r":allowBackup\(0x[0-9a-f]+\)=false", manifest) is not None, "do zálohy v cloude nejde nič")
with zipfile.ZipFile(apk) as z:
    mena = z.namelist()
over("assets/predajna.html" in mena, "stránka je v balíku")
over(not [m for m in mena if m.startswith("lib/")], "nijaký strojový kód, jedna APK pre všetky zariadenia")
podpis = spusti("apksigner", "verify", "--verbose", apk)
over("Verified using v2 scheme (APK Signature Scheme v2): true" in podpis, "podpis platí")
print(f"            {sum(1 for m in mena if m.startswith('assets/'))} súborov stránky")
sys.exit(1 if chyby else 0)
