# SPDX-License-Identifier: MPL-2.0
"""Zloží balík pre ChatGPT: realistické obrázky pre Mladého pokladníka (hárky a scény 130 až 155, rozhodnutie 0032).

Na rozdiel od ostatných balíkov sú to realistické snímky, lebo žiak odboru sa má učiť na tom, čo uvidí v predajni.
Maľované sú len titulok aktivity a detský obchodík (154 a 155). Názov, cenu, čiarový kód, dátum aj číslice na peniazoch
kreslí aplikácia, preto na obaloch nesmie byť písmo ani značka.
Použitie: python3 docs/obrazky/balik/balik_obchod.py <priečinok s ukážkami štýlu> <kam.zip>
"""
import pathlib
import sys
import zipfile

PRAZDNY = "plain packaging WITHOUT any letters, only calm colour areas and one large empty cream label area facing us"

# číslo: (meno, stĺpce, [(id, zadanie, slovenský názov)])
TOVAR = {
    130: ("pecivo-a-mliecne", 4, [
        ("chlieb", "one whole oval loaf of dark wheat-rye bread with a floured cracked crust.", "Chlieb"),
        ("rozok", "one golden straight Slovak bread roll (rožok), slim, slightly curved, with a shiny crust.", "Rožok"),
        ("bageta", "one golden baguette with diagonal cuts, lying diagonally.", "Bageta"),
        ("toast", f"one bag of sliced toast bread, clear film with {PRAZDNY}.", "Toastový chlieb"),
        ("mlieko", f"one 1-litre milk carton with a screw cap, white and light blue, {PRAZDNY}.", "Mlieko"),
        ("maslo", f"one 250 g brick of butter in gold and cream foil, {PRAZDNY}.", "Maslo"),
        ("jogurt", f"one small white plastic yoghurt cup with a silver foil lid and a strawberry pattern, {PRAZDNY}.", "Jogurt"),
        ("syr", f"one wedge of yellow hard cheese with a few holes, vacuum packed in clear film, {PRAZDNY}.", "Syr"),
        ("smotana", f"one medium white plastic cup of sour cream with a green foil lid, {PRAZDNY}.", "Smotana"),
        ("tvaroh", f"one flat white plastic tub of curd cheese with a blue foil lid, {PRAZDNY}.", "Tvaroh"),
        ("vajcia", "one closed grey cardboard box for ten eggs with its lid a little open, ten brown eggs visible.", "Vajcia 10 ks"),
        ("drozdie", f"one small cube of fresh yeast in yellow paper, {PRAZDNY}.", "Droždie"),
    ]),
    131: ("ovocie-a-zelenina", 4, [
        ("banany", "one bunch of five ripe yellow bananas.", "Banány"),
        ("jablka", "three red and yellow apples close together.", "Jablká"),
        ("pomarance", "three oranges close together.", "Pomaranče"),
        ("hrozno", "one bunch of pale green grapes.", "Hrozno"),
        ("citrony", "three lemons close together.", "Citróny"),
        ("zemiaky", "five washed yellow potatoes close together.", "Zemiaky"),
        ("mrkva", "one bunch of five orange carrots with short green tops.", "Mrkva"),
        ("cibula", "three yellow onions close together.", "Cibuľa"),
        ("rajciny", "four red tomatoes on one green vine.", "Rajčiny"),
        ("uhorka", "one straight green salad cucumber, lying diagonally.", "Uhorka"),
        ("paprika", "three sweet peppers, one red, one yellow, one green, close together.", "Paprika"),
        ("salat", "one fresh green head of lettuce.", "Hlávkový šalát"),
    ]),
    132: ("trvanlive", 4, [
        ("muka", f"one 1 kg paper bag of flour, white and wheat yellow, {PRAZDNY}.", "Múka"),
        ("cukor", f"one 1 kg paper bag of sugar, white and blue, {PRAZDNY}.", "Cukor"),
        ("ryza", f"one 1 kg clear plastic bag of white rice, {PRAZDNY}.", "Ryža"),
        ("cestoviny", f"one clear bag of short penne pasta, {PRAZDNY}.", "Cestoviny"),
        ("olej", f"one 1-litre clear plastic bottle of golden sunflower oil with a yellow cap, {PRAZDNY}.", "Olej"),
        ("sol", f"one 1 kg cardboard box of salt, white and dark blue, {PRAZDNY}.", "Soľ"),
        ("konzerva", f"one closed food tin with a ring pull, green band, {PRAZDNY}.", "Konzerva hrášku"),
        ("pretlak", f"one small glass jar of red tomato puree with a white lid, {PRAZDNY}.", "Rajčinový pretlak"),
        ("kava", f"one 250 g brick of ground coffee, dark brown and gold, {PRAZDNY}.", "Káva"),
        ("caj", f"one small flat box of tea bags, green, {PRAZDNY}.", "Čaj"),
        ("med", f"one glass jar of golden honey with a gold lid, {PRAZDNY}.", "Med"),
        ("cerealie", f"one cardboard box of breakfast cereal, orange, {PRAZDNY}.", "Raňajkové cereálie"),
    ]),
    133: ("napoje-a-sladkosti", 4, [
        ("mineralka", f"one 1.5-litre clear blue PET bottle of sparkling water with a blue cap, {PRAZDNY}.", "Minerálka"),
        ("limonada", f"one 1.5-litre PET bottle of orange lemonade with an orange cap, {PRAZDNY}.", "Limonáda"),
        ("plechovka", "one 0.33 l red aluminium drink can without any letters, water drops on it.", "Malinovka v plechovke"),
        ("energeticky", "one slim 0.25 l black and lime green aluminium can without any letters.", "Energetický nápoj"),
        ("dzus", f"one 1-litre carton of orange juice with a screw cap, {PRAZDNY}.", "Džús"),
        ("pivo-sklo", f"one brown 0.5 l glass beer bottle with a crown cap, {PRAZDNY}.", "Pivo v skle"),
        ("pivo-plech", "one 0.5 l silver and green aluminium beer can without any letters.", "Pivo v plechovke"),
        ("vino", f"one dark green wine bottle with a burgundy capsule, {PRAZDNY}.", "Víno"),
        ("cokolada", f"one 100 g bar of chocolate in violet paper with a strip of silver foil visible at one end, {PRAZDNY}.", "Čokoláda"),
        ("keksy", f"one long roll pack of biscuits, red and cream, {PRAZDNY}.", "Keksy"),
        ("cipsy", f"one puffed bag of potato crisps, yellow and red, {PRAZDNY}.", "Čipsy"),
        ("cukriky", "one clear bag of colourful wrapped sweets with an empty cream paper top.", "Cukríky"),
    ]),
    134: ("chladene-a-mrazene", 4, [
        ("sunka", f"one flat vacuum pack of sliced pink ham, clear film, {PRAZDNY}.", "Šunka"),
        ("kura", "one black tray with two raw chicken breasts under clear film, an empty cream label on it.", "Kuracie prsia"),
        ("mlete", "one black tray of raw minced pork and beef under clear film, an empty cream label on it.", "Mleté mäso"),
        ("parky", f"one vacuum pack of six sausages, clear film, {PRAZDNY}.", "Párky"),
        ("klobasa", "one smoked sausage shaped like a horseshoe, tied with string.", "Klobása"),
        ("natierka", f"one small flat white tub of spread with a yellow lid, {PRAZDNY}.", "Nátierka"),
        ("ryba-mrazena", f"one flat cardboard box of frozen fish fillets, dark blue, light frost on its edges, {PRAZDNY}.", "Mrazená ryba"),
        ("zelenina-mrazena", f"one plastic bag of frozen vegetables (peas, carrots, corn visible through a window), light frost, {PRAZDNY}.", "Mrazená zelenina"),
        ("pizza-mrazena", f"one flat square box of frozen pizza, red, light frost on its edges, {PRAZDNY}.", "Mrazená pizza"),
        ("zmrzlina", f"one 1-litre plastic ice cream tub, pink with a white lid, light frost, {PRAZDNY}.", "Zmrzlina"),
        ("hranolky", f"one plastic bag of frozen French fries, white and yellow, light frost, {PRAZDNY}.", "Hranolky"),
        ("salat-majonezovy", f"one clear plastic tub of potato salad with a clear lid, {PRAZDNY}.", "Majonézový šalát"),
    ]),
    135: ("drogeria-a-ine", 4, [
        ("toaletny-papier", f"one pack of eight white toilet paper rolls in clear film, {PRAZDNY}.", "Toaletný papier"),
        ("zubna-pasta", f"one tube of toothpaste lying on its slim box, white and mint, {PRAZDNY}.", "Zubná pasta"),
        ("sampon", f"one light green plastic shampoo bottle with a flip cap, {PRAZDNY}.", "Šampón"),
        ("mydlo", f"one pump bottle of pink liquid soap, {PRAZDNY}.", "Tekuté mydlo"),
        ("prasok", f"one cardboard box of washing powder with a plastic handle, white and blue, {PRAZDNY}.", "Prací prášok"),
        ("riad", f"one clear bottle of green washing-up liquid, {PRAZDNY}.", "Prostriedok na riad"),
        ("plienky", f"one large pack of nappies, light blue and white, {PRAZDNY}.", "Plienky"),
        ("krmivo", f"one small paper bag of dry cat food, violet, {PRAZDNY}.", "Krmivo pre mačky"),
        ("baterie", f"one blister card with four AA batteries, black and copper, {PRAZDNY}.", "Batérie"),
        ("noviny", "one folded newspaper whose print is only grey lines and grey rectangles, no letters.", "Noviny"),
        ("cigarety", "one closed plain grey-green cigarette packet without any letters, pictures or brand.", "Cigarety"),
        ("taska", "one empty brown paper shopping bag with paper handles, standing open.", "Papierová taška"),
    ]),
    136: ("pokladnica", 3, [
        ("pokladnicny-system", "a modern cash register workstation seen from the cashier's side at a slight angle: a tilted black touch screen that is completely dark and empty, a small keyboard, a small customer display on a pole.", "Pokladničný systém"),
        ("rucny-skener", "a black handheld barcode scanner in its stand, red light line under it.", "Ručný skener"),
        ("skener-vaha", "a supermarket counter scanner with a built-in scale: a stainless steel plate with a dark glass window, seen from above at an angle.", "Skener s váhou"),
        ("terminal", "a card payment terminal with a dark empty display and grey keys WITHOUT any numbers, a plain blue card held against it.", "Platobný terminál"),
        ("zasuvka", "an open empty cash drawer seen STRICTLY from above, perfectly rectangular: in the back row four equal compartments for banknotes with clips, in the front row eight equal round-bottomed compartments for coins. All compartments empty.", "Peňažná zásuvka zhora"),
        ("tlaciaren", "a small black receipt printer with a long blank white paper strip coming out.", "Tlačiareň dokladov"),
    ]),
    137: ("peniaze", 4, [
        ("minca-medena", "one blank copper-coloured coin seen strictly from the front: a raised round rim, smooth empty face, no picture, no number.", "Medená minca"),
        ("minca-zlata", "one blank brass-gold coin seen strictly from the front: a raised rim, smooth empty face, no picture, no number.", "Zlatistá minca"),
        ("minca-euro", "one blank two-metal coin seen strictly from the front: a golden outer ring and a silver centre, smooth and empty, no picture, no number.", "Dvojfarebná minca, zlatý okraj"),
        ("minca-dve", "one blank two-metal coin seen strictly from the front: a silver outer ring and a golden centre, smooth and empty, no picture, no number.", "Dvojfarebná minca, strieborný okraj"),
        ("bankovka-siva", "one rectangular sheet of play-money paper, grey, seen strictly from the front, with soft wavy lines and an empty oval in the middle. Clearly NOT a real banknote: no numbers, no letters, no stars, no bridges, no portraits.", "Cvičná bankovka sivá"),
        ("bankovka-cervena", "the same play-money sheet in red.", "Cvičná bankovka červená"),
        ("bankovka-modra", "the same play-money sheet in blue.", "Cvičná bankovka modrá"),
        ("bankovka-oranzova", "the same play-money sheet in orange.", "Cvičná bankovka oranžová"),
        ("bankovka-zelena", "the same play-money sheet in green.", "Cvičná bankovka zelená"),
        ("kotuc", "one paper-wrapped roll of coins, blank brown paper.", "Kotúč mincí"),
        ("trezorcek", "one small grey metal cash box with a handle and a keyhole, closed.", "Príručná pokladnička"),
        ("uv-tester", "one small desktop banknote tester with a violet lamp, an empty white sheet lies in it, no letters.", "Tester bankoviek"),
    ]),
    138: ("zakaznici", 3, [
        ("zak-seniorka", "a friendly woman of about 75 with short grey hair, glasses and a beige coat, a cloth bag on her arm.", "Seniorka"),
        ("zak-mlady", "a young man who looks between 17 and 20 years old, short dark hair, green hoodie, neutral face. His age must be hard to guess.", "Mladý zákazník"),
        ("zak-mlada", "a young woman who looks between 17 and 20 years old, long brown hair, denim jacket, neutral face. Her age must be hard to guess.", "Mladá zákazníčka"),
        ("zak-robotnik", "a man of about 45 in an orange work jacket, short beard, in a hurry, looking at his wrist watch.", "Zákazník v zhone"),
        ("zak-mama", "a woman of about 32 in a yellow raincoat with a small child of about 3 holding her hand, both smiling.", "Mama s dieťaťom"),
        ("zak-biela-palica", "a man of about 50 in a blue shirt and dark glasses holding a white cane, calm face.", "Zákazník s bielou palicou"),
    ]),
    139: ("situacie", 3, [
        ("sit-reklamacia", "a woman of about 40 in a red jumper holds a broken white hand mixer with a loose cable, unhappy but polite.", "Reklamácia"),
        ("sit-nahnevany", "a man of about 55 in a brown jacket, annoyed, one hand raised with the palm up, holding a blank receipt strip.", "Nahnevaný zákazník"),
        ("sit-hlada", "a young woman tourist with a small backpack looks around, one finger on her chin, searching.", "Zákazníčka hľadá tovar"),
        ("sit-bez-penazi", "a man of about 35 in a grey coat looks surprised into his open empty wallet.", "Chýbajú peniaze"),
        ("sit-pochvala", "a smiling man of about 65 with a moustache gives a thumbs up.", "Spokojný zákazník"),
        ("sit-rozbil", "a boy of about 9 stands shyly next to a broken jar of jam on the floor, red jam and pieces of glass in front of him, nobody is hurt.", "Rozbitý pohár"),
    ]),
    140: ("personal", 3, [
        ("os-pokladnicka", "a shop cashier, woman of about 28, in a plain dark green polo shirt and apron without letters, an empty name badge, friendly smile, from the waist up, strictly from the front.", "Pokladníčka"),
        ("os-veduca", "a store manager, woman of about 45, in a dark green blazer, a tablet with a dark empty screen in her hand, from the waist up.", "Vedúca predajne"),
        ("os-skladnik", "a warehouse worker, man of about 30, in a dark green work vest and work gloves, pulls a yellow hand pallet truck with one pallet of brown boxes. Whole figure from the side.", "Skladník"),
        ("os-doklada", "a shop assistant, man of about 22, in a dark green polo shirt, kneels and puts milk cartons without letters into the back of a shelf, older ones stay in front.", "Dokladanie tovaru"),
        ("os-teplota", "a shop assistant with a white cap and disposable gloves measures the temperature of a tray of meat with an infrared thermometer without letters.", "Meranie teploty"),
        ("os-vodic", "a delivery driver, man of about 40, in a blue jacket, holds a clipboard with a sheet of grey lines instead of writing and a pen.", "Vodič s dodacím listom"),
    ]),
    141: ("sklad-veci", 3, [
        ("sk-paleta", "one wooden pallet with four even layers of identical brown cardboard boxes wrapped in clear stretch film.", "Paleta"),
        ("sk-vozik", "one yellow hand pallet truck seen from the side, its handle up, empty forks.", "Paletový vozík"),
        ("sk-rollkontajner", "one tall metal roll cage on four wheels, half filled with crates and boxes.", "Klietkový vozík"),
        ("sk-prepravka", "one grey plastic bakery crate full of fresh bread rolls.", "Prepravka pečiva"),
        ("sk-rudla", "one blue two-wheeled sack truck with two boxes strapped on it.", "Rudla"),
        ("sk-vratne", "one red plastic beer crate with twenty empty brown glass bottles.", "Vratné obaly"),
    ]),
    142: ("chyby-tovaru", 4, [
        ("ch-jogurt", "the same small white yoghurt cup whose silver lid is strongly BULGED upwards like a dome.", "Nafúknutý jogurt"),
        ("ch-chlieb", "sliced bread in a clear bag with clear spots of green and grey mould.", "Plesnivý chlieb"),
        ("ch-konzerva", "one food tin with a deep DENT in its side and a little rust on its rim.", "Preliačená konzerva"),
        ("ch-mlieko", "one milk carton with a wet torn corner standing in a small white puddle.", "Tečúce mlieko"),
        ("ch-mrazene", "one bag of frozen vegetables frozen into ONE hard lump with thick white ice crystals inside.", "Rozmrazené a znova zmrazené"),
        ("ch-jablka", "three apples, one of them brown, soft and wrinkled.", "Pokazené ovocie"),
        ("ch-vajcia", "an open box of eggs in which two eggs are cracked and leaking.", "Rozbité vajcia"),
        ("ch-maso", "one tray of meat whose clear film is torn open and whose meat is greyish-brown.", "Porušený obal mäsa"),
        ("ch-krabica", "one brown cardboard box crushed on one corner and soaked with a dark wet stain.", "Premočená krabica"),
        ("ch-sklo", "one jar with a crack across the glass, its lid slightly raised.", "Prasknutý pohár"),
        ("ch-kod", "one milk carton with a cream label area that is scratched and torn.", "Poškodený obal s kódom"),
        ("ch-dobre", "one perfect unopened yoghurt cup with a completely FLAT silver lid.", "V poriadku"),
    ]),
    153: ("doplnky", 4, [
        ("dp-kosik", "one empty red plastic shopping basket with two black handles.", "Nákupný košík"),
        ("dp-vozik", "one empty supermarket trolley seen from the side.", "Nákupný vozík"),
        ("dp-oddelovac", "one long three-sided plastic bar that separates purchases on the belt, plain blue.", "Oddeľovač nákupu"),
        ("dp-vaha", "one customer scale for vegetables with a steel plate and a dark empty display, a blank white sticker comes out.", "Váha s etiketami"),
        ("dp-cenovka", "one white shelf price holder with an empty cream paper strip, clipped on a metal shelf edge.", "Cenovka"),
        ("dp-mokra", "one yellow folding wet floor stand WITHOUT any letters or pictures.", "Stojan na mokrú podlahu"),
        ("dp-mop", "one mop in a blue bucket on wheels.", "Mop a vedro"),
        ("dp-hasiaci", "one red fire extinguisher without letters.", "Hasiaci prístroj"),
        ("dp-noz", "one yellow safety box cutter with a hidden blade.", "Bezpečnostný nôž"),
        ("dp-rukavice", "one pair of grey work gloves.", "Pracovné rukavice"),
        ("dp-teplomer", "one white digital probe thermometer with a steel needle and a dark empty display.", "Teplomer"),
        ("dp-dosky", "one brown clipboard with a blank sheet and a pen.", "Dosky s hárkom"),
    ]),
}
# Celé obrazovky: číslo: (meno, zadanie, slovenský názov)
SCENY = {
    143: ("pokladna-pohlad", "The cashier's own view while sitting at a supermarket checkout, wide angle, eye height. On the LEFT a long black conveyor belt comes towards the middle; it is completely EMPTY. In the MIDDLE the steel plate of the counter scanner with its dark glass window. On the RIGHT a smooth empty steel packing area. At the far edge a blurred bright shop. Nobody is in the picture. The belt, the scanner plate and the packing area together fill the lower two thirds of the image and are lit evenly, because the app puts goods on them.", "Pokladničné miesto očami pokladníka"),
    144: ("predajna", "A bright, tidy medium-size grocery shop seen from the entrance at eye height, one straight main aisle in the middle, shelves with goods on both sides, a fruit and vegetable section at the front left, refrigerated wall at the back, checkouts at the right. All packaging and all signs are blank. Nobody is in the picture.", "Predajňa"),
    145: ("regal", "One supermarket shelf unit seen STRICTLY from the front, perfectly straight and symmetrical, filling the whole image: five completely EMPTY white metal shelves at equal distances, each with an empty cream price strip along its front edge, a light grey back wall. Even light, no perspective.", "Prázdny regál spredu"),
    146: ("chladiaca-stena", "One open refrigerated supermarket wall unit seen STRICTLY from the front, perfectly straight and symmetrical, filling the whole image: four completely EMPTY shelves with cool white light, each with an empty cream price strip along its front edge. No perspective.", "Prázdna chladiaca stena"),
    147: ("sklad", "The storeroom of a grocery shop, wide angle, eye height: on the left a steel rack with five levels, mostly empty; at the back the closed steel door of a cold room and next to it the door of a freezer room; on the right an empty floor area marked with a yellow line for pallets. Clean grey floor, good light. Nobody is in the picture.", "Sklad"),
    148: ("rampa", "The goods entrance of a shop seen from inside: an open roller door, behind it the open back of a white van without letters with crates and boxes inside, in front a clean empty concrete floor and a stainless steel table on the right. Morning light. Nobody is in the picture.", "Príjem tovaru"),
    149: ("zelenina-oddelenie", "A fruit and vegetable section seen from the front: two rows of wooden crates on a slanted stand, each crate full of one kind of fruit or vegetable, a small empty cream sign on each crate, a customer scale on the right. Nobody is in the picture.", "Ovocie a zelenina"),
    150: ("nebezpecna-predajna", "The aisle of a grocery shop with EXACTLY these eight dangers, all well visible and far apart: 1. a puddle of water on the floor at the front left; 2. a cable stretched across the aisle on the right; 3. a green emergency exit door at the back blocked by a stack of boxes; 4. a heavy box standing half over the edge of the top shelf on the left; 5. an open box cutter with its blade out lying on a low shelf on the right; 6. a broken glass jar on the floor in the middle; 7. a fire extinguisher at the back right hidden behind two empty crates; 8. a loaded pallet truck left standing across the aisle. Nobody is in the picture, no letters on anything.", "Nájdi nebezpečenstvá v predajni"),
    151: ("bezpecna-predajna", "EXACTLY the same shop aisle from the same camera position, the same shelves, door and light as in image 150, but safe: dry clean floor, no cable, free emergency exit, all boxes stand firmly on the shelves, no cutter, no glass, the fire extinguisher hangs freely on the wall, no pallet truck.", "Bezpečná predajňa"),
    152: ("nebezpecny-sklad", "The storeroom of a grocery shop with EXACTLY these eight mistakes, all well visible and far apart: 1. cleaning bottles stand on the same shelf right next to bags of flour; 2. a heavy box lies on the top level of the rack and light paper towels at the bottom; 3. a box of raw meat stands on the floor outside the cold room; 4. the door of the cold room is wide open; 5. a pallet stands on the yellow escape way marking; 6. a stack of boxes leans and is about to fall; 7. an open bag of sugar is spilled on the floor; 8. a ladder leans on the rack without its locking bar. Nobody is in the picture, no letters on anything.", "Nájdi chyby v sklade"),
}
MALOVANE = {
    154: ("detsky-obchodik", 3, [
        ("det-stanok", "a small wooden market stall seen strictly from the front with a red and white striped awning and an EMPTY counter.", "Stánok"),
        ("det-pokladna", "a friendly toy cash register in mint and cream, large round keys without numbers, an empty dark display, its drawer a little open.", "Detská pokladnička"),
        ("det-kosik", "an empty wicker basket seen strictly from the front.", "Košík"),
        ("det-vaha", "a simple toy balance scale with two empty golden pans, exactly in balance.", "Váha"),
        ("det-taska", "an open empty paper shopping bag with a painted red heart.", "Taška"),
        ("det-mince", "three large golden play coins with a smooth empty face.", "Mince"),
    ]),
    155: ("titulky", 3, [
        ("titul-pokladnik", "a cash register with an open drawer, in front of it a loaf of bread, a milk carton without letters and a red apple, a short blank receipt strip.", "Titulok Mladý pokladník"),
        ("cast-pokladna", "a hand scanner pointing at a milk carton without letters, a red light line on it.", "Pokladňa"),
        ("cast-sklad", "a wooden pallet with three brown boxes and a yellow hand pallet truck.", "Sklad"),
        ("cast-predajna", "a short shelf with three rows of colourful boxes and jars without letters.", "Predajňa"),
        ("cast-prijem", "an open brown box with apples and a clipboard with grey lines and a green tick.", "Príjem tovaru"),
        ("cast-inventura", "a clipboard with grey lines and a pencil, beside it three identical jars standing in a row.", "Inventúra"),
    ]),
}
RIADKY = {2: ("Top row", "Bottom row"), 3: ("Top row", "Middle row", "Bottom row")}
BEZ = "No text, letters, numbers, prices, barcodes, arrows, logos, brands, real company colours or designs, watermarks or frames anywhere in the image. Do not imitate the packaging, uniform or shop of any real company. I add names, prices, barcodes and dates later in the app."
FOTO = """ART DIRECTION (identical in the whole set)
- REALISTIC: it must look like a real high-quality product photo taken in a studio, with true materials, true proportions and true colours. The pictures teach students of a retail trade school, so nothing may be childish, cartoon-like, painted or simplified.
- Light: soft large light from the upper left, gentle natural shading, no hard reflections.
- View: slight three-quarter view from a little above, unless the line says something else. A written viewing direction is more important than any other rule.
- People are invented, not similar to any real or famous person, in everyday clothes, natural and respectful. Seen from the waist up unless the line says otherwise."""


def hlavicka(c, subor, vzor, styl):
    return f"IMAGE {c}\nFile name of the image: {subor}\n" + (f"Layout template: {vzor}\n" if vzor else "") + (f"Style reference: {styl}\n" if styl else "")


def harok(c: int, nazov: str, st: int, obr, malovane=False) -> str:
    r = len(obr) // st
    kde = [f"{RIADKY[r][i // st]}, {('1st', '2nd', '3rd', '4th')[i % st]}" for i in range(len(obr))]
    styl = """ART DIRECTION (identical in every picture)
- Medium: hand-painted gouache on smooth paper, as in a high-quality illustrated family book, but SCULPTURAL: every object is modelled with strong light and shade so that it looks solid, round and three-dimensional. Not a photo, not flat vector, not cartoon, no black outlines.
- Colour: fresh, joyful and clearly saturated, but natural. Light: soft daylight from the upper left.""" if malovane else FOTO
    return hlavicka(c, f"{c}-obchod-{nazov}.png", f"rozlozenie/{st}x{r}.png", "ukazky/styl-ikony.png and ukazky/styl-kresby.png" if malovane else "") + f"""
TASK
Create ONE landscape image, 3:2 (1536 x 1024 or larger), PNG with a truly transparent background: a sheet of {len(obr)} separate {"small paintings" if malovane else "realistic product photos"} for a simulation of work in a grocery shop.

LAYOUT
- Exactly {st} columns and {r} rows, evenly spaced. Every picture sits in the middle of its own cell and fills about 75% of it.
- Wide empty transparent space between the pictures. Nothing touches, overlaps or leaves its cell. The beige cells of the template only mark the place and must not appear.

{styl}
- No scenery, no ground, no background shape, no white outline or glow, no cast shadow outside the object.
- The pictures stand on light and on nearly black surfaces. Never use pure white or pure black along the outer contour.

{BEZ}

THE {len(obr)} PICTURES
""" + "\n".join(f"{kde[i]}: {o[1]}" for i, o in enumerate(obr)) + "\n\n(Slovak names of the pictures, for information only, never write them into the image:\n" + "\n".join(f"{i + 1}. {o[2]}" for i, o in enumerate(obr)) + ")\n"


def scena(c: int, nazov: str, zadanie: str, po_slovensky: str) -> str:
    return hlavicka(c, f"{c}-obchod-{nazov}.png", "", "") + f"""
TASK
Create ONE landscape image, 3:2 (1536 x 1024 or larger), a full picture without transparency. It is the background of one screen in a simulation of work in a grocery shop. It is also shown on a large interactive board, so it must be sharp everywhere.

THE PICTURE
{zadanie}

ART DIRECTION
- REALISTIC: it must look like a real photograph of a clean, ordinary European grocery shop, with true materials and proportions. Not a drawing, not a 3D game, not a cartoon.
- Everything in focus from front to back, even bright light, natural colours, straight vertical lines, no people unless the text says so.
- Empty areas that the text names must really be empty.

{BEZ}

(Slovak name, for information only, never write it into the image: {po_slovensky})
"""


VSETKY = sorted([(c, n, harok(c, n, st, o), f"{len(o)} pictures") for c, (n, st, o) in TOVAR.items()]
                + [(c, n, scena(c, n, z, s), "one full picture") for c, (n, z, s) in SCENY.items()]
                + [(c, n, harok(c, n, st, o, True), f"{len(o)} paintings") for c, (n, st, o) in MALOVANE.items()])
POCET = sum(len(o) for _, _, o in [*TOVAR.values(), *MALOVANE.values()])
START = f"""START HERE
==========

You are the photographer and illustrator of a Slovak family and school app. This package is for a new activity, a simulation of work in a grocery shop for students of a retail trade school. It has {len(VSETKY)} images: {len(TOVAR)} sheets of realistic product photos, {len(SCENY)} full realistic scenes and {len(MALOVANE)} painted sheets, together {POCET} single pictures and {len(SCENY)} scenes. I cut the sheets into single pictures afterwards, so the layout must be exact.

Talk to me in Slovak, briefly.

HOW TO WORK
1. Read this file and all files in "prompty".
2. Use your IMAGE GENERATION tool for every image. Never draw with Python, SVG, HTML or any other code, and never make placeholders.
3. For each image use the full text of its prompt file as the image prompt, without shortening it, and give the image tool the layout template and the style pictures named in the file as references. One prompt file = one generated image.
4. Start with 130 and continue in order, without asking anything in between. If you can make only one image in a reply, make it, write just "Hotovo 130" with the right number, and go on when I write "ďalej". If you reach a usage limit, tell me which number is next.
5. Images 130 to 153 are REALISTIC like photographs. Only 154 and 155 are painted.
6. For 151 use the finished image 150 as the reference, so that it is the same shop from the same place.

CHECK EVERY IMAGE BEFORE YOU SHOW IT
- the right number of pictures in the right grid, wide empty space between them, nothing touching;
- no letters, numbers, barcodes, logos or brands on any package, sign, screen or coin;
- empty belts, shelves, screens and labels are really empty;
- sheets have a really transparent background, not white and not a painted checkerboard;
- in 150 and 152 all eight things are there and easy to see.
If something is wrong, make the image again at once instead of explaining it.

FILES
Name the images exactly as in the list below. When all are finished, put the original full-size PNG files into one ZIP called obrazky14-hotove.zip and give me the download. If you cannot do that, tell me and I will download them one by one.

IF I ASK YOU TO REPAIR ONE PICTURE
Generate that single picture alone as a square 1024 x 1024 in the same style on a transparent background and name it after the sheet and position, for example "132-5.png".

LIST OF IMAGES
""" + "\n".join(f"{c}  prompty/{c}-obchod-{n}.txt  ->  {c}-obchod-{n}.png  ({k})" for c, n, _, k in VSETKY) + "\n"


def main() -> None:
    from playwright.sync_api import sync_playwright

    ukazky, kam = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    mena = [o[0] for _, _, obr in [*TOVAR.values(), *MALOVANE.values()] for o in obr]
    assert len(mena) == len(set(mena)), "dva obrázky majú rovnaké meno"
    assert [c for c, *_ in VSETKY] == list(range(130, 156)), "čísla nejdú po sebe"
    with sync_playwright() as p, zipfile.ZipFile(kam, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("START.txt", START)
        for c, n, text, _ in VSETKY:
            z.writestr(f"prompty/{c}-obchod-{n}.txt", text)
        for _, (_, st, obr) in [*TOVAR.items(), *MALOVANE.items()]:
            assert len(obr) == (6 if st == 3 else 12), obr[0]
        b = p.chromium.launch()
        g = b.new_page(viewport={"width": 1536, "height": 1024})
        for st, r in ((3, 2), (4, 3)):
            g.set_content(f"<style>body{{margin:0;background:#fff;display:grid;grid-template-columns:repeat({st},1fr);grid-template-rows:repeat({r},1fr);height:1024px}}div{{margin:13%;background:#f1e9dc;border-radius:18px}}</style>" + "<div></div>" * st * r)
            z.writestr(f"rozlozenie/{st}x{r}.png", g.screenshot())
        b.close()
        for u in ("styl-ikony.png", "styl-kresby.png"):
            z.write(ukazky / u, f"ukazky/{u}")
    print(len(VSETKY), "zadaní,", POCET, "obrázkov a", len(SCENY), "scén,", kam.stat().st_size // 1024, "kB")


if __name__ == "__main__":
    main()
