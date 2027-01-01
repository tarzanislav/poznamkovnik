# SPDX-License-Identifier: MPL-2.0
import json, html, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from jedla import J, TRETIA_VARKA
from menu import CASTI_A_RODINA, DOPLNKY, DOPLNKY_DRUHE, HRY, HRY_DRUHE, MENU, NAUCNE, OBDOBIA, OBJAVY, ODDYCH, POZADIA, SCENY_OBRAZOVIEK, STOLY, STROJE, VYZVY
from symboly import BIELE, FAREBNE, SCENY
R = Path(__file__).resolve().parents[3]
z = json.load(open(R/'obsah/recepty/zbierka.json')); z = z.get('recepty', z)
sk = json.load(open(R/'obsah/recepty/sk.json')); sk = sk.get('recepty', sk)
druh = {k: v['druh'] for k, v in z.items()} if isinstance(z, dict) else {x['id']: x['druh'] for x in z}

FARBY = {'sage green':'#a9bf9f','butter yellow':'#f0d58a','dusty blue':'#a7bccb','soft terracotta':'#e0a78c','warm cream':'#efe3cb','pale plum':'#c9adc0'}
PORADIE = [['sage green','butter yellow','dusty blue','soft terracotta','warm cream','pale plum'],
           ['dusty blue','soft terracotta','warm cream','pale plum','sage green','butter yellow'],
           ['butter yellow','pale plum','sage green','warm cream','dusty blue','soft terracotta']]
MIESTA6 = ['Top row, left','Top row, middle','Top row, right','Bottom row, left','Bottom row, middle','Bottom row, right']
MIESTA12 = [f'{r} row, {n}' for r in ('Top', 'Middle', 'Bottom') for n in ('1st','2nd','3rd','4th')]
MIESTA8 = [f'{r} row, {n}' for r in ('Top','Bottom') for n in ('1st','2nd','3rd','4th')]

STYL = """ART DIRECTION (identical in every picture of the whole set)
- Medium: hand-painted gouache on smooth paper, as in a high-quality illustrated family cookbook. Opaque layers, soft visible brush marks, crisp edges only where the eye should rest. Not a photo, not 3D, not flat vector, not cartoon, no black outlines.
- Colour: rich, warm, appetising and clearly saturated, but natural. Shadows are a deeper version of the same hue, never grey or black.
- Light: soft daylight from the upper left, one gentle shadow falling to the lower right, small bright highlights on moist or glossy surfaces.
- Shapes: slightly simplified, generous and rounded, with a clear silhouette. The subject must be recognisable at the size of a postage stamp, so prefer a few larger pieces to many tiny ones."""
NIE = "No text, letters, numbers, labels, logos, brands, watermarks, signatures, frames, people, hands or faces anywhere in the image."
JEDLO = f"""TASK
Create ONE landscape image, 3:2 (1536 x 1024 or larger): a contact sheet of SIX separate finished paintings of food.

LAYOUT
- Exactly 3 columns and 2 rows. All six squares have exactly the same size.
- Between the squares and around the whole sheet there is a straight, empty, pure white (#FFFFFF) gap about 3% of the image width. Nothing crosses the gap. The squares have sharp straight corners.
- Each square has one flat, soft background colour, given below, filling it completely to its edges.

{STYL}
- Camera: looking down at about 45 degrees, the same in all six squares.
- Composition: one dish, centred, whole, filling about 80% of its square. Plain ceramic or wooden tableware without patterns. At most one small raw ingredient beside the dish.
- Food: honest home cooking from Slovakia, a normal family portion. Paint each dish exactly as described; do not add or replace ingredients and do not turn it into restaurant food.

{NIE}

THE SIX PICTURES
"""
IKONA = f"""TASK
Create ONE landscape image, 3:2 (1536 x 1024 or larger), PNG with a truly transparent background: a sheet of EIGHT separate small paintings that will be used as coloured symbols in a mobile app.

LAYOUT
- Exactly 4 columns and 2 rows, evenly spaced. Every picture sits in the middle of its own cell and fills about 70% of it.
- Wide empty transparent space between the pictures. Nothing touches, overlaps or leaves its cell.

{STYL}
- Every picture is one compact object or one tight little group with the same visual size and weight as the others.
- They are shown as small as 40 pixels, on white and on nearly black. Use mid-tone colours along the outer contour, never pure white or pure black there.
- Slight three-quarter view, the same in all eight. No ground, no cast shadow outside the object, no background shape, no white outline or glow.

{NIE}

THE EIGHT PICTURES
"""
SCENA = f"""TASK
Create ONE landscape image, 3:2 (1536 x 1024 or larger), PNG with a truly transparent background: a sheet of SIX separate small still lifes that will be shown in a mobile app on screens that are still empty.

LAYOUT
- Exactly 3 columns and 2 rows, evenly spaced. Every still life sits in the middle of its own cell, is a little wider than tall and fills about 75% of the cell.
- Wide empty transparent space between them. Nothing touches, overlaps or leaves its cell.

{STYL}
- Mood: friendly, calm, tidy, inviting to begin. All six have the same visual size.
- They are shown on white and on nearly black. Use mid-tone colours along the outer contour, never pure white or pure black there. No background shape, no white outline or glow, only a small soft contact shadow directly under the objects.

{NIE}

THE SIX PICTURES
"""
NIE_SYMBOL = "No text, letters, numbers, labels, logos, brands, watermarks, signatures, frames, people, hands or human faces anywhere in the image. Do not imitate the icon of any real company, app or operating system, and no known cartoon character."
SYMBOL_ROZLOZENIE = """TASK
Create ONE landscape image, 3:2 (1536 x 1024 or larger), PNG with a truly transparent background: a sheet of TWELVE separate small paintings that will be used as symbols in a family app.

LAYOUT
- Exactly 4 columns and 3 rows, evenly spaced. Every picture sits in the middle of its own cell and fills about 70% of the cell height.
- Wide empty transparent space between the pictures. Nothing touches, overlaps or leaves its cell.
"""
SYMBOL_SPOLOCNE = """- Every picture is one compact object or one tight little group; all twelve have the same visual size and weight.
- They are shown as small as 32 pixels. A child must recognise each one at that size, so use a bold simple silhouette and only a few large details.
- Slight three-quarter view, the same in all twelve. No ground, no cast shadow outside the object, no background shape, no white outline or glow."""
SYMBOL = f"""{SYMBOL_ROZLOZENIE}
{STYL}
{SYMBOL_SPOLOCNE}
- They stand on white, on pastel paper and on nearly black. Use mid-tone colours along the outer contour, never pure white or pure black there.

{NIE_SYMBOL}

THE TWELVE PICTURES
"""
SYMBOL_BIELY = f"""{SYMBOL_ROZLOZENIE}
VERY IMPORTANT: ONLY WHITE AND NEUTRAL GREY
- The app adds the colour later. Paint everything as if each object were made of plain unpainted white clay: white and light grey surfaces, mid-grey shadows, no colour at all, not even a warm or bluish tint.
- Every part of one object has the same white base. Show the parts only by shape, soft shadow and a slightly darker grey line in the grooves, never by a different colour.
- At least two thirds of every object is very light (brighter than 80%). The shadows go down to a medium grey, never to black. Along the outer contour there is a thin soft grey edge, so that the shape is clear on white too.
- The objects are fully opaque.

ART DIRECTION (identical in every picture of the whole set)
- Medium: hand-painted gouache on smooth paper, as in a high-quality illustrated family book. Opaque layers, soft visible brush marks. Not a photo, not 3D, not flat vector, not cartoon, no black outlines.
- Light: soft daylight from the upper left, small bright highlights.
- Shapes: slightly simplified, generous, plump and rounded, friendly.
{SYMBOL_SPOLOCNE}

{NIE_SYMBOL}

THE TWELVE PICTURES
"""
PLASTICKE = """ART DIRECTION (identical in every picture of the whole set)
- Medium: hand-painted gouache on smooth paper, as in a high-quality illustrated family book, but SCULPTURAL: every object is modelled with strong light and shade so that it looks solid, round and three-dimensional, as if you could pick it up. Opaque layers, soft visible brush marks. Not a photo, not a computer 3D render, not glass or plastic, not flat vector, not cartoon, no black outlines.
- Colour: fresh, joyful and clearly saturated, but natural. Each object has the one main colour given below and at most two accent colours. Shadows are a deeper version of the same hue, never grey or black.
- Light: soft daylight from the upper left with a bright highlight on the upper left edge, a deep soft shade on the lower right side of the object itself.
- Shapes: simplified, plump, generous and rounded, with a clear silhouette."""
MENU_IKONA = f"""{SYMBOL_ROZLOZENIE}
{PLASTICKE}
{SYMBOL_SPOLOCNE}
- They are the main menu of the app and stand side by side, so together they must look like one small collection made by one artist: the same thickness, the same roundness, the same light, the same size.
- They stand on pastel tiles, on white and on nearly black. Use mid-tone colours along the outer contour, never pure white or pure black there.

{NIE_SYMBOL}

THE TWELVE PICTURES
"""
IKONA_PLASTICKA = MENU_IKONA.replace("- They are the main menu of the app and stand side by side, so together", "- They stand side by side, so together")
#: Náučné hárky: smer pohľadu a skutočný tvar a farby majú prednosť pred jednotným vzhľadom zbierky.
NAUCNA = IKONA_PLASTICKA
for _pred, _po in (
    ("- Slight three-quarter view, the same in all twelve. No ground,", "- View: exactly as written in each line; where nothing is written, a slight three-quarter view. A written viewing direction is more important than any other rule. No ground,"),
    ("Each object has the one main colour given below and at most two accent colours.", "These pictures teach children, so every thing has its true shape, its true proportions and its true colours."),
    ("- Shapes: simplified, plump, generous and rounded, with a clear silhouette.", "- Shapes: gently simplified and rounded, but correct, with a clear silhouette."),
):
    assert _pred in NAUCNA, _pred
    NAUCNA = NAUCNA.replace(_pred, _po)
_ROVNAKE = "- Every picture is one compact object or one tight little group; all twelve have the same visual size and weight.\n"
assert _ROVNAKE in IKONA_PLASTICKA
#: Vystrihuje sa celé políčko, nie len predmet, preto musí sedieť mierka aj výška spodku.
FIGURA = IKONA_PLASTICKA.replace(_ROVNAKE, "- VERY IMPORTANT: all twelve are painted in ONE SCALE and the bottom of every piece stands at the same height in its cell, about 12% above the lower edge of the cell. A king is taller than a pawn. The six light pieces come first, then the six dark ones with exactly the same shapes.\n")
RAST = IKONA_PLASTICKA.replace(_ROVNAKE, "- VERY IMPORTANT: every row shows ONE plant in four stages of growth, from left to right. The mound of brown soil has the same shape, the same size and stands at the same place in all twelve cells, its lower edge about 10% above the lower edge of the cell. Only the plant changes: it is tiny in the 1st column and fills the cell in the 4th.\n")
_VELKOST = ', the same light, the same size.'
assert _VELKOST in RAST and 'No ground,' in RAST
FIGURA = FIGURA.replace(_VELKOST, ', the same light.')
RAST = RAST.replace(_VELKOST, ', the same light.').replace('No ground,', 'No ground except the mound of soil,')
SCENA_PLASTICKA = SCENA.replace(STYL, PLASTICKE).replace("on screens that are still empty", "beside a greeting or a short text")
POZADIE = f"""TASK
Create ONE landscape image, 3:2 (1536 x 1024 or larger), a single full painting that fills the whole image to its edges. It will be the quiet background of a family app; white cards with text will lie on top of it.

ART DIRECTION
- Medium: hand-painted gouache on smooth paper, as in a high-quality illustrated family book. Opaque layers, very soft brush marks. Not a photo, not 3D, not flat vector, no outlines.
- Depth: three or four overlapping planes, the far ones paler and the near ones a little deeper, with a soft shade where one plane lies behind another. The eye should feel space and quiet air.
- VERY LOW CONTRAST and very few details: neighbouring colours are close to each other, large soft shapes, no hard edges, nothing that attracts the eye. The middle of the picture is the calmest part.
- It must still look good when only a narrow vertical strip or only the upper half is visible.

{NIE}

THE PICTURE
"""
harky = []
def harok(skupina, druh_, nazov, polozky):
    """polozky: [(id, slovensky, anglicky)]"""
    n = len(harky) + 1
    if druh_ == 'jedlo':
        f = PORADIE[n % 3]; miesta = MIESTA6
        telo = '\n'.join(f'{miesta[i]}: {a}. Background: {f[i]}.' for i, (_, _, a) in enumerate(polozky)); uvod = JEDLO
    else:
        miesta = {'ikona': MIESTA8, 'scena': MIESTA6, 'pozadie': ['Whole image']}.get('scena' if druh_ == 'scena-plasticka' else druh_, MIESTA12); f = None
        telo = '\n'.join(f'{miesta[i]}: {a}.' for i, (_, _, a) in enumerate(polozky)); uvod = {'ikona': IKONA, 'scena': SCENA, 'symbol': SYMBOL, 'symbol-biely': SYMBOL_BIELY, 'menu': MENU_IKONA, 'ikona-plasticka': IKONA_PLASTICKA, 'naucna': NAUCNA, 'figura': FIGURA, 'rast': RAST, 'scena-plasticka': SCENA_PLASTICKA, 'pozadie': POZADIE}[druh_]
    harky.append({'cislo': n, 'skupina': skupina, 'druh': {'scena-plasticka': 'scena', 'ikona-plasticka': 'menu', 'naucna': 'menu', 'figura': 'bunka', 'rast': 'bunka'}.get(druh_, druh_), 'nazov': nazov, 'policka': [{'id': i, 'nazov': s, **({'pozadie': FARBY[f[k]]} if f else {})} for k, (i, s, _) in enumerate(polozky)], 'prompt': uvod + telo})

jedlo = lambda k: (k, sk[k]['nazov'], J[k])
prvy = ['bryndzove-halusky','kuraci-vyvar','vyprazane-rezne','palacinky','chlieb-z-hrnca','grecky-salat']
harok('Skúška štýlu', 'jedlo', 'Šesť rôznych jedál na skúšku', [jedlo(k) for k in prvy])
for skupina, nazov, d in [('Recepty','Polievky','polievka'),('Recepty','Hlavné jedlá','hlavne'),('Recepty','Prílohy a šaláty','priloha'),('Recepty','Raňajky a nátierky','ranajky'),('Recepty','Chlieb a pečivo','pecivo'),('Recepty','Sladké','sladke')]: pass
#: Druhá várka receptov je v zbierke za prvými 104; má vlastné hárky na konci, aby sa čísla nakreslených neposunuli.
DRUHA_VARKA = list(sk)[104:128]
zvysok = [(k, d) for d in ['polievka','hlavne','priloha','ranajky','pecivo','sladke'] for k in sk if druh[k] == d and k not in prvy and k not in DRUHA_VARKA and k not in dict(TRETIA_VARKA)]
MENA = {'polievka':'polievky','hlavne':'hlavné jedlá','priloha':'prílohy a šaláty','ranajky':'raňajky a nátierky','pecivo':'chlieb a pečivo','sladke':'sladké'}
vseob = [('vlastny-hlavne','Vlastný recept: varené','a closed red enamel cooking pot with a little steam, a wooden spoon beside it'),('vlastny-sladke','Vlastný recept: sladké','a mixing bowl with whisk, eggs, flour and a few strawberries, ready for baking'),('vlastny-priloha','Vlastný recept: šalát','a wooden board with a knife, tomato, cucumber and fresh herbs'),('vlastny-pecivo','Vlastný recept: pečivo','a ball of bread dough in a floured bowl with a rolling pin')]
for i in range(0, len(zvysok), 6):
    cast = zvysok[i:i+6]; ds = list(dict.fromkeys(d for _, d in cast)); p = [jedlo(k) for k, _ in cast]
    if len(p) < 6: p += vseob[:6-len(p)]
    nazov = ' a '.join(MENA[d] for d in ds) if len(ds) < 3 else ', '.join(MENA[d] for d in ds)
    harok('Recepty', 'jedlo', nazov[0].upper() + nazov[1:], p)
harok('Nákupy', 'ikona', 'Oddelenia obchodu, prvá časť', [
 ('ovocie','Ovocie a zelenina','a red apple, a bunch of carrots with green leaves and a yellow pepper'),
 ('pecivo','Pečivo','a crusty loaf of bread and two golden rolls'),
 ('maso','Mäso a údeniny','a raw steak and a ring of smoked sausage'),
 ('mliecne','Mliečne a vajcia','a glass bottle of milk, a wedge of yellow cheese and two brown eggs'),
 ('mrazene','Mrazené','an icy blue frozen food box with a big snowflake and green peas'),
 ('trvanlive','Trvanlivé','a jar of dry pasta, a paper bag of flour and a plain tin can'),
 ('korenie','Koreniny a omáčky','a pepper mill, a small jar of red paprika and a bottle of tomato sauce'),
 ('sladke','Sladké a slané','a broken chocolate bar and a few pretzels')])
harok('Nákupy', 'ikona', 'Oddelenia obchodu, druhá časť', [
 ('napoje','Nápoje','a bottle of orange juice and a bottle of water'),
 ('dieta','Pre deti','a baby bottle, a yellow rubber duck and a stack of nappies'),
 ('zvierata','Pre zvieratá','a pet food bowl with kibble, a bone and a small ball'),
 ('drogeria','Drogéria','a soap dispenser, a toothbrush in a cup and a sponge'),
 ('domacnost','Domácnosť','a light bulb, a roll of kitchen paper and a cleaning brush'),
 ('ostatne','Ostatné','a plain cardboard box tied with string'),
 ('kosik-prazdny','Prázdny košík','an empty woven shopping basket'),
 ('kosik-plny','Plný košík','the same woven shopping basket filled with vegetables, bread and milk')])
harok('Prázdne obrazovky', 'scena', 'Prvá časť', [
 ('poznamky','Poznámky','an open blank notebook with a pencil, two colourful sticky notes and a green leaf'),
 ('nakupy','Nákupy','an empty woven shopping basket with a small blank paper list and a pencil'),
 ('vsetko-kupene','Všetko kúpené','a full paper shopping bag with a baguette, vegetables and flowers, on a kitchen table'),
 ('vybavene','Všetko vybavené','a small round alarm clock without numerals beside a steaming cup of tea and a folded blanket'),
 ('dni','Dôležité dni','a wrapped present with a ribbon, a few balloons and a small cupcake with one candle'),
 ('recepty','Recepty','an open blank cookbook with a wooden spoon, eggs and a small pot')])
harok('Prázdne obrazovky', 'scena', 'Druhá časť', [
 ('rozpocet','Rozpočet','a ceramic piggy bank with a few plain gold coins and a small plant'),
 ('napady','Nápady','a glass jar with a glowing light bulb and small stars, and a pencil'),
 ('fotky','Fotky','three instant photos showing a lake, a mountain and a flower, with a small camera'),
 ('rodina','Rodina','four different colourful mugs around one shared open notebook on a round table'),
 ('nic-sa-nenaslo','Nič sa nenašlo','a magnifying glass on a blank sheet of paper and a sleeping ginger cat'),
 ('ucitel','Učiteľský kútik','a small green chalkboard without writing, a red apple, chalk and a stack of books')])
harok('Rozpočet', 'ikona', 'Kategórie, prvá časť', [
 ('potraviny','Potraviny','a paper bag with bread, an apple and leek'),('byvanie','Bývanie','a small house with a red roof and a tree'),
 ('energie','Energie a služby','a light bulb with a small yellow lightning bolt and a blue water drop'),('doprava','Doprava','a small generic red car'),
 ('deti','Deti','a teddy bear and two toy blocks without letters'),('zdravie','Zdravie','a red heart with a stethoscope'),
 ('oblecenie','Oblečenie','a folded blue jumper and a pair of shoes'),('volny_cas','Voľný čas','a football, a book and a pair of sunglasses')])
harok('Rozpočet', 'ikona', 'Kategórie, druhá časť', [
 ('darceky','Darčeky','a wrapped present with a red ribbon'),('skola','Škola','a school bag with pencils sticking out'),
 ('zvierata','Zvieratá','a friendly dog and a cat sitting side by side'),('sporenie','Sporenie','a pink ceramic piggy bank'),
 ('ostatne','Ostatné','three plain wooden drawers, one of them slightly open'),('mzda','Mzda','a leather wallet with blank banknotes'),
 ('prispevky','Príspevky','an envelope with plain gold coins'),('ine_prijmy','Iné príjmy','a small green plant growing from a pot of gold coins')])
harok('Dôležité dni', 'ikona', 'Sviatky a výročia', [
 ('narodeniny','Narodeniny','a birthday cake with three lit candles'),('meniny','Meniny','a bouquet of colourful meadow flowers tied with a ribbon'),
 ('vyrocie','Výročie','two golden wedding rings with a small red rose'),('pamiatka','Pamiatka','a burning candle in a glass lantern with a white lily'),
 ('dieta','Narodenie dieťaťa','a pair of tiny baby shoes and a rattle'),('vianoce','Vianoce','a small decorated Christmas tree'),
 ('velka-noc','Veľká noc','a nest with three painted eggs and willow catkins'),('vlastna','Iný deň','a small bunting garland with a gold star')])
harok('Pripomienky', 'ikona', 'Druhy termínov', [
 ('lekar','Lekár','a stethoscope and a small first aid box with a heart'),('zubar','Zubár','a smiling clean white-blue tooth with a toothbrush'),
 ('veterinar','Veterinár','a small dog with a bandaged paw'),('zaruka','Záruka','a toaster with a blank paper tag'),
 ('licencia','Licencia','a golden key on a ring with a blank tag'),('poistka','Poistka','an open umbrella over a small house'),
 ('stk','STK a emisná kontrola','a small generic blue car on a workshop lift'),('doklad','Doklad','a blank identity card and a blank dark red booklet')])

for nazov, polozky in BIELE: harok('Symboly na zafarbenie', 'symbol-biely', nazov, polozky)
for nazov, polozky in FAREBNE: harok('Farebné symboly', 'symbol', nazov, polozky)
for nazov, polozky in SCENY: harok('Kresby na lístok', 'scena', nazov, polozky)
for nazov, polozky in MENU: harok('Ikony aplikácie', 'menu', nazov, polozky)
for nazov, polozky in SCENY_OBRAZOVIEK: harok('Kresby obrazoviek', 'scena-plasticka', nazov, polozky)
for nazov, id_, popis in POZADIA: harok('Pozadia', 'pozadie', nazov, [(id_, nazov, popis)])
for nazov, polozky in CASTI_A_RODINA: harok('Farebné ikony', 'ikona-plasticka', nazov, polozky)
for nazov, id_, popis in OBDOBIA: harok('Ročné obdobia', 'pozadie', nazov, [(id_, nazov, popis)])
for i, nazov in enumerate(('Polievky a jedlá s mäsom', 'Jedlá bez mäsa a s rybou', 'Šaláty, prílohy a raňajky', 'Desiata a sladké')):
    harok('Nové recepty', 'jedlo', nazov, [jedlo(k) for k in DRUHA_VARKA[i * 6:i * 6 + 6]])
for nazov, polozky in VYZVY: harok('Farebné ikony', 'ikona-plasticka', nazov, polozky)
for nazov, polozky in HRY: harok('Hry', 'figura' if 'figúrky' in nazov else 'rast' if 'Rastliny' in nazov else 'ikona-plasticka', nazov, polozky)
for i, nazov in enumerate(('Rýchle hlavné jedlá', 'Z panvice a z rúry', 'Šaláty a desiata', 'Sladké a nápoje')):
    harok('Moderné recepty', 'jedlo', nazov, [(k, n, J[k]) for k, n in TRETIA_VARKA[i * 6:i * 6 + 6]])
for nazov, polozky in HRY_DRUHE: harok('Hry', 'ikona-plasticka', nazov, polozky)
for nazov, id_, popis in STOLY: harok('Hry', 'pozadie', nazov, [(id_, nazov, popis)])
for nazov, d, *co in STROJE: harok('Hry a rodina', d, nazov, co[0] if d != 'pozadie' else [(co[0], nazov, co[1])])
for nazov, d, polozky in DOPLNKY: harok('Doplnky', d, nazov, polozky)
for nazov, d, polozky in ODDYCH: harok('Oddych', d, nazov, polozky)
for nazov, d, *co in OBJAVY: harok('Objavy', d, nazov, co[0] if d != 'pozadie' else [(co[0], nazov, co[1])])
for nazov, d, polozky in NAUCNE: harok('Náučné', d, nazov, polozky)
for nazov, d, polozky in DOPLNKY_DRUHE: harok('Oddych', d, nazov, polozky)

#: Hárky, ktoré sú už nakreslené, sa nikdy neprepisujú, ani keď sa zmení poradie receptov v zbierke.
NAKRESLENE = 104
SUBOR = Path(__file__).parents[1]/'harky.json'
harky[:NAKRESLENE] = json.load(open(SUBOR))[:NAKRESLENE]
json.dump(harky, open(SUBOR,'w'), ensure_ascii=False, indent=1)
if __name__ == '__main__':
    print(len(harky)); [print(h['cislo'], h['skupina'], '|', h['nazov'], '|', len(h['policka']), len(h['prompt'])) for h in harky]
    ids=[p['id'] for h in harky if h['druh']=='jedlo' for p in h['policka']]; print(len(ids), len(set(ids)), set(J)-set(ids)); print(harky[0]['prompt'])
