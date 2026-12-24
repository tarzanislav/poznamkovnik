# SPDX-License-Identifier: MPL-2.0
# Zo strán vyrobí „fotky“: sadzba v Chrome, potom natočenie, perspektíva, prehnutie papiera, tieň, rozostrenie, šum a JPEG.
import html, json, math, sys
import cv2, numpy as np
from playwright.sync_api import sync_playwright
import importlib
DRUHA = len(sys.argv) > 1
KTORA = sys.argv[1] if DRUHA else ''
S = importlib.import_module({'': 'strany', 'n': 'strany2', 't': 'strany3', 'z': 'strany4'}[KTORA]).S
P = KTORA
W, H = 2480, 3496            # A5 pri 425 bodoch na palec
F = (3024, 4032)             # fotka telefónu, 12 Mpx
rng = np.random.default_rng({'': 7, 'n': 20261224, 't': 31337, 'z': 424242}[sys.argv[1] if len(sys.argv) > 1 else ''])

def stranka(a, k):
    _, jazyk, nazov, porcie, sur, kroky, pismo, pt, sadzba, *zv = a
    sk = jazyk == 'sk'
    e = html.escape
    sl = {'sk': ('Suroviny', 'Postup'), 'cs': ('Ingredience', 'Postup')}[jazyk]
    stara = 'STARA' in zv
    import re
    def surovina(x):
        y = e(x)
        if 'TUCNE' in zv: y = re.sub(r'^([\d½¼¾,.–/ ]+ ?(?:g|kg|ml|l|lyži\S+|lží\S+|lži\S+)?) ', r'<b>\1</b> ', y)
        return ('• ' if 'ODRAZKY' in zv else '') + y
    ul = f"<h2>{sl[0]}:</h2><div class=s>" + ''.join(f'<p>{surovina(x)}</p>' for x in sur) + '</div>'
    ol = f"<h2>{sl[1]}:</h2><div class=k>" + ''.join(f'<p>{e(x)}</p>' for x in kroky) + '</div>'
    telo = f'<div class=dva>{"<div class=l>"+ul+"</div>"}<div class=r>{ol}</div></div>' if sadzba == 'dva' else ul + ol
    papier = '#efe3c8' if stara else '#fbfaf6'
    farba = '#3a2c20' if stara else '#1c1c1c'
    return f'''<!doctype html><meta charset=utf-8><style>@page{{size:A5}}body{{margin:0;width:148mm;height:209mm;background:{papier};color:{farba};font-family:"{pismo}";font-size:{pt}pt;line-height:1.38;box-sizing:border-box;padding:13mm 13mm}}
    h1{{font-size:1.75em;margin:0 0 2mm;line-height:1.15}}h2{{font-size:1.1em;margin:4mm 0 1.5mm}}p{{margin:0 0 .6mm}}.k p{{margin-bottom:1.8mm;text-align:{"justify" if stara else "left"}}}.porcie{{font-style:italic}}
    .dva{{display:grid;grid-template-columns:47mm 1fr;gap:7mm}}.cislo{{position:absolute;top:200mm;left:70mm;font-size:.8em}}</style>
    <h1>{e(nazov)}</h1>{f"<p class=porcie>{e(porcie)}</p>" if porcie else ""}{telo}<div class=cislo>{rng.integers(12,300)}</div>'''

def drevo():
    h, w = F[1], F[0]
    pruhy = cv2.GaussianBlur(rng.normal(0, 1, (h, 40)).astype(np.float32), (0, 0), 12)
    pruhy = cv2.resize(pruhy, (w, h), interpolation=cv2.INTER_CUBIC) * 55
    return np.clip(np.dstack([60 + pruhy, 95 + pruhy, 140 + pruhy]), 10, 230).astype(np.float32)

def odfot(obr, uhol, persp, prehnutie, tien, sigma, sum_, kvalita, svetlo=1.0, zaber=0.86):
    h, w = obr.shape[:2]
    obr = obr.astype(np.float32)
    # Papier: jemné vlákno a tmavnutie k väzbe.
    obr *= (1 + cv2.GaussianBlur(rng.normal(0, 1, (h, w)).astype(np.float32), (0, 0), 2)[..., None] * 0.05)
    x = np.linspace(0, 1, w, dtype=np.float32)
    if prehnutie:
        xx, yy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
        posun = prehnutie * np.exp(-xx / (w * 0.22))
        obr = cv2.remap(obr, xx, yy - posun * (yy / h - .3), cv2.INTER_CUBIC, borderValue=(200, 200, 200))
        obr *= (1 - 0.35 * np.exp(-x / 0.06))[None, :, None]
    fw, fh = F
    m = zaber * fw / w
    a = math.radians(uhol)
    stred = np.array([fw / 2 + rng.uniform(-40, 40), fh / 2 + rng.uniform(-40, 40)])
    rohy = np.array([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]) * m
    R = np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]])
    ciel = rohy @ R.T + stred
    ciel += rng.uniform(-persp, persp, (4, 2)) * fw
    M = cv2.getPerspectiveTransform(np.float32([[0, 0], [w, 0], [w, h], [0, h]]), np.float32(ciel))
    # INTER_AREA nejde pri warpe, preto najprv mierne rozmazanie proti zubkom.
    obr = cv2.GaussianBlur(obr, (0, 0), 0.6)
    foto = cv2.warpPerspective(obr, M, F, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    maska = cv2.warpPerspective(np.ones((h, w), np.float32), M, F)
    maska = maska[..., None]
    foto = foto * maska + drevo() * (1 - maska)
    # Svetlo zľava a tieň ruky alebo telefónu s mäkkým okrajom.
    X, Y = np.meshgrid(np.linspace(0, 1, fw, dtype=np.float32), np.linspace(0, 1, fh, dtype=np.float32))
    smer = rng.uniform(0, 2 * math.pi)
    foto *= (1 - 0.22 * ((X - .5) * math.cos(smer) + (Y - .5) * math.sin(smer) + .5))[..., None]
    if tien:
        t = np.zeros((fh, fw), np.float32)
        body = np.array([[0.45, 1.05], [0.62, 0.5], [0.95, 0.38], [1.1, 0.55], [1.1, 1.05]]) * [fw, fh]
        cv2.fillPoly(t, [body.astype(np.int32)], 1.0)
        t = cv2.GaussianBlur(t, (0, 0), 70)
        foto *= (1 - tien * t)[..., None]
    foto *= np.array([0.93, 0.98, 1.0]) * svetlo   # teplejšie svetlo (BGR)
    foto = cv2.GaussianBlur(foto, (0, 0), sigma)
    foto += rng.normal(0, sum_, foto.shape)
    # Telefón obraz mierne doostrí.
    foto = foto + 0.5 * (foto - cv2.GaussianBlur(foto, (0, 0), 1.5))
    return np.clip(foto, 0, 255).astype(np.uint8), kvalita

# (uhol, perspektíva, prehnutie, tieň, rozostrenie, šum, JPEG)
BEZNE = [(0.6,.004,0,0,1.0,3,88),(-2.2,.008,0,.35,1.1,4,85),(3.4,.006,0,.25,1.0,3,88),(-4.8,.01,0,0,1.2,4,82),(1.8,.012,0,.45,1.1,4,85),(-1.4,.006,60,0,1.1,4,85),(4.9,.008,0,.3,1.0,3,88),(2.6,.01,40,.35,1.1,4,85),
         (-3.1,.006,0,.3,1.1,4,85),(0.9,.012,50,.4,1.0,3,88),(4.2,.008,0,0,1.2,4,82),(-0.7,.01,0,.45,1.1,4,85),(-4.4,.006,0,.25,1.0,3,88),(2.1,.012,40,.3,1.1,4,85)]
if DRUHA:
    BEZNE = [(float(rng.uniform(-5, 5)), float(rng.uniform(.004, .012)), int(rng.choice([0, 0, 40, 60])), float(rng.choice([0, .25, .35, .45])), float(rng.uniform(1, 1.3)), float(rng.uniform(3, 5)), int(rng.integers(80, 91))) for _ in S]
HORSIE = {} if DRUHA else {'sk01':(6.5,.02,120,.55,2.6,9,70),'sk05':(-3,.015,0,.6,3.4,10,70),'cs03':(8,.02,80,.5,2.4,12,60),'cs06':(2,.01,0,.65,3.0,14,60)}

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    s = b.new_page(viewport={'width': 560, 'height': 790}, device_scale_factor=W / (148 / 25.4 * 96))
    odpoved = {}
    for i, (a, k) in enumerate(S):
        s.set_content(stranka(a, k)); s.wait_for_timeout(150)
        presah = s.evaluate('document.documentElement.scrollHeight')
        pouzite = s.evaluate('async (p) => { await document.fonts.ready; return document.fonts.check(`12px "${p}"`) }', a[6])
        if presah > 792 or not pouzite: print('POZOR', a[0], presah, a[6], pouzite)
        s.screenshot(path=f'strany/{P}{a[0]}.png', clip={'x': 0, 'y': 0, 'width': 148 / 25.4 * 96, 'height': 209 / 25.4 * 96})
        obr = cv2.imread(f'strany/{P}{a[0]}.png')
        for meno, parametre in [(a[0], BEZNE[i])] + ([(a[0] + 'x', HORSIE[a[0]])] if a[0] in HORSIE else []):
            f, q = odfot(obr, *parametre)
            cv2.imwrite(f'fotky/{P}{meno}.jpg', f, [cv2.IMWRITE_JPEG_QUALITY, q])
        odpoved[a[0]] = {'jazyk': a[1], 'nazov': a[2], 'porcie': a[3], 'suroviny': a[4], 'kroky': a[5], 'pismo': a[6], 'pt': a[7], 'sadzba': a[8], 'podmienky': BEZNE[i]}
    json.dump(odpoved, open(f'odpoved{P}.json', 'w'), ensure_ascii=False, indent=1)
