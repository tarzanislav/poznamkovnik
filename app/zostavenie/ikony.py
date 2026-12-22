# SPDX-License-Identifier: MPL-2.0
"""Vyrobí PNG ikony z public/ikona.svg. Spúšťa sa ručne po zmene znaku: python3 app/zostavenie/ikony.py"""
from pathlib import Path
from playwright.sync_api import sync_playwright

VEREJNE = Path(__file__).resolve().parent.parent / 'public'
svg = (VEREJNE / 'ikona.svg').read_text(encoding='utf-8')
# iPhone a Android si rohy zaoblia sami, preto má podklad siahať až po kraj.
plny = svg.replace('rx="116"', 'rx="0"').replace('M116 0h-4C50 0 0 50 0 116v280c0 66 50 116 112 116h4z', 'M0 0h116v512H0z')
# Maskovateľná ikona: dôležité veci musia byť v strednom kruhu s priemerom 80 %.
mensi = plny.replace('<rect x="164"', '<g transform="translate(262 256) scale(.8) translate(-256 -256)"><rect x="164"').replace('</svg>', '</g></svg>')
SUBORY = [('ikona-192.png', svg, 192), ('ikona-512.png', svg, 512), ('maskovatelna-192.png', mensi, 192), ('maskovatelna-512.png', mensi, 512), ('apple-touch-icon.png', plny, 180)]

with sync_playwright() as p:
    prehliadac = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    (VEREJNE / 'ikony').mkdir(exist_ok=True)
    for meno, obsah, velkost in SUBORY:
        stranka = prehliadac.new_page(viewport={'width': velkost, 'height': velkost})
        stranka.set_content(f'<style>body{{margin:0}}svg{{display:block;width:{velkost}px;height:{velkost}px}}</style>{obsah}')
        stranka.screenshot(path=str(VEREJNE / 'ikony' / meno), omit_background=True)
        stranka.close()
    prehliadac.close()
