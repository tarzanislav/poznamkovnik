#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""Zloží src-tauri/licencie-android.txt a licencie-windows.txt: licencie súčastí, ktoré sú len v APK (Rust a knižnice
Androidu) alebo len v aplikácii pre Windows (Rust a inštalátor).

Spúšťa sa ručne po zmene Cargo.lock alebo knižníc v gradle: python3 src-tauri/nastroje/licencie.py
Že sú súbory aktuálne, stráži scripts/test/licencie-android.test.mjs podľa odtlačku na prvom riadku.
"""
import hashlib, json, os, re, subprocess
from collections import OrderedDict

TU = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GRADLE = os.path.join(TU, 'gen/android/app/build.gradle.kts')
CIARA = '\n\n' + '─' * 40 + '\n\n'
# Knižnice, ktoré prinesú tie z build.gradle.kts a tauri; všetky majú licenciu Apache-2.0.
ANDROID = 'AndroidX, Material Components, Kotlin a kotlinx.coroutines (Google, JetBrains a prispievatelia), Jackson (FasterXML)'
# Súčasti, ktoré nie sú balíkmi Rustu: inštalátor (v počítači z neho ostane odinštalovanie) a zavádzač WebView2.
WINDOWS = """NSIS (inštalátor a odinštalovanie), https://nsis.sourceforge.io
Copyright (C) 1999-2025 Contributors

This license applies to everything in the NSIS package, except where otherwise noted.

This software is provided 'as-is', without any express or implied warranty. In no event will the authors be held liable for any damages arising from the use of this software.

Permission is granted to anyone to use this software for any purpose, including commercial applications, and to alter it and redistribute it freely, subject to the following restrictions:

1. The origin of this software must not be misrepresented; you must not claim that you wrote the original software. If you use this software in a product, an acknowledgment in the product documentation would be appreciated but is not required.
2. Altered source versions must be plainly marked as such, and must not be misrepresented as being the original software.
3. This notice may not be removed or altered from any source distribution.

Modul LZMA v inštalátore: Copyright (C) 1999-2006 Igor Pavlov, 2003-2025 Amir Szekely, Common Public License 1.0
(https://opensource.org/license/cpl1-0-txt) s výnimkou: Igor Pavlov and Amir Szekely, the authors of the LZMA compression module for NSIS, expressly permit you to statically or dynamically link your code (or bind by name) to the files from the LZMA compression module for NSIS without subjecting your linked code to the terms of the Common Public license version 1.0. Any modifications or additions to files from the LZMA compression module for NSIS, however, are subject to the terms of the Common Public License version 1.0.""" + CIARA + """Microsoft Edge WebView2 SDK (WebView2Loader)
Copyright (C) Microsoft Corporation. All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

   * Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.
   * Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.
   * The name of Microsoft Corporation, or the names of its contributors may not be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE."""
SYSTEMY = {
    'android': ('aarch64-linux-android', 'Android', [GRADLE], f'{ANDROID}\nLicencia Apache-2.0, znenie je nižšie.'),
    'windows': ('x86_64-pc-windows-msvc', 'Windows', [], WINDOWS),
}


def odtlacok(subory) -> str:
    h = hashlib.sha256()
    for cesta in (os.path.join(TU, 'Cargo.lock'), *subory):
        with open(cesta, 'rb') as f:
            h.update(f.read().replace(b'\r\n', b'\n'))
    return h.hexdigest()


def baliky(ciel):
    d = json.loads(subprocess.run(
        ['cargo', 'metadata', '--format-version', '1', '--locked', '--filter-platform', ciel],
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


def zloz(system):
    ciel, meno_systemu, navyse, sucasti = SYSTEMY[system]
    znenia, bez, apache = OrderedDict(), [], None
    for p in baliky(ciel):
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
    casti = [f'Odtlačok závislostí: {odtlacok(navyse)}\n\nSúčasti, ktoré sú len v aplikácii pre {meno_systemu}', sucasti]
    if bez:
        casti.append('Balíky bez priloženého znenia; platí licencia uvedená v zátvorke:\n' + '\n'.join(bez))
    for t, mena in znenia.values():
        casti.append('\n'.join(mena) + '\n\n' + t)
    subor = os.path.join(TU, f'licencie-{system}.txt')
    with open(subor, 'w', encoding='utf8', newline='\n') as f:
        f.write(CIARA.join(casti) + '\n')
    print(f'{subor}: {os.path.getsize(subor) // 1024} kB, {sum(len(m) for _, m in znenia.values()) + len(bez)} záznamov, {len(znenia)} rôznych znení')


if __name__ == '__main__':
    for system in SYSTEMY:
        zloz(system)
