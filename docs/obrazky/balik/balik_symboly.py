# SPDX-License-Identifier: MPL-2.0
"""Balík pre ChatGPT len so symbolmi a kresbami na lístok (hárky 27 až 38): python3 balik_symboly.py <kam.zip>"""
import io, json, re, sys, unicodedata, zipfile
from pathlib import Path
from PIL import Image, ImageDraw
TU = Path(__file__).parent
KRESBY = TU.parents[2] / 'app/src/obrazky'
H = [h for h in json.load(open(TU.parent / 'harky.json')) if 27 <= h['cislo'] <= 38]
PRVY, POSLEDNY = H[0]['cislo'], H[-1]['cislo']
FAREBNY = next(h['cislo'] for h in H if h['druh'] == 'symbol')
slug = lambda t: re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFD', t.lower()).encode('ascii', 'ignore').decode()).strip('-')
meno = lambda h: f"{h['cislo']}-{slug(h['skupina'])}-{slug(h['nazov'])}"
vzor = lambda h: '6-kresieb.png' if h['druh'] == 'scena' else '12-symbolov.png'

def png(o):
    v = io.BytesIO(); o.save(v, 'PNG', optimize=True); return v.getvalue()

def rozlozenie():
    """Kde je ktorý symbol; béžové štvorce len ukazujú miesto a veľkosť."""
    o = Image.new('RGB', (1536, 1024), '#ffffff'); k = ImageDraw.Draw(o)
    for r in range(3):
        for s in range(4):
            x, y = 192 + 384 * s, 170.67 + 341.33 * r
            k.rounded_rectangle((x - 120, y - 120, x + 120, y + 120), 36, fill='#e9dcc3')
    return o

def styl(mena, stlpcov, strana):
    """Hotové kresby z aplikácie vedľa seba: takto majú vyzerať aj nové."""
    riadkov = -(-len(mena) // stlpcov); o = Image.new('RGB', (stlpcov * strana, riadkov * strana), '#ffffff')
    for i, m in enumerate(mena):
        a = Image.open(KRESBY / f'kresba-{m}.webp').convert('RGBA'); a.thumbnail((strana - 30, strana - 30))
        o.paste(a, (i % stlpcov * strana + (strana - a.width) // 2, i // stlpcov * strana + (strana - a.height) // 2), a)
    return o

ZOZNAM = '\n'.join(f"{h['cislo']}  prompty/{meno(h)}.txt  ->  {meno(h)}.png  ({len(h['policka'])} pictures)" for h in H)
START = f'''START HERE
==========

You are the illustrator of a Slovak family app. You have already painted its recipes and small icons. This package is the next order: {len(H)} image sheets with {sum(len(h['policka']) for h in H)} small paintings. The app uses them as symbols for web links, files and sticky notes. I cut the sheets into single pictures afterwards, so the layout must be exact.

Talk to me in Slovak, briefly.

WHAT IS IN THE PACKAGE
- prompty/        one complete prompt for every sheet
- rozlozenie/     12-symbolov.png and 6-kresieb.png show where the pictures go. The beige blocks only mark the place and size and must not appear in the result.
- ukazky/         styl-ikony.png and styl-kresby.png are finished pictures from the app. The new ones must look as if painted by the same hand. Do not copy these objects, only the style.

HOW TO WORK
1. Read this file and all files in "prompty".
2. Use your IMAGE GENERATION tool for every sheet. Never draw with Python, SVG, HTML or any other code, and never make placeholders.
3. For each sheet use the full text of its prompt file as the image prompt, without shortening it, and give the image tool the layout template and the style picture as references. One sheet = one generated image.
4. Sheets {PRVY} to {FAREBNY - 1} are ONLY WHITE AND GREY, because the app colours them itself. Any colour in them is a mistake.
5. First make sheet {PRVY} and sheet {FAREBNY} and show them to me. Wait for my answer. They are then the style reference for the rest.
6. Then continue with the others in order, without asking anything in between. If you can make only one image in a reply, make it, write just "Hotovo {PRVY + 1}" with the right number, and go on when I write "ďalej". If you reach a usage limit, tell me which number is next.

CHECK EVERY SHEET BEFORE YOU SHOW IT
- the right number of pictures in the right grid, all of the same size, wide empty space between them, nothing touching;
- each picture shows what its line describes, in the right position;
- no text, numbers, logos, people or hands;
- a really transparent background, not white and not a painted checkerboard;
- each picture is recognisable when it is as small as a fingernail.
If something is wrong, make the sheet again at once instead of explaining it.

FILES
Name the images exactly as in the list below. When all are finished, put the original full-size PNG files into one ZIP called symboly-hotove.zip and give me the download. If you cannot do that, tell me and I will download them one by one.

IF I ASK YOU TO REPAIR ONE PICTURE
Generate that single picture alone as a square 1024 x 1024 in the same style on a transparent background and name it after the sheet and position, for example "{PRVY}-05.png".

LIST OF SHEETS
{ZOZNAM}
'''
if __name__ == '__main__':
    with zipfile.ZipFile(sys.argv[1], 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('START.txt', START)
        for h in H:
            mena = '\n'.join(f"{i}. {p['nazov']}" for i, p in enumerate(h['policka'], 1))
            z.writestr(f'prompty/{meno(h)}.txt', f"SHEET {h['cislo']}\nFile name of the image: {meno(h)}.png\nLayout template: rozlozenie/{vzor(h)}\nStyle reference: ukazky/{'styl-kresby.png' if h['druh'] == 'scena' else 'styl-ikony.png'}\n\n{h['prompt']}\n\n(Slovak names of the pictures, for information only, never write them into the image:\n{mena})\n")
        z.writestr('rozlozenie/12-symbolov.png', png(rozlozenie()))
        z.write(TU / 'rozlozenie/6-kresieb.png', 'rozlozenie/6-kresieb.png')
        z.writestr('ukazky/styl-ikony.png', png(styl(['rozpocet-doprava', 'rozpocet-deti', 'rozpocet-skola', 'rozpocet-sporenie', 'nakup-ovocie', 'nakup-zvierata', 'den-narodeniny', 'den-meniny', 'rozpocet-byvanie', 'termin-licencia', 'termin-poistka', 'den-vianoce'], 4, 256)))
        z.writestr('ukazky/styl-kresby.png', png(styl(['prazdne-poznamky', 'prazdne-napady', 'prazdne-rodina', 'prazdne-nic-sa-nenaslo', 'prazdne-vybavene', 'prazdne-dni'], 3, 440)))
    print(len(H), 'hárkov,', sum(len(h['policka']) for h in H), 'obrázkov')
