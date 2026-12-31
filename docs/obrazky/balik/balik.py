# SPDX-License-Identifier: MPL-2.0
import json, zipfile, re, unicodedata
from pathlib import Path
H=json.load(open(Path(__file__).parents[1]/'harky.json')); N=len(H)
def slug(t): return re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFD',t.lower()).encode('ascii','ignore').decode()).strip('-')
meno=lambda h: f"{h['cislo']:02d}-{slug(h['skupina'])}-{slug(h['nazov'])}"
vzor=lambda h: f"{h['cislo']:02d}.png" if h['druh']=='jedlo' else ('8-kresieb.png' if h['druh']=='ikona' else '6-kresieb.png')
OBSAH='\n'.join(f"{h['cislo']:02d}  prompty/{meno(h)}.txt  ->  obrazok {meno(h)}.png  ({len(h['policka'])} pictures)" for h in H)
START=f'''START HERE
==========

You are the illustrator of a Slovak family app (notes, shopping list, recipes, budget). This package contains the complete order: {N} image sheets, {sum(len(h['policka']) for h in H)} small paintings in total. Every sheet has its own finished prompt in the folder "prompty". I will cut the sheets into single pictures afterwards, so the layout must be exact.

Talk to me in Slovak, briefly.

WHAT IS IN THE PACKAGE
- prompty/        one complete prompt for every sheet
- rozlozenie/     layout template for every sheet. 01.png to 18.png show the exact position, size and background colour of the six food squares. 6-kresieb.png and 8-kresieb.png show where the drawings go on the transparent sheets; the beige blocks only mark the place and size and must not appear in the result.
- ukazky/         four screenshots of the app, so that you know where the pictures will be used: the recipe list by day and by night, the shopping list, and an empty screen. They are for orientation only. Do not copy the interface or its text into the pictures.

HOW TO WORK
1. Open the package and read this file and all files in "prompty".
2. Use your IMAGE GENERATION tool for every sheet. Never draw the pictures with Python, SVG, HTML, charts or any other code, and never make placeholders.
3. For each sheet use the full text of its prompt file as the image prompt, without shortening or rewriting it, and give the image tool the layout template of that sheet as a reference image. One sheet = one generated image.
4. Make sheet 01 first and show it to me. Wait for my answer. Once I approve it, sheet 01 is the STYLE REFERENCE for the whole set: use it as the visual reference for all the other sheets so that all pictures look as if painted by one hand on one afternoon.
5. Then continue with 02, 03, 04 ... up to {N} in order, without asking me anything in between. If you can make only one image in a reply, make it, write just "Hotovo 02 z {N}" with the right number, and go on with the next one when I write "ďalej".
6. If you reach a usage limit, tell me which number is next. When I come back and write "ďalej", continue from there.

CHECK EVERY SHEET BEFORE YOU SHOW IT
- the right number of pictures in the right grid, all cells equal, nothing crossing a gap;
- each picture shows what its line describes, in the right position;
- no text, numbers, logos, people or hands;
- food sheets: pure white gaps and flat coloured backgrounds; all other sheets: a really transparent background, not white and not a painted checkerboard;
- the same style as sheet 01.
If something is wrong, make the sheet again at once instead of explaining it.

FILES
Name the images exactly as in the list below. When all are finished, put the original full-size PNG files into one ZIP called obrazky-hotove.zip and give me the download. If you cannot do that, tell me and I will download them one by one.

IF I ASK YOU TO REPAIR ONE PICTURE
Do not redo the whole sheet. Generate that single picture alone as a square 1024 x 1024 in the same style (food with its flat background colour, everything else on a transparent background) and name it after the sheet and position, for example "05-3.png".

LIST OF SHEETS
{OBSAH}
'''
ven=Path('obrazky-pre-chatgpt.zip')
with zipfile.ZipFile(ven,'w',zipfile.ZIP_DEFLATED) as z:
    z.writestr('START.txt',START)
    for h in H:
        mena='\n'.join(f"{i+1}. {p['nazov']}" for i,p in enumerate(h['policka']))
        z.writestr(f"prompty/{meno(h)}.txt", f"SHEET {h['cislo']:02d} OF {N}\nFile name of the image: {meno(h)}.png\nLayout template: rozlozenie/{vzor(h)}\n\n{h['prompt']}\n\n(Slovak names of the pictures, for information only, never write them into the image:\n{mena})\n")
with zipfile.ZipFile(ven,'a',zipfile.ZIP_DEFLATED) as z:
    for d in ('rozlozenie','ukazky'):
        for f in sorted((Path(__file__).parent/d).glob('*.png')): z.write(f,f'{d}/{f.name}')
print(ven.stat().st_size)
