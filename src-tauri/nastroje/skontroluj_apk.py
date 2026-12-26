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
    # Pripomienky pri zavretej aplikácii (0009 B3).
    "android.permission.POST_NOTIFICATIONS",
    "android.permission.USE_EXACT_ALARM",
    "android.permission.SCHEDULE_EXACT_ALARM",
    "android.permission.RECEIVE_BOOT_COMPLETED",
    # Vnútorné povolenie knižnice AndroidX, chráni prijímač aktualizácie; systém ho nikomu neukazuje.
    f"{ocakavane_id}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION",
}
OKNO = "app.poznamkovnik.MainActivity"
# Druhý je z knižnice AndroidX (rýchlejší štart); zavolať ho smie len nástroj pre vývojárov s povolením DUMP.
ZVONKU = {OKNO, "androidx.profileinstaller.ProfileInstallReceiver"}
# Na čo smie systém aplikáciu zobudiť, keď je zavretá.
PRIJIMACE = {
    "app.poznamkovnik.BudikyPrijimac": {
        "android.intent.action.BOOT_COMPLETED",
        "android.intent.action.MY_PACKAGE_REPLACED",
        "android.intent.action.TIME_SET",
        "android.intent.action.TIMEZONE_CHANGED",
        "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED",
        "android.app.action.APP_BLOCK_STATE_CHANGED",
        "android.app.action.NOTIFICATION_CHANNEL_BLOCK_STATE_CHANGED",
    },
    "androidx.profileinstaller.ProfileInstallReceiver": {
        "androidx.profileinstaller.action.INSTALL_PROFILE",
        "androidx.profileinstaller.action.SKIP_FILE",
        "androidx.profileinstaller.action.SAVE_PROFILE",
        "androidx.profileinstaller.action.BENCHMARK_OPERATION",
    },
}
chyby = []


def spusti(program, *argumenty):
    return subprocess.run([f"{nastroje}/{program}", *argumenty], check=True, capture_output=True, text=True).stdout


def over(podmienka, text):
    print(("v poriadku  " if podmienka else "CHYBA       ") + text)
    if not podmienka:
        chyby.append(text)


def casti(manifest):
    """Súčasti aplikácie z výpisu aapt2: (druh, meno, je prístupná zvonku, na čo ju systém budí)."""
    meno = re.compile(r':name\(0x[0-9a-f]+\)="([^"]+)"')
    for cast in re.split(r"\n\s*E: (?=(?:activity|receiver|service|provider)\b)", manifest)[1:]:
        hlava, *deti = re.split(r"\n\s*E: ", cast)
        yield hlava.split()[0], meno.search(hlava)[1], bool(re.search(r":exported\(0x[0-9a-f]+\)=true", hlava)), {meno.search(d)[1] for d in deti if d.startswith("action")}


opis = spusti("aapt2", "dump", "badging", apk)
balik = re.search(r"^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'", opis, re.M)
over(balik and balik[1] == ocakavane_id, f"Id aplikácie {balik and balik[1]}, verzia {balik and balik[3]} ({balik and balik[2]})")
over("application-debuggable" not in opis, "nie je ladiaca")
over(re.search(r"(?:minSdkVersion|sdkVersion):'26'", opis), "najnižší Android 8 (26)")
over("targetSdkVersion:'37'" in opis, "targetSdk 37")
abi = re.search(r"^native-code: (.*)$", opis, re.M)
print("            procesory:", abi and abi[1])

povolenia = set(re.findall(r"^uses-permission(?:-sdk-\d+)?: name='([^']+)'", opis, re.M))
nove = f", navyše {', '.join(sorted(povolenia - POVOLENIA))}" if povolenia - POVOLENIA else ""
over(povolenia == POVOLENIA, f"povolenia{nove}: {', '.join(sorted(p.rsplit('.', 1)[-1] for p in povolenia))}")

manifest = spusti("aapt2", "dump", "xmltree", "--file", "AndroidManifest.xml", apk)
over(re.search(r":allowBackup\(0x[0-9a-f]+\)=false", manifest), "allowBackup=false")
over(re.search(r":usesCleartextTraffic\(0x[0-9a-f]+\)=false", manifest), "nešifrované spojenia zakázané")
sucasti = list(casti(manifest))
print("            súčasti:", *(f"{druh} {meno}" for druh, meno, *_ in sucasti), sep="\n              ")
over({meno: akcie for _, meno, _, akcie in sucasti if akcie and meno != OKNO} == PRIJIMACE, "systém budí len BudikyPrijimac a len na to, čo má")
over({meno for _, meno, vonku, _ in sucasti if vonku} == ZVONKU, f"iná aplikácia sa dostane len k {', '.join(m for _, m, vonku, _ in sucasti if vonku)}")
over(not [1 for druh, *_ in sucasti if druh == "service"], "žiadna služba na pozadí")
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
