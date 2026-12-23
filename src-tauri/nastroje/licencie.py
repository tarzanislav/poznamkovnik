#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""Zloží src-tauri/licencie-android.txt: licencie súčastí, ktoré sú len v APK (Rust a knižnice Androidu).

Spúšťa sa ručne po zmene Cargo.lock alebo knižníc v gradle: python3 src-tauri/nastroje/licencie.py
Že je súbor aktuálny, stráži scripts/test/licencie-android.test.mjs podľa odtlačku na prvom riadku.
"""
import hashlib, json, os, re, subprocess
from collections import OrderedDict

TU = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CIEL = os.path.join(TU, 'licencie-android.txt')
GRADLE = os.path.join(TU, 'gen/android/app/build.gradle.kts')
CIARA = '\n\n' + '─' * 40 + '\n\n'
# Knižnice, ktoré prinesú tie z build.gradle.kts a tauri; všetky majú licenciu Apache-2.0.
ANDROID = 'AndroidX, Material Components, Kotlin a kotlinx.coroutines (Google, JetBrains a prispievatelia), Jackson (FasterXML)'


def odtlacok() -> str:
    h = hashlib.sha256()
    for cesta in (os.path.join(TU, 'Cargo.lock'), GRADLE):
        with open(cesta, 'rb') as f:
            h.update(f.read().replace(b'\r\n', b'\n'))
    return h.hexdigest()


def baliky():
    d = json.loads(subprocess.run(
        ['cargo', 'metadata', '--format-version', '1', '--locked', '--filter-platform', 'aarch64-linux-android'],
        cwd=TU, check=True, stdout=subprocess.PIPE).stdout)
    popis = {p['id']: p for p in d['packages']}
    uzly = {n['id']: n for n in d['resolve']['nodes']}
    koren, videne, cakaju = d['resolve']['root'], set(), [d['resolve']['root']]
    while cakaju:
        i = cakaju.pop()
        if i in videne:
            continue
        videne.add(i)
        cakaju += [e['pkg'] for e in uzly[i]['deps'] if any(k['kind'] is None for k in e['dep_kinds'])]
    videne.discard(koren)
    return sorted((popis[i] for i in videne), key=lambda p: (p['name'], p['version']))


def subory(p):
    """Znenia, ktoré treba priložiť. Pri voľbe z viacerých licencií stačí jedna; berieme MIT, ak je."""
    kde = os.path.dirname(p['manifest_path'])
    vsetky = sorted(f for f in os.listdir(kde) if re.match(r'(?i)(licen[cs]e|copying|notice|unlicense)', f) and os.path.isfile(os.path.join(kde, f)))
    volba = re.search(r'\bOR\b|/', p['license'] or '')
    if volba and ' AND ' not in p['license']:
        mit = [f for f in vsetky if 'mit' in f.lower()]
        vsetky = mit or vsetky[:1]
    return [open(os.path.join(kde, f), encoding='utf8', errors='replace').read().strip() for f in vsetky]


def main():
    znenia, bez, apache = OrderedDict(), [], None
    for p in baliky():
        meno = f"{p['name']} {p['version']} ({p['license'] or 'pozri text'})"
        if 'MPL' in (p['license'] or ''):
            meno += f", zdrojový kód: {p.get('repository') or 'https://crates.io/crates/' + p['name']}"
        texty = subory(p)
        if not texty:
            bez.append(meno + (f", {p['repository']}" if p.get('repository') and 'zdrojový kód' not in meno else ''))
        for t in texty:
            kluc = re.sub(r'\s+', ' ', t)
            znenia.setdefault(kluc, (t, []))[1].append(meno)
            if apache is None and 'Apache License' in t and 'TERMS AND CONDITIONS' in t and len(t) > 9000:
                apache = kluc
    if apache is None:
        raise SystemExit('Znenie Apache-2.0 sa medzi balíkmi nenašlo.')
    casti = [f'Odtlačok závislostí: {odtlacok()}\n\nSúčasti, ktoré sú len v aplikácii pre Android']
    casti.append(f'{ANDROID}\nLicencia Apache-2.0, znenie je nižšie.')
    if bez:
        casti.append('Balíky bez priloženého znenia; platí licencia uvedená v zátvorke:\n' + '\n'.join(bez))
    for t, mena in znenia.values():
        casti.append('\n'.join(mena) + '\n\n' + t)
    with open(CIEL, 'w', encoding='utf8', newline='\n') as f:
        f.write(CIARA.join(casti) + '\n')
    print(f'{CIEL}: {os.path.getsize(CIEL) // 1024} kB, {sum(len(m) for _, m in znenia.values()) + len(bez)} záznamov, {len(znenia)} rôznych znení')


if __name__ == '__main__':
    main()
