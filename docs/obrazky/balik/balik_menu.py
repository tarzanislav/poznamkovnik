# SPDX-License-Identifier: MPL-2.0
"""Balíky pre ChatGPT s plastickými ikonami, kresbami a pozadiami: python3 balik_menu.py <1|…|11> <kam.zip> [snímky aplikácie]

1 = hlavné menu, nástroje, kresby obrazoviek a pozadie (hárky 39 až 44); 2 = časti receptov, členovia rodiny, odpočty,
pochvaly a ročné obdobia (hárky 45 až 56); 3 = druhá várka receptov a výzvy (hárky 57 až 61);
4 = hry (hárky 62 až 66); 5 = tretia várka receptov a druhá časť hier (hárky 67 až 76);
6 = stroje, ďalšie zvieratká a karty (hárky 77 až 81); 7 = doplnky (hárky 82 až 84);
8 = titulky Oddychu a Ako na to (hárky 85 až 88); 9 = praveké tvory, remeslá, vtáky a pozadia (hárky 89 až 94);
10 = súčiastky a veci do náučných aktivít (hárky 95 až 100);
11 = titulky, druhá polovica vtákov, vtáky v letku a ovocie (hárky 101 až 104)."""
import json, sys, zipfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from PIL import Image
from balik_symboly import KRESBY, meno, png, rozlozenie, styl

TU = Path(__file__).parent

BALIK = int(sys.argv[1])
PRVY, POSLEDNY = {1: (39, 44), 2: (45, 56), 3: (57, 61), 4: (62, 66), 5: (67, 76), 6: (77, 81), 7: (82, 84), 8: (85, 88), 9: (89, 94), 10: (95, 100), 11: (101, 104)}[BALIK]
H = [h for h in json.load(open(TU.parent / 'harky.json')) if PRVY <= h['cislo'] <= POSLEDNY]
IKONY = [h['cislo'] for h in H if h['druh'] != 'pozadie']
UVOD = {
    11: f"You have already painted its recipes, small icons, the main menu, games and twelve birds (sheet 91). This package is a small last order: {len(H)} images with 48 pictures. Sheet 101 are title pictures of activities, sheet 102 are twelve more birds that live around us, sheet 103 are birds in flight and on water and a few things from a young bird watcher's notebook, sheet 104 is fruit for a game in which round fruits roll and grow. Sheets 102 and 103 teach children to recognise birds, so the shape of the body, the beak, the legs and the colours of the feathers must be correct, even in your soft painted style.",
    10: f"You have already painted its recipes, small icons, the main menu and games. This package is the next order: {len(H)} images with 72 objects that children will move, connect and discover in learning activities: an electric circuit, hydraulics, a robot, an excavation, the Solar System and the weather. Most of them will be put together on one board, so the viewing direction written in each line matters more than anything else.",
    9: f"You have already painted its recipes, small icons, the main menu and games. This package is the next order: {len(H)} images for the part of the app where children discover the world. Sheet 89 are prehistoric animals, sheet 90 are old crafts, sheet 91 are birds that live around us, images 92 to 94 are quiet backgrounds. Sheets 89 and 91 teach children to recognise animals, so the body shape, the number of legs, horns and plates and the colours of the feathers must be correct, even in your soft painted style.",
    8: f"You have already painted its recipes, small icons, the main menu and games. This package is the next order: {len(H)} images, 48 title pictures. Sheet 85 are creative activities, sheet 86 are little sciences for young explorers, sheets 87 and 88 are practical skills for everyday life.",
    1: f"You have already painted its recipes, small icons and symbols. This package is the next order: {len(H)} images. The app looks flat now. Your pictures should bring it to life: fresh colours, volume and space, but calm and tasteful. The most important one is sheet 39, the main menu.",
    7: f"You have already painted its recipes, small icons, the main menu and games. This package is a small last order: {len(H)} images. Sheet 82 are missing icons for the app itself, sheet 83 are title pictures for more games, sheet 84 are six little still lifes for quiet screens.",
    6: f"You have already painted its recipes, small icons, the main menu and twelve animal portraits for family members. This package is the next order: {len(H)} images. Sheet 77 are parts for a puzzle game in which children build funny machines, sheet 78 are twelve more portraits for family members, images 79 to 81 are quiet surfaces for games.",
    5: f"You have already painted its recipes, small icons, the main menu and the garden plants. This package is the next order: {len(H)} images. Sheets 67 to 70 are 24 modern dishes for the family cookbook, in exactly the same style as ukazky/styl-jedla.png. Sheets 71 and 72 are title pictures and objects for little games. Images 73 to 76 are quiet surfaces on which the games are played.",
    4: f"You have already painted its recipes, small icons and the main menu. This package is the next order: {len(H)} images for little games inside the app. Sheet 62 is a set of chess pieces, sheets 63 to 65 are nine garden plants, each in four stages of growth, and sheet 66 are decorations for the garden.",
    3: f"You have already painted its first 104 recipes, small icons and the main menu. This package is the last order for now: {len(H)} images. Sheets 57 to 60 are 24 new dishes for the family cookbook, in exactly the same style as the finished ones in ukazky/styl-jedla.png. Sheet 61 are twelve coloured icons for little family challenges.",
    2: f"You have already painted its recipes, small icons and the main menu. This package is the next order: {len(H)} images. Sheets 45 to 48 are coloured icons: parts of the cookbook, animal portraits that family members choose for themselves, countdowns for the family notice board and little rewards. Images 49 to 56 are one quiet landscape in four seasons, by day and by night; the app changes them during the year.",
}[BALIK]
POSTUP = {
    11: "First make sheet 102 and show it to me. Wait for my answer. The birds must look like the same collection as the twelve birds in ukazky/app-1-vtaky.png, which you painted before.",
    10: "First make sheets 95 and 99 and show them to me. Wait for my answer. In sheet 95 the two bulbs, the two switches and the two diodes must be exactly the same object in the same position, only off and on. In sheet 97 the robot must be exactly the same robot in all four directions.",
    9: "First make sheets 89 and 91 and show them to me. Wait for my answer. All pictures must look like the same collection as the animal portraits and the main menu, if you painted them in this conversation.",
    8: "First make sheet 85 and show it to me. Wait for my answer. It is then the style reference for sheets 86 to 88. If you painted the main menu (sheet 39) in this conversation, all pictures must look like the same collection.",
    1: "First make sheet 39 (the main menu) and show it to me. Wait for my answer. It is then the style reference for sheets 40 to 42.",
    7: "First make sheet 82 and show it to me. Wait for my answer. If you painted the main menu (sheet 39) in this conversation, all pictures must look like the same collection.",
    6: "First make sheet 77 and show it to me. Wait for my answer. If you painted sheet 46 (the first animal portraits) in this conversation, sheet 78 must look like the same family: the same size, the same light, the same cut below the shoulders.",
    5: "First make sheets 67 and 71 and show them to me. Wait for my answer. Sheet 67 is the style reference for sheets 68 to 70, sheet 71 for sheet 72. Image 76 must be exactly the same garden as image 75, only at night.",
    4: "First make sheet 63 and show it to me. Wait for my answer. It is then the style reference for the others; the mound of soil must be exactly the same in sheets 63 to 65. If you painted the main menu (sheet 39) in this conversation, all pictures must look like the same collection.",
    3: "First make sheet 57 and show it to me. Wait for my answer. It is then the style reference for sheets 58 to 60. Sheet 61 belongs to the icons: if you painted the main menu (sheet 39) in this conversation, it must look like the same collection.",
    2: "First make sheet 45 and image 49 and show them to me. Wait for my answer. If you painted the main menu (sheet 39) in this conversation, all icons must look like the same collection. Sheet 45 is the style reference for sheets 46 to 48. Image 49 is the reference for images 50 to 56: exactly the same hills and the same composition, only the season and the time of day change.",
}[BALIK]
VZOR = {'menu': ('12-symbolov.png', 'styl-ikony.png'), 'scena': ('6-kresieb.png', 'styl-kresby.png'), 'jedlo': ('{:02d}.png', 'styl-jedla.png'), 'bunka': ('12-symbolov.png', 'styl-ikony.png')}


def stvorce(h):
    """Šesť štvorcov s farbou pozadia, na nich bude jedlo."""
    o = Image.new('RGB', (1536, 1024), '#ffffff')
    for i, p in enumerate(h['policka']):
        o.paste(Image.new('RGB', (456, 456), p['pozadie']), (42 + i % 3 * 498, 37 + i // 3 * 494))
    return o


def jedla(mena):
    o = Image.new('RGB', (3 * 440 + 80, 2 * 440 + 60), '#ffffff')
    for i, m in enumerate(mena):
        o.paste(Image.open(KRESBY / f'jedlo-{m}.webp').convert('RGB').resize((440, 440)), (20 + i % 3 * 460, 20 + i // 3 * 460))
    return o


STRANKY = {
    7: '12-symbolov.png and 6-kresieb.png show where the pictures go. The beige blocks only mark the place and size and must not appear in the result.',
    5: '12-symbolov.png and 67.png to 70.png show where the pictures go. The beige blocks only mark the place and size; the coloured squares of 67 to 70 show the exact background colours.',
    3: '12-symbolov.png and 57.png to 60.png show where the pictures go. The beige blocks only mark the place and size; the coloured squares of 57 to 60 show the exact background colours.',
}
PRIEHLADNE = {11: '- all sheets have a really transparent background, not white and not a painted checkerboard;\n- every bird has the right shape and colours: compare the beak, the legs, the wings and the tail with its line before you show it;\n- the eleven fruits of sheet 104 are seen exactly from the front, equally big and really round: leaves and stalks stick out only a little;', 10: '- all sheets have a really transparent background, not white and not a painted checkerboard;\n- the viewing direction is the one written in the line; horizontal things are really horizontal; no numbers on gauges and scales;',9: '- sheets 89 to 91 have a really transparent background, not white and not a painted checkerboard; images 92 to 94 fill the whole area;\n- every animal has the right shape and colours: count the legs, horns, plates and wings before you show it;', 8: '- all sheets have a really transparent background, not white and not a painted checkerboard;',7: '- all sheets have a really transparent background, not white and not a painted checkerboard;', 5: '- sheets 67 to 70 have six squares filled with their background colour and straight white gaps; sheets 71 and 72 have a really transparent background, not white and not a painted checkerboard; images 73 to 76 fill the whole area;', 4: '- all sheets have a really transparent background, not white and not a painted checkerboard;\n- chess pieces are painted in one scale and stand at the same height; plants grow from left to right on the same mound of soil;', 3: '- sheets 57 to 60 have six squares filled with their background colour and straight white gaps; sheet 61 has a really transparent background, not white and not a painted checkerboard;'}
ZOZNAM = '\n'.join(f"{h['cislo']}  prompty/{meno(h)}.txt  ->  {meno(h)}.png  ({len(h['policka'])} picture{'s' if len(h['policka']) > 1 else ''})" for h in H)
START = f'''START HERE
==========

You are the illustrator of a Slovak family app. {UVOD} I cut the sheets into single pictures afterwards, so the layout must be exact.

Talk to me in Slovak, briefly.

WHAT IS IN THE PACKAGE
- prompty/        one complete prompt for every image
- rozlozenie/     {STRANKY.get(BALIK) or ('12-symbolov.png and 6-kresieb.png show' if BALIK == 1 else '12-symbolov.png shows') + ' where the pictures go. The beige blocks only mark the place and size and must not appear in the result.'}
- ukazky/         styl-ikony.png and styl-kresby.png are finished pictures from the app. The new ones must look as if painted by the same hand, only rounder and more three-dimensional. Do not copy these objects, only the style. Files beginning with "app" show the app itself, so that you know where the pictures will be.

HOW TO WORK
1. Read this file and all files in "prompty".
2. Use your IMAGE GENERATION tool for every image. Never draw with Python, SVG, HTML or any other code, and never make placeholders.
3. For each image use the full text of its prompt file as the image prompt, without shortening it, and give the image tool the layout template and the style picture named in the file as references. One prompt file = one generated image.
4. {POSTUP}
5. Then continue with the others in order, without asking anything in between. If you can make only one image in a reply, make it, write just "Hotovo {PRVY + 1}" with the right number, and go on when I write "ďalej". If you reach a usage limit, tell me which number is next.

CHECK EVERY IMAGE BEFORE YOU SHOW IT
- the right number of pictures in the right grid{', all of the same visual size' if BALIK < 4 else ''}, wide empty space between them, nothing touching;
- each picture shows what its line describes, in the right position and in the colour given there;
- every object looks solid, with light from the upper left;
- no text, numbers, logos, people or hands;
{PRIEHLADNE.get(BALIK) or f'- sheets {IKONY[0]} to {IKONY[-1]} have a really transparent background, not white and not a painted checkerboard; images {IKONY[-1] + 1} to {POSLEDNY} fill the whole area;'}
- each small picture is recognisable when it is as small as a fingernail.
If something is wrong, make the image again at once instead of explaining it.

FILES
Name the images exactly as in the list below. When all are finished, put the original full-size PNG files into one ZIP called {('menu', 'obrazky2', 'obrazky3', 'hry', 'obrazky5', 'obrazky6', 'obrazky7', 'obrazky8', 'obrazky9', 'obrazky10', 'obrazky11')[BALIK - 1]}-hotove.zip and give me the download. If you cannot do that, tell me and I will download them one by one.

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
        r = r and r.format(h['cislo'])
        vzor = f'Layout template: rozlozenie/{r}\n' if r else 'Layout template: none, one single picture\n'
        z.writestr(f'prompty/{meno(h)}.txt', f"IMAGE {h['cislo']}\nFile name of the image: {meno(h)}.png\n{vzor}Style reference: ukazky/{s}\n\n{h['prompt']}\n\n(Slovak names of the pictures, for information only, never write them into the image:\n{mena})\n")
    z.writestr('rozlozenie/12-symbolov.png', png(rozlozenie()))
    if any(h['druh'] == 'jedlo' for h in H):
        for h in H:
            if h['druh'] == 'jedlo':
                z.writestr(f"rozlozenie/{h['cislo']}.png", png(stvorce(h)))
        z.writestr('ukazky/styl-jedla.png', png(jedla(['kuraci-vyvar', 'bryndzove-halusky', 'grecky-salat', 'pizza', 'brownies', 'chlieb-z-hrnca'])))
    if any(h['druh'] == 'scena' for h in H):
        z.write(TU / 'rozlozenie/6-kresieb.png', 'rozlozenie/6-kresieb.png')
    z.writestr('ukazky/styl-ikony.png', png(styl(['rozpocet-doprava', 'rozpocet-deti', 'rozpocet-skola', 'rozpocet-sporenie', 'nakup-ovocie', 'nakup-zvierata', 'den-narodeniny', 'den-meniny', 'rozpocet-byvanie', 'termin-licencia', 'termin-poistka', 'den-vianoce'], 4, 256)))
    z.writestr('ukazky/styl-kresby.png', png(styl(['prazdne-poznamky', 'prazdne-napady', 'prazdne-rodina', 'prazdne-nic-sa-nenaslo', 'prazdne-vybavene', 'prazdne-dni'], 3, 440)))
    for i, snimka in enumerate(sys.argv[3:], 1):
        z.write(snimka, f'ukazky/app-{i}-{Path(snimka).name}')
print(len(H), 'obrázkov na objednanie,', sum(len(h['policka']) for h in H), 'kresieb')
