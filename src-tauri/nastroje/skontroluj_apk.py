#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""Skontroluje hotovú APK proti docs/nemenne-hodnoty.md: Id, povolenia, zálohu, podpis.

    skontroluj_apk.py <priečinok build-tools> <súbor.apk> <očakávané Id> [<verzia> <odtlačok certifikátu>]

Verziu a odtlačok má len ostré vydanie; skúšobnú APK podpisuje kľúč, ktorý s behom zanikne.
"""
import re
import subprocess
import sys

nastroje, apk, ocakavane_id, *ostre = sys.argv[1:]
POVOLENIA = {
    "android.permission.INTERNET",
    "android.permission.ACCESS_NETWORK_STATE",
    "android.permission.CAMERA",
    "android.permission.REQUEST_INSTALL_PACKAGES",
    # Vnútorné povolenie knižnice AndroidX, chráni prijímač aktualizácie; systém ho nikomu neukazuje.
    f"{ocakavane_id}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION",
}
chyby = []


def spusti(program, *argumenty):
    return subprocess.run([f"{nastroje}/{program}", *argumenty], check=True, capture_output=True, text=True).stdout


def over(podmienka, text):
    print(("v poriadku  " if podmienka else "CHYBA       ") + text)
    if not podmienka:
        chyby.append(text)


opis = spusti("aapt2", "dump", "badging", apk)
balik = re.search(r"^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'", opis, re.M)
over(balik and balik[1] == ocakavane_id, f"Id aplikácie {balik and balik[1]}, verzia {balik and balik[3]} ({balik and balik[2]})")
over("application-debuggable" not in opis, "nie je ladiaca")
over(re.search(r"(?:minSdkVersion|sdkVersion):'26'", opis), "najnižší Android 8 (26)")
over("targetSdkVersion:'37'" in opis, "targetSdk 37")
abi = re.search(r"^native-code: (.*)$", opis, re.M)
print("            procesory:", abi and abi[1])

povolenia = set(re.findall(r"^uses-permission(?:-sdk-\d+)?: name='([^']+)'", opis, re.M))
over(povolenia <= POVOLENIA, f"povolenia: {', '.join(sorted(p.rsplit('.', 1)[-1] for p in povolenia))}")

manifest = spusti("aapt2", "dump", "xmltree", "--file", "AndroidManifest.xml", apk)
over(re.search(r":allowBackup\(0x[0-9a-f]+\)=false", manifest), "allowBackup=false")
over(re.search(r":usesCleartextTraffic\(0x[0-9a-f]+\)=false", manifest), "nešifrované spojenia zakázané")
over(":dataExtractionRules(" in manifest and ":fullBackupContent(" in manifest, "pravidlá zálohy a prenosu sú pripojené")

podpis = spusti("apksigner", "verify", "--verbose", "--print-certs", apk)
over(re.search(r"v2 scheme \(APK Signature Scheme v2\): true", podpis), "podpis v2")
print(*re.findall(r"^.*certificate (?:DN|SHA-256).*$", podpis, re.M), sep="\n")
if ostre:
    verzia, odtlacok = ostre
    hlavna, vedlajsia, oprava = map(int, verzia.split("."))
    cislo = hlavna * 1_000_000 + vedlajsia * 1_000 + oprava
    over(balik and balik[3] == verzia and int(balik[2]) == cislo, f"verzia je {verzia} ({cislo})")
    # Každý podpisujúci, nielen prvý: druhý certifikát by do telefónov pustil aj cudzí kľúč.
    odtlacky = re.findall(r"^.*\bSigner\b.*certificate SHA-256 digest: ([0-9a-f]{64})$", podpis, re.M)
    over(len(set(odtlacky)) == 1 and odtlacky[0] == odtlacok, "podpísal ju kľúč Poznámkovníka (src-tauri/podpis.json)")

sys.exit(1 if chyby else 0)
