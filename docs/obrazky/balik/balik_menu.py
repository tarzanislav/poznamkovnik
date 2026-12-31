# SPDX-License-Identifier: MPL-2.0
"""Balíky pre ChatGPT s plastickými ikonami, kresbami a pozadiami: python3 balik_menu.py <1|2> <kam.zip> [snímky aplikácie]

1 = hlavné menu, nástroje, kresby obrazoviek a pozadie (hárky 39 až 44); 2 = časti receptov, členovia rodiny, odpočty,
pochvaly a ročné obdobia (hárky 45 až 56)."""
import json, sys, zipfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from balik_symboly import meno, png, rozlozenie, styl

TU = Path(__file__).parent

BALIK = int(sys.argv[1])
PRVY, POSLEDNY = {1: (39, 44), 2: (45, 56)}[BALIK]
H = [h for h in json.load(open(TU.parent / 'harky.json')) if PRVY <= h['cislo'] <= POSLEDNY]
IKONY = [h['cislo'] for h in H if h['druh'] != 'pozadie']
UVOD = {
    1: f"You have already painted its recipes, small icons and symbols. This package is the next order: {len(H)} images. The app looks flat now. Your pictures should bring it to life: fresh colours, volume and space, but calm and tasteful. The most important one is sheet 39, the main menu.",
    2: f"You have already painted its recipes, small icons and the main menu. This package is the next order: {len(H)} images. Sheets 45 to 48 are coloured icons: parts of the cookbook, animal portraits that family members choose for themselves, countdowns for the family notice board and little rewards. Images 49 to 56 are one quiet landscape in four seasons, by day and by night; the app changes them during the year.",
}[BALIK]
POSTUP = {
    1: "First make sheet 39 (the main menu) and show it to me. Wait for my answer. It is then the style reference for sheets 40 to 42.",
    2: "First make sheet 45 and image 49 and show them to me. Wait for my answer. If you painted the main menu (sheet 39) in this conversation, all icons must look like the same collection. Sheet 45 is the style reference for sheets 46 to 48. Image 49 is the reference for images 50 to 56: exactly the same hills and the same composition, only the season and the time of day change.",
}[BALIK]
VZOR = {'menu': ('12-symbolov.png', 'styl-ikony.png'), 'scena': ('6-kresieb.png', 'styl-kresby.png')}
ZOZNAM = '\n'.join(f"{h['cislo']}  prompty/{meno(h)}.txt  ->  {meno(h)}.png  ({len(h['policka'])} picture{'s' if len(h['policka']) > 1 else ''})" for h in H)
START = f'''START HERE
==========

You are the illustrator of a Slovak family app. {UVOD} I cut the sheets into single pictures afterwards, so the layout must be exact.

Talk to me in Slovak, briefly.

WHAT IS IN THE PACKAGE
- prompty/        one complete prompt for every image
- rozlozenie/     {'12-symbolov.png and 6-kresieb.png show' if BALIK == 1 else '12-symbolov.png shows'} where the pictures go. The beige blocks only mark the place and size and must not appear in the result.
- ukazky/         styl-ikony.png and styl-kresby.png are finished pictures from the app. The new ones must look as if painted by the same hand, only rounder and more three-dimensional. Do not copy these objects, only the style. Files beginning with "app" show the app itself, so that you know where the pictures will be.

HOW TO WORK
1. Read this file and all files in "prompty".
2. Use your IMAGE GENERATION tool for every image. Never draw with Python, SVG, HTML or any other code, and never make placeholders.
3. For each image use the full text of its prompt file as the image prompt, without shortening it, and give the image tool the layout template and the style picture named in the file as references. One prompt file = one generated image.
4. {POSTUP}
5. Then continue with the others in order, without asking anything in between. If you can make only one image in a reply, make it, write just "Hotovo {PRVY + 1}" with the right number, and go on when I write "ďalej". If you reach a usage limit, tell me which number is next.

CHECK EVERY IMAGE BEFORE YOU SHOW IT
- the right number of pictures in the right grid, all of the same visual size, wide empty space between them, nothing touching;
- each picture shows what its line describes, in the right position and in the colour given there;
- every object looks solid and round, with light from the upper left;
- no text, numbers, logos, people or hands;
- sheets {IKONY[0]} to {IKONY[-1]} have a really transparent background, not white and not a painted checkerboard; images {IKONY[-1] + 1} to {POSLEDNY} fill the whole area;
- each small picture is recognisable when it is as small as a fingernail.
If something is wrong, make the image again at once instead of explaining it.

FILES
Name the images exactly as in the list below. When all are finished, put the original full-size PNG files into one ZIP called {'menu' if BALIK == 1 else 'obrazky2'}-hotove.zip and give me the download. If you cannot do that, tell me and I will download them one by one.

IF I ASK YOU TO REPAIR ONE PICTURE
Generate that single picture alone as a square 1024 x 1024 in the same style on a transparent background and name it after the sheet and position, for example "{PRVY}-05.png".

LIST OF IMAGES
{ZOZNAM}
'''
with zipfile.ZipFile(sys.argv[2], 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('START.txt', START)
    for h in H:
        mena = '\n'.join(f"{i}. {p['nazov']}" for i, p in enumerate(h['policka'], 1))
        r, s = VZOR.get(h['druh'], (None, 'styl-kresby.png'))
        vzor = f'Layout template: rozlozenie/{r}\n' if r else 'Layout template: none, one single picture\n'
        z.writestr(f'prompty/{meno(h)}.txt', f"IMAGE {h['cislo']}\nFile name of the image: {meno(h)}.png\n{vzor}Style reference: ukazky/{s}\n\n{h['prompt']}\n\n(Slovak names of the pictures, for information only, never write them into the image:\n{mena})\n")
    z.writestr('rozlozenie/12-symbolov.png', png(rozlozenie()))
    if any(h['druh'] == 'scena' for h in H):
        z.write(TU / 'rozlozenie/6-kresieb.png', 'rozlozenie/6-kresieb.png')
    z.writestr('ukazky/styl-ikony.png', png(styl(['rozpocet-doprava', 'rozpocet-deti', 'rozpocet-skola', 'rozpocet-sporenie', 'nakup-ovocie', 'nakup-zvierata', 'den-narodeniny', 'den-meniny', 'rozpocet-byvanie', 'termin-licencia', 'termin-poistka', 'den-vianoce'], 4, 256)))
    z.writestr('ukazky/styl-kresby.png', png(styl(['prazdne-poznamky', 'prazdne-napady', 'prazdne-rodina', 'prazdne-nic-sa-nenaslo', 'prazdne-vybavene', 'prazdne-dni'], 3, 440)))
    for i, snimka in enumerate(sys.argv[3:], 1):
        z.write(snimka, f'ukazky/app-{i}-{Path(snimka).name}')
print(len(H), 'obrázkov na objednanie,', sum(len(h['policka']) for h in H), 'kresieb')
