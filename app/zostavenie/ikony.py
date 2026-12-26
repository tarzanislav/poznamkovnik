# SPDX-License-Identifier: MPL-2.0
"""Vyrobí PNG ikony z public/ikona.svg. Spúšťa sa ručne po zmene znaku: python3 app/zostavenie/ikony.py"""
from pathlib import Path
from playwright.sync_api import sync_playwright

VEREJNE = Path(__file__).resolve().parent.parent / 'public'
STRANKA = Path(__file__).resolve().parent.parent.parent / 'obsah' / 'stranka'

# Farby znaku podľa predvoleného vzhľadu: obálka, chrbát, štítok (tokeny.css: --pero, --pero-silne, --papier).
FARBY = {'salvia': ('#25513f', '#193b2d', '#f3f7f3'), 'grafit': ('#21252b', '#0f1216', '#ffffff'), 'slivka': ('#5a2947', '#431c34', '#faf6f3')}
PREDVOLENY = 'salvia'
obalka, chrbat, stitok = FARBY[PREDVOLENY]

CHRBAT_OBLY = 'M116 0h-4C50 0 0 50 0 116v280c0 66 50 116 112 116h4z'
svg = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><!-- Poznámkovník, vlastný znak projektu, MPL-2.0 -->'
    f'<rect width="512" height="512" rx="116" fill="{obalka}"/><path d="{CHRBAT_OBLY}" fill="{chrbat}"/>'
    f'<rect x="172" y="112" width="268" height="288" rx="36" fill="{stitok}"/>'
    f'<path d="m240 262 46 48 88-108" fill="none" stroke="{obalka}" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/></svg>\n'
)
for kam in (VEREJNE, STRANKA):
    (kam / 'ikona.svg').write_text(svg, encoding='utf-8')
# iPhone a Android si rohy zaoblia sami, preto má podklad siahať až po kraj.
plny = svg.replace('rx="116"', 'rx="0"').replace(CHRBAT_OBLY, 'M0 0h116v512H0z')
# Maskovateľná ikona: dôležité veci musia byť v strednom kruhu s priemerom 80 %.
mensi = plny.replace('<rect x="172"', '<g transform="translate(236 256) scale(.8) translate(-256 -256)"><rect x="172"').replace('</svg>', '</g></svg>')
# Značka v stavovom riadku Androidu: systém z nej berie len priehľadnosť a farbu si dá svoju.
znacka = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><mask id="m"><rect width="512" height="512" fill="#fff"/>'
    '<path d="m226 262 50 52 96-116" fill="none" stroke="#000" stroke-width="48" stroke-linecap="round" stroke-linejoin="round"/></mask>'
    '<path mask="url(#m)" fill="#fff" d="M156 48h232a60 60 0 0 1 60 60v296a60 60 0 0 1-60 60H156zM64 108a60 60 0 0 1 60-60v416a60 60 0 0 1-60-60z"/></svg>'
)
SUBORY = [('ikona-192.png', svg, 192), ('ikona-512.png', svg, 512), ('maskovatelna-192.png', mensi, 192), ('maskovatelna-512.png', mensi, 512), ('apple-touch-icon.png', plny, 180), ('znacka-96.png', znacka, 96)]

with sync_playwright() as p:
    prehliadac = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    (VEREJNE / 'ikony').mkdir(exist_ok=True)
    for meno, obsah, velkost in SUBORY:
        stranka = prehliadac.new_page(viewport={'width': velkost, 'height': velkost})
        stranka.set_content(f'<style>body{{margin:0}}svg{{display:block;width:{velkost}px;height:{velkost}px}}</style>{obsah}')
        stranka.screenshot(path=str(VEREJNE / 'ikony' / meno), omit_background=True)
        stranka.close()
    prehliadac.close()
(STRANKA / 'apple-touch-icon.png').write_bytes((VEREJNE / 'ikony' / 'apple-touch-icon.png').read_bytes())
