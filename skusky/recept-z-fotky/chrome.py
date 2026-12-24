# SPDX-License-Identifier: MPL-2.0
# Meranie celej cesty v Chrome: fotka → okno v aplikácii → text v poli. python3 chrome.py <odpoved.json> <priečinok výsledkov> <predpona> [fotky…]
import json, os, subprocess, sys, time
from pathlib import Path
os.environ['SKUSKY_PORT'] = '5104'
from playwright.sync_api import sync_playwright
WEB = 'http://localhost:5104'
zoznam = sys.argv[4:]
von = Path(sys.argv[2]); von.mkdir(exist_ok=True)
z = subprocess.Popen(['node', str(Path(__file__).resolve().parents[1] / 'sluzby.mjs'), os.environ['ZOSTAVA']], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
try:
    assert z.stdout.readline().strip() == 'pripravené'
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost'])
        c = b.new_context(viewport={'width': 1200, 'height': 850}, locale='sk-SK')
        s = c.new_page(); chyby = []
        s.on('console', lambda m: m.type in ('error', 'warning') and chyby.append(m.text)); s.on('pageerror', lambda e: chyby.append(str(e)))
        s.goto(WEB + '/#/poznamky')
        s.get_by_role('button', name='Začať písať').click()
        s.get_by_role('heading', name='Poznámky', exact=True).wait_for()
        s.evaluate("location.hash = '#/recepty/novy'")
        s.get_by_role('button', name='Recept z fotky').click()
        s.get_by_role('button', name='Vybrať fotku').wait_for()
        s.wait_for_timeout(500); s.screenshot(path=str(von / '_okno.png'))
        for i, f in enumerate(zoznam):
            t = time.monotonic()
            s.locator('dialog input[type=file]').set_input_files(f'fotky/{f}.jpg')
            s.locator('dialog .priebeh').wait_for()
            if i == 1: s.screenshot(path=str(von / '_cita.png'))
            s.locator('dialog .priebeh').wait_for(state='detached', timeout=180000)
            pole = s.locator('dialog textarea')
            text = pole.input_value() if pole.count() else ''
            (von / f'{f}.txt').write_text(text)
            print(f, round(time.monotonic() - t, 1), 's', len(text), flush=True)
            if i == 0: s.wait_for_timeout(300); s.screenshot(path=str(von / '_text.png'))
        print('konzola:', chyby[:5])
finally:
    z.stdin.close()
