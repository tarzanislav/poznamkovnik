# SPDX-License-Identifier: MPL-2.0
"""Ďalšie dva balíky pre ChatGPT k cvičnej predajni (rozhodnutie 0032): 15 pracovisko pokladníka, logo, ikony, ľudia, ruky, postupy
a scény (156 až 184), 16 tovar na celú predajňu (185 až 199). Pokračujú v číslovaní po balíku 14 (balik_obchod.py).

Použitie: python3 docs/obrazky/balik/balik_obchod_dalsie.py <15 alebo 16> <priečinok s ukážkami štýlu> <kam.zip>
"""
import pathlib
import sys
import zipfile

from balik_obchod import BEZ, PRAZDNY as P, hlavicka, harok, scena

RIADKY = {2: ("Top row", "Bottom row"), 3: ("Top row", "Middle row", "Bottom row")}
ZNACKA = "deep forest green and warm apricot orange"

# ── Hárky s vlastným štýlom: logo, ikony na klávesy, samotné klávesy ──
LOGO = f"""ART DIRECTION
- Six DIFFERENT proposals of one original symbol for an invented grocery shop. Colours: {ZNACKA} on a transparent background, no other colours.
- Flat, simple, modern shop symbol with clean geometric shapes that is still clear when it is only 24 pixels high and when it is printed on a shop front. No gradients, no shading, no outlines thinner than the main shapes.
- It must be completely original. It must not remind anybody of the symbol, colours or shape of any real shop chain, food brand or app."""
IKONY = """ART DIRECTION (identical in every picture of all icon sheets)
- A professional pictogram for a key on the touch screen of a modern cash register: SOLID WHITE shape on a transparent background. Only white, no grey, no colour, no shading, no gradient.
- Simple bold shapes, all lines equally thick (about 7% of the picture), slightly rounded corners, strictly from the front, perfectly centred, all pictures the same visual size.
- It must be understood at a glance at 40 pixels. Completely original drawing: do not copy the icons of any real cash register, app, bank, card company or operating system.
- Show the white pictures on a transparent background, never on a coloured tile. If your preview needs a background, use none in the file."""
KLAVESY = """ART DIRECTION (identical in every picture)
- A realistic product photo of ONE single blank key cap of a professional shop keyboard, seen EXACTLY from above, perfectly straight, edges parallel to the image: softly rounded corners, a slightly sunken matt top surface with a fine plastic texture, gentle light from the upper left, a darker bevelled edge.
- All square keys have exactly the same size and shape; only the colour changes. The top surface is completely EMPTY.
- No shadow outside the key."""

SPECIALNE = {
    156: ("logo", 3, LOGO, [
        ("logo-kos-list", "a shopping basket seen from the front whose handle is formed by two leaves.", "Košík s listami"),
        ("logo-kos-usmev", "a round basket whose woven rim makes a friendly smile, an apricot half circle rises above it like the sun.", "Košík a slnko"),
        ("logo-klas", "three ears of wheat growing out of a small basket, together forming a shield.", "Klasy"),
        ("logo-d", "a bold letter-free round shape: a green ring open at the top in which an apricot apple with one leaf sits like in a basket.", "Jablko v kruhu"),
        ("logo-taska", "a shopping bag whose front is divided by one curved line into green and apricot, with a small heart-shaped leaf cut out.", "Taška"),
        ("logo-dom", "a small house whose roof is a turned-over basket with a visible weave, an apricot door.", "Domček"),
    ]),
    157: ("ikony-predaj", 4, IKONY, [
        ("ik-hladat", "a magnifying glass over a small box.", "Hľadať tovar"),
        ("ik-mnozstvo", "three equal boxes stacked behind each other with a plus sign.", "Množstvo"),
        ("ik-vaha", "a kitchen scale with a bowl seen from the front.", "Váženie"),
        ("ik-ovocie", "an apple and a carrot crossed.", "Ovocie a zelenina"),
        ("ik-pecivo", "a loaf of bread with three cuts.", "Pečivo"),
        ("ik-storno-polozka", "a receipt strip on which one single line is crossed out with a cross.", "Storno položky"),
        ("ik-storno-nakup", "a shopping basket with a large cross on it.", "Storno nákupu"),
        ("ik-zlava", "a price tag with a percent-like sign made of two dots and a slanted line.", "Zľava"),
        ("ik-zaloha", "a plastic bottle inside two arrows that form a circle.", "Záloha za obal"),
        ("ik-karta-zakaznika", "a plastic card with a heart.", "Karta zákazníka"),
        ("ik-vek", "the head and shoulders of a person beside a plastic card with lines.", "Overenie veku"),
        ("ik-kod-rucne", "a few vertical bars of different width above a small keypad with nine dots.", "Kód ručne"),
    ]),
    158: ("ikony-platba", 4, IKONY, [
        ("ik-medzisucet", "a receipt strip with three lines and a thick double line under them.", "Medzisúčet"),
        ("ik-hotovost", "one banknote with an empty oval in the middle and two coins in front of it.", "Hotovosť"),
        ("ik-karta", "a plain payment card with a chip, without any brand sign.", "Platba kartou"),
        ("ik-bezkontaktne", "a plain card with three curved waves beside it.", "Bezkontaktne"),
        ("ik-qr", "a smartphone with a simple invented pattern of squares on its screen, not a readable code.", "QR platba"),
        ("ik-poukaz", "a gift voucher with a bow.", "Darčekový poukaz"),
        ("ik-stravna", "a plate with a fork and a knife on a plastic card.", "Stravovacia karta"),
        ("ik-vydavok", "an open hand with three coins falling into it.", "Výdavok"),
        ("ik-zasuvka", "an open cash drawer seen from the front with coins.", "Otvoriť zásuvku"),
        ("ik-tlac", "a small printer with a paper strip coming out.", "Tlač dokladu"),
        ("ik-kopia", "two identical receipt strips behind each other.", "Kópia dokladu"),
        ("ik-vratenie", "a box with an arrow bending back to the left above it.", "Vrátenie tovaru"),
    ]),
    159: ("ikony-prevadzka", 4, IKONY, [
        ("ik-prihlasit", "a person with a key.", "Prihlásenie"),
        ("ik-zamknut", "a closed padlock.", "Zamknúť pokladnicu"),
        ("ik-veduci", "a person with a tie and a small star.", "Zavolať vedúceho"),
        ("ik-pozastavit", "a shopping basket with two vertical bars.", "Odložiť nákup"),
        ("ik-vyvolat", "a shopping basket with a triangle pointing to the right.", "Vyvolať nákup"),
        ("ik-vklad", "a coin with an arrow pointing down into a box.", "Vklad do pokladnice"),
        ("ik-odvod", "a coin bag with an arrow pointing up out of a box.", "Odvod tržby"),
        ("ik-uzavierka", "a receipt strip with a small sun and moon above it.", "Denná uzávierka"),
        ("ik-sklad", "a shelf rack with boxes.", "Skladové zásoby"),
        ("ik-prijem", "a truck seen from the side with an arrow pointing into a house.", "Príjem tovaru"),
        ("ik-inventura", "a clipboard with three ticked lines and a pencil.", "Inventúra"),
        ("ik-pomoc", "a speech bubble with a lifebuoy.", "Pomoc"),
    ]),
    160: ("klavesy", 4, KLAVESY, [
        ("kl-svetly", "a light grey square key.", "Svetlý kláves"),
        ("kl-tmavy", "an anthracite square key.", "Tmavý kláves"),
        ("kl-zeleny", "a green square key.", "Zelený kláves"),
        ("kl-cerveny", "a red square key.", "Červený kláves"),
        ("kl-zlty", "a yellow square key.", "Žltý kláves"),
        ("kl-modry", "a blue square key.", "Modrý kláves"),
        ("kl-oranzovy", "an orange square key.", "Oranžový kláves"),
        ("kl-hnedy", "a brown square key.", "Hnedý kláves"),
        ("kl-svetly-siroky", "a light grey key that is exactly twice as WIDE as high.", "Široký svetlý"),
        ("kl-zeleny-vysoky", "a green key that is exactly twice as HIGH as wide.", "Vysoký zelený"),
        ("kl-zamok", "a round metal key lock of a cash register seen exactly from above, without a key.", "Zámok pokladnice"),
        ("kl-kluc", "one small silver cash register key on a plain green tag, seen exactly from above.", "Kľúč"),
    ]),
}

RUKA = "a hand and forearm in a plain dark green sleeve, coming in from the BOTTOM edge of the picture, as the cashier sees their own hand"
CUDZIA = "a hand and forearm in a casual grey sleeve, coming in from the TOP edge of the picture, as the cashier sees the customer's hand"
LUDIA = {
    161: ("ruky-pokladnika", 3, [
        ("ru-skener", f"{RUKA}, holds a black handheld scanner pointing upwards.", "Skenuje"),
        ("ru-tovar", f"{RUKA}, holds a one-litre milk carton without letters by its upper part.", "Podáva tovar"),
        ("ru-mince", f"{RUKA}, open palm with four blank coins.", "Vydáva mince"),
        ("ru-bankovka", f"{RUKA}, holds one sheet of blue play-money paper between thumb and fingers.", "Drží bankovku"),
        ("ru-doklad", f"{RUKA}, holds a blank white receipt strip.", "Podáva doklad"),
        ("ru-klaves", f"{RUKA}, index finger stretched out, just about to press something.", "Stláča kláves"),
    ]),
    162: ("ruky-zakaznika", 3, [
        ("rz-karta", f"{CUDZIA}, holds a plain blue payment card.", "Dáva kartu"),
        ("rz-peniaze", f"{CUDZIA}, holds two sheets of play-money paper, one red and one blue.", "Dáva bankovky"),
        ("rz-mince", f"{CUDZIA}, drops a few blank coins.", "Dáva mince"),
        ("rz-telefon", f"{CUDZIA}, shows a smartphone with a completely dark empty screen.", "Platí telefónom"),
        ("rz-preukaz", f"{CUDZIA}, shows a plain white plastic card with a grey head silhouette and grey lines, clearly NOT a real identity card of any country.", "Ukazuje cvičný preukaz"),
        ("rz-flasa", f"{CUDZIA}, holds an empty clear plastic bottle.", "Vracia fľašu"),
    ]),
    163: ("zakaznici-dalsi", 3, [
        ("zk-senior", "a man of about 78 with a grey cap and a walking stick, polite smile.", "Senior"),
        ("zk-vozik", "a woman of about 35 in a wheelchair, a shopping basket on her lap, calm and confident.", "Zákazníčka na vozíku"),
        ("zk-tehotna", "a pregnant woman of about 30 in a blue dress with a small basket.", "Tehotná zákazníčka"),
        ("zk-student", "a boy of about 14 with a school backpack and a hooded sweatshirt, neutral face.", "Školák"),
        ("zk-turista", "a couple of tourists of about 50 with sun hats and a folded paper map without letters.", "Turisti"),
        ("zk-podnikatel", "a man of about 40 in a grey suit, a phone at his ear, in a hurry.", "Zákazník s telefónom"),
    ]),
    164: ("zakaznici-situacie", 3, [
        ("zs-dieta-place", "a mother of about 33 with a crying child of about 4 at the checkout, a little embarrassed.", "Plačúce dieťa"),
        ("zs-predbieha", "a man of about 30 with one bottle of water pushes past two people who wait in a queue.", "Predbieha v rade"),
        ("zs-zabudol", "an older woman holds out a wallet to us that she found on the floor.", "Nájdená peňaženka"),
        ("zs-zla-cena", "a woman of about 50 points at a blank receipt strip with her finger, doubtful face.", "Nesedí cena"),
        ("zs-pada", "a man of about 60 sits on the floor and holds his knee beside a fallen basket, he is conscious.", "Pád v predajni"),
        ("zs-nepocuje", "a young woman with a hearing aid points to her ear and shows a small notebook with grey lines.", "Nepočujúca zákazníčka"),
    ]),
    165: ("postup-prijem", 3, [
        ("pp-kontrola", "a shop assistant in a dark green vest compares a clipboard with grey lines with boxes on a pallet.", "Porovná s dodacím listom"),
        ("pp-pocita", "the same assistant counts crates with a pointing finger.", "Spočíta kusy"),
        ("pp-teplota", "the same assistant, now with thin gloves, measures a chilled pack with a probe thermometer.", "Zmeria teplotu"),
        ("pp-datum", "a close view: two hands turn a yoghurt tray without letters to look at its lid.", "Skontroluje dátum"),
        ("pp-poskodeny", "the same assistant shows a crushed wet box to a delivery driver in a blue jacket.", "Ukáže poškodený tovar"),
        ("pp-podpis", "the same assistant signs a sheet with grey lines on a clipboard, the driver waits.", "Podpíše prevzatie"),
    ]),
    166: ("postup-dokladanie", 3, [
        ("pd-dopredu", "a shop assistant in a dark green polo shirt pulls older yoghurts to the FRONT edge of a shelf.", "Staršie dopredu"),
        ("pd-dozadu", "the same assistant puts new yoghurts from a tray to the BACK of the shelf.", "Nové dozadu"),
        ("pd-otoci", "the same assistant turns jars so that all empty labels face us in one line.", "Etiketou dopredu"),
        ("pd-cenovka", "the same assistant slides an empty cream strip into a shelf price holder.", "Vymení cenovku"),
        ("pd-utrie", "the same assistant wipes an empty shelf with a cloth.", "Utrie policu"),
        ("pd-vyradi", "the same assistant puts a yoghurt with a bulged lid into a separate red crate.", "Vyradí zlý kus"),
    ]),
    167: ("postup-inventura", 3, [
        ("pi-pocita", "a shop assistant in a dark green polo shirt counts tins on a shelf and holds a handheld data terminal with a dark empty display.", "Spočíta regál"),
        ("pi-zapisuje", "the same assistant writes on a clipboard with grey lines.", "Zapíše stav"),
        ("pi-dvaja", "two assistants count the same shelf, one counts, the other writes.", "Počítajú dvaja"),
        ("pi-porovnava", "a manager in a dark green blazer compares a sheet with grey lines with a dark computer screen.", "Porovná s evidenciou"),
        ("pi-hlada", "an assistant looks behind boxes in a storeroom with a small torch.", "Hľadá chýbajúce"),
        ("pi-podpis", "the manager and the assistant sign a sheet with grey lines on a table.", "Podpíšu súpis"),
    ]),
    168: ("bezpecne-a-nebezpecne", 4, [
        ("bz-dviha-zle", "a worker lifts a heavy box with STRAIGHT legs and a strongly bent round back, seen from the side.", "Zlé dvíhanie"),
        ("bz-dviha-dobre", "the same worker lifts the same box with BENT knees and a straight back, the box close to the body, seen from the side.", "Správne dvíhanie"),
        ("bz-rebrik-zle", "the same worker stands on a swivel chair and reaches for a high shelf.", "Stojí na stoličke"),
        ("bz-rebrik-dobre", "the same worker stands safely on a low step ladder with a handrail.", "Stojí na schodíkoch"),
        ("bz-noz-zle", "two bare hands cut a box open TOWARDS the body with an open blade, nobody is hurt.", "Reže k sebe"),
        ("bz-noz-dobre", "two gloved hands cut a box open AWAY from the body with a yellow safety cutter.", "Reže od seba"),
        ("bz-vozik-zle", "a worker pulls a pallet truck stacked so high that nothing can be seen over it.", "Privysoký náklad"),
        ("bz-vozik-dobre", "the same worker moves a pallet truck with a low load wrapped in film, looking ahead.", "Nízky náklad"),
        ("bz-podlaha-zle", "a puddle on a shop floor without any warning.", "Mokrá podlaha bez upozornenia"),
        ("bz-podlaha-dobre", "the same puddle with a blank yellow folding stand and a mop beside it.", "Upozornenie na podlahe"),
        ("bz-vychod-zle", "a green emergency door blocked by stacked boxes, no letters.", "Zastavaný východ"),
        ("bz-vychod-dobre", "the same green emergency door completely free.", "Voľný východ"),
    ]),
    169: ("hygiena", 4, [
        ("hy-ruky", "two hands washing under running water with a lot of soap foam.", "Umývanie rúk"),
        ("hy-utierka", "two clean hands drying with a white paper towel.", "Osušenie"),
        ("hy-dezinfekcia", "a wall dispenser without letters gives a drop of gel onto a palm.", "Dezinfekcia"),
        ("hy-rukavice", "a hand putting on a thin blue disposable glove.", "Jednorazové rukavice"),
        ("hy-ciapka", "a white work cap and a folded dark green apron.", "Čiapka a zástera"),
        ("hy-vlasy", "a shop assistant ties her long hair back.", "Zopnuté vlasy"),
        ("hy-prsten", "a ring, a bracelet and a watch lying in a small bowl.", "Odložené šperky"),
        ("hy-rana", "a finger with a clean blue plaster.", "Prelepená ranka"),
        ("hy-dosky", "three cutting boards, one red, one green, one yellow, standing in a rack.", "Farebné dosky"),
        ("hy-krajac", "a clean stainless steel slicing machine, blade guard closed.", "Krájač"),
        ("hy-odpad", "a closed pedal bin with a brown lid.", "Bioodpad"),
        ("hy-zaznam", "a clipboard with a grid of grey lines hanging beside a round fridge thermometer without numbers.", "Záznam teplôt"),
    ]),
    170: ("zariadenie-predajne", 4, [
        ("zp-regal", "one free-standing white metal shop shelf with five empty shelves.", "Regál"),
        ("zp-chladnicka", "one tall refrigerated cabinet with a glass door, empty, lit inside.", "Chladnička"),
        ("zp-mraziaca-vana", "one chest freezer with sliding glass lids, empty.", "Mraziaca vaňa"),
        ("zp-obsluzny-pult", "one curved glass service counter for meat and cheese, empty.", "Obslužný pult"),
        ("zp-pecivo", "one wooden bread cabinet with clear flaps and tongs on a chain.", "Box na pečivo"),
        ("zp-samoobsluha", "one self-checkout terminal with a dark empty screen, a scanner and a bagging area.", "Samoobslužná pokladňa"),
        ("zp-zalohomat", "one machine for returning empty bottles with a round opening and a dark empty display.", "Zálohomat"),
        ("zp-ostrovcek", "one low wooden promotion table with an empty cream sign holder.", "Akciový ostrovček"),
        ("zp-noviny", "one newspaper rack with folded papers showing only grey lines.", "Stojan na noviny"),
        ("zp-krajac-chlieb", "one bread slicing machine with a closed cover.", "Krájač na chlieb"),
        ("zp-trezor", "one small grey floor safe with a round handle, closed.", "Trezor"),
        ("zp-kamera", "one small white dome security camera.", "Kamera"),
    ]),
    171: ("zariadenie-skladu", 4, [
        ("zs-terminal", "one rugged handheld data terminal with a dark empty display and grey keys without signs.", "Skladový terminál"),
        ("zs-etiketovac", "one handheld price label gun in blue with a blank white label coming out.", "Etiketovacie kliešte"),
        ("zs-tlaciaren", "one small label printer with a roll of blank labels.", "Tlačiareň štítkov"),
        ("zs-rebrik", "one aluminium step ladder with four steps and a handrail.", "Schodíky"),
        ("zs-folia", "one roll of clear stretch film on a handle.", "Strečová fólia"),
        ("zs-paska", "one packing tape dispenser with brown tape.", "Lepiaca páska"),
        ("zs-lis", "one upright baling press for cardboard with a bale of flattened boxes.", "Lis na kartón"),
        ("zs-prepravky", "a stack of four empty grey folding crates.", "Prepravky"),
        ("zs-vozik-elektricky", "one electric pallet truck seen from the side.", "Elektrický vozík"),
        ("zs-topanky", "one pair of black safety shoes.", "Pracovná obuv"),
        ("zs-vesta", "one yellow reflective vest without letters.", "Reflexná vesta"),
        ("zs-lekarnicka", "one white first aid cabinet with a plain green cross shape.", "Lekárnička"),
    ]),
    172: ("obchodne-balenia", 4, [
        ("ob-mlieko", "a cardboard tray with twelve identical milk cartons wrapped in clear film, blank labels.", "Mlieko 12 ks"),
        ("ob-voda", "a shrink-wrapped pack of six 1.5-litre water bottles with a carrying strap, blank labels.", "Voda 6 ks"),
        ("ob-pivo", "a red beer crate full of twenty brown bottles with blank labels.", "Pivo 20 ks"),
        ("ob-konzervy", "a cardboard tray with twelve identical food tins in film, blank labels.", "Konzervy 12 ks"),
        ("ob-jogurty", "a cardboard tray with twenty small yoghurt cups with silver lids, blank.", "Jogurty 20 ks"),
        ("ob-banany", "an open brown banana box full of bananas.", "Kartón banánov"),
        ("ob-jablka", "a wooden crate full of red apples.", "Debnička jabĺk"),
        ("ob-zemiaky", "a brown net sack full of potatoes.", "Vrece zemiakov"),
        ("ob-muka", "a paper pack of ten bags of flour, one corner open, blank.", "Múka 10 ks"),
        ("ob-cokolada", "an open display box with twenty chocolate bars in violet paper, blank.", "Čokolády 20 ks"),
        ("ob-maso", "a white insulated box with a lid, cold packs and wrapped meat trays inside.", "Chladený box mäsa"),
        ("ob-mrazene", "a white carton with frost on its edges, closed with clear tape.", "Mrazený kartón"),
    ]),
    184: ("deti-tovar", 4, [
        ("dt-chlieb", "a round smiling-brown loaf of bread without a face.", "Chlebík"),
        ("dt-mlieko", "a small milk bottle with a red cap.", "Mlieko"),
        ("dt-syr", "a triangle of yellow cheese with holes.", "Syr"),
        ("dt-vajicko", "one brown egg in a blue egg cup.", "Vajíčko"),
        ("dt-mrkva", "one carrot with green leaves.", "Mrkva"),
        ("dt-paradajka", "one round red tomato.", "Paradajka"),
        ("dt-kolac", "a slice of cake with a strawberry.", "Koláčik"),
        ("dt-rybka", "one silver-blue fish on a small plate.", "Rybka"),
        ("dt-dzus", "a small juice carton with a straw, without letters.", "Džúsik"),
        ("dt-med", "a pot of honey with a wooden dipper.", "Medík"),
        ("dt-zmrzlina", "an ice cream cone with two scoops.", "Zmrzlina"),
        ("dt-kvety", "a small bunch of daisies.", "Kvietky"),
    ]),
}

SCENY = {
    173: ("pokladna-zakaznik", "A supermarket checkout seen from the CUSTOMER'S side at eye height, wide angle: an empty black belt runs away from us, behind it a tilted cash register screen seen from the back, a payment terminal on a stand towards us with a dark empty display, a small customer display turned to us that is dark and empty. Nobody is in the picture.", "Pokladňa očami zákazníka"),
    174: ("pokladna-monitor", "The register workstation strictly from the front, perfectly straight, filling the whole image: one large flat touch monitor with a thin anthracite frame whose screen is completely DARK and EMPTY and takes the left two thirds of the image; on the right of it a receipt printer above and an empty dark panel for a keyboard below. Even soft light, no reflections on the screen, no perspective. The app draws the screen and the keys.", "Pokladničný monitor spredu"),
    175: ("samoobsluzne", "A self-checkout area with four terminals with dark empty screens, a low glass gate, one empty counter for an assistant. Nobody is in the picture.", "Samoobslužné pokladne"),
    176: ("regal-plny", "One supermarket shelf unit strictly from the front, perfectly straight, filling the whole image: five shelves completely FULL of colourful food packages in neat rows, every package blank without letters, every price strip empty.", "Plný regál"),
    177: ("regal-neporiadok", "EXACTLY the same kind of shelf unit strictly from the front, filling the whole image, but in DISORDER: big gaps, packages lying on their side, some turned backwards, one shelf almost empty, one opened package with spilled rice, one price strip missing. All packages blank without letters.", "Neporiadok v regáli"),
    178: ("obsluzny-pult", "A service counter for meat, sausages and cheese seen from the customer's side: full glass display with trays, a scale with a dark empty display, a slicing machine behind it, hooks with utensils. All signs are empty cream cards. Nobody is in the picture.", "Obslužný pult"),
    179: ("chladeny-sklad", "The inside of a cold room of a grocery shop: metal racks on both sides with crates of milk products on the left and wrapped meat on separate racks on the right, a round thermometer without numbers, a wet-looking clean floor, cool light. All packaging is blank.", "Chladený sklad"),
    180: ("mraziaci-sklad", "The inside of a freezer room: metal racks with white cartons with frost, a plastic strip curtain at the door, cold blue light, thin mist near the floor. All packaging is blank.", "Mraziaci sklad"),
    181: ("kancelaria", "The small office of a shop manager: a desk with a dark empty computer screen, a grey floor safe, a counting machine for coins, folders without letters on a shelf, a pin board with blank sheets. Nobody is in the picture.", "Kancelária vedúcej"),
    182: ("predajna-zvonku", "A modern single-storey grocery shop in a small European town seen from the street in the morning: large windows, sliding glass door, bicycle stand, a few trees, a completely EMPTY long dark green sign board above the entrance. Nobody is in the picture.", "Predajňa zvonku"),
    183: ("rampa-zvonku", "The back of the same shop: an unloading ramp, a white truck without letters with its tail lift down, two pallets wrapped in clear film and a yellow pallet truck on the ramp, morning light. Nobody is in the picture.", "Vykládka"),
}

TOVAR = {
    185: ("pecivo-2", [
        ("kaiserka", "two golden kaiser rolls with a star-shaped top, one with poppy seeds.", "Kaiserka"),
        ("rozok-celozrnny", "one dark wholegrain bread roll with seeds.", "Celozrnný rožok"),
        ("chlieb-krajany", f"one sliced wheat-rye loaf in a clear bag, {P}.", "Krájaný chlieb"),
        ("vianocka", "one braided sweet loaf with almonds.", "Vianočka"),
        ("croissant", "one buttery croissant.", "Croissant"),
        ("siska", "two round jam doughnuts with icing sugar.", "Šišky"),
        ("kolac-tvarohovy", "one round sweet pastry with curd cheese filling.", "Tvarohový koláč"),
        ("strudla", "one apple strudel cut at one end.", "Štrúdľa"),
        ("pagac", "three small savoury scones with a cross pattern.", "Pagáče"),
        ("tortilla", f"one flat pack of wheat tortillas in clear film, {P}.", "Tortilly"),
        ("bezlepkovy-chlieb", f"one small sliced loaf in a clear bag with a light green band, {P}.", "Bezlepkový chlieb"),
        ("knackebrot", f"one box of crisp bread, brown and cream, {P}.", "Chrumkavý chlieb"),
    ]),
    186: ("mliecne-2", [
        ("kefir", f"one half-litre plastic bottle of kefir, white and green, {P}.", "Kefír"),
        ("acidko", f"one half-litre carton of acidophilus milk, white and pink, {P}.", "Acidofilné mlieko"),
        ("bryndza", f"one round plastic tub of soft white sheep cheese, {P}.", "Bryndza"),
        ("parenica", "one rolled smoked steamed cheese in the shape of a snail, two rolls joined, golden brown.", "Parenica"),
        ("mozzarella", f"one clear pouch with a white mozzarella ball in liquid, {P}.", "Mozzarella"),
        ("taveny-syr", f"one round flat box of processed cheese triangles, one triangle in foil beside it, {P}.", "Tavený syr"),
        ("eidam-platky", f"one flat pack of sliced yellow cheese with a red edge, {P}.", "Eidam plátky"),
        ("slahacka", f"one small carton of whipping cream, white and blue, {P}.", "Šľahačka"),
        ("puding", f"one cup of chocolate pudding with cream visible through a clear wall, {P}.", "Puding"),
        ("cottage", f"one plastic cup of cottage cheese, {P}.", "Cottage"),
        ("bezlaktozove", f"one 1-litre milk carton in violet and white, {P}.", "Bezlaktózové mlieko"),
        ("ovseny-napoj", f"one 1-litre carton of oat drink, beige and green, {P}.", "Ovsený nápoj"),
    ]),
    187: ("ovocie-zelenina-2", [
        ("hrusky", "three yellow-green pears.", "Hrušky"),
        ("broskyne", "three peaches.", "Broskyne"),
        ("slivky", "six dark blue plums.", "Slivky"),
        ("jahody", "one clear plastic punnet of strawberries.", "Jahody"),
        ("kivi", "three kiwi fruits, one cut in half.", "Kivi"),
        ("melon", "one whole watermelon.", "Melón"),
        ("mandarinky", "five mandarins, one with a green leaf.", "Mandarínky"),
        ("kapusta", "one white cabbage head.", "Kapusta"),
        ("karfiol", "one cauliflower with green leaves.", "Karfiol"),
        ("brokolica", "one broccoli.", "Brokolica"),
        ("cesnak", "three garlic bulbs.", "Cesnak"),
        ("sampinony", "one blue cardboard punnet with white mushrooms under clear film.", "Šampiňóny"),
    ]),
    188: ("zelenina-3", [
        ("petrzlen", "three parsley roots with green tops.", "Petržlen"),
        ("zeler", "one celeriac root.", "Zeler"),
        ("kalerab", "two pale green kohlrabi with leaves.", "Kaleráb"),
        ("redkovka", "one bunch of red radishes.", "Reďkovka"),
        ("cuketa", "one green courgette.", "Cuketa"),
        ("baklazan", "one aubergine.", "Baklažán"),
        ("por", "one leek.", "Pór"),
        ("cvikla", "three beetroots.", "Cvikla"),
        ("avokado", "two avocados, one cut in half.", "Avokádo"),
        ("bylinky", "one basil plant in a small brown pot.", "Bazalka v kvetináči"),
        ("zazvor", "one piece of ginger root.", "Zázvor"),
        ("balena-salat", f"one clear bag of mixed cut salad leaves, {P}.", "Balený šalát"),
    ]),
    189: ("trvanlive-2", [
        ("ocot", f"one 1-litre clear bottle of vinegar with a red cap, {P}.", "Ocot"),
        ("horcica", f"one glass jar of yellow mustard, {P}.", "Horčica"),
        ("kecup", f"one red upside-down squeeze bottle of ketchup, {P}.", "Kečup"),
        ("majoneza", f"one glass jar of mayonnaise with a yellow lid, {P}.", "Majonéza"),
        ("dzem", f"one glass jar of red strawberry jam, {P}.", "Džem"),
        ("struhanka", f"one bag of breadcrumbs, {P}.", "Strúhanka"),
        ("krupica", f"one paper bag of semolina, yellow and white, {P}.", "Krupica"),
        ("vlocky", f"one paper bag of oat flakes with a small window, {P}.", "Ovsené vločky"),
        ("fazula", f"one clear bag of dry spotted beans, {P}.", "Fazuľa"),
        ("sosovica", f"one clear bag of green lentils, {P}.", "Šošovica"),
        ("prasok-do-peciva", f"three small paper sachets of baking powder side by side, {P}.", "Prášok do pečiva"),
        ("vanilkovy-cukor", f"three small yellow paper sachets of vanilla sugar side by side, {P}.", "Vanilkový cukor"),
    ]),
    190: ("trvanlive-3", [
        ("uhorky", f"one tall glass jar of pickled gherkins, {P}.", "Kyslé uhorky"),
        ("kukurica", f"one tin of sweet corn with a yellow band, {P}.", "Kukurica"),
        ("tuniak", f"one flat round tin of tuna with a blue band, {P}.", "Tuniak"),
        ("pasteta", f"one small oval tin of liver spread with a red band, {P}.", "Paštéta"),
        ("olivy", f"one small glass jar of green olives, {P}.", "Olivy"),
        ("polievka", f"one flat paper sachet of instant soup, green, {P}.", "Polievka vo vrecku"),
        ("bujon", f"one small box of stock cubes, one cube in foil beside it, {P}.", "Bujón"),
        ("paprika-mleta", f"one small paper sachet of ground red paprika, {P}.", "Mletá paprika"),
        ("cierne-korenie", f"one small glass shaker of black pepper, {P}.", "Čierne korenie"),
        ("mak", f"one small bag of ground poppy seeds, {P}.", "Mletý mak"),
        ("orechy", f"one clear bag of walnut halves, {P}.", "Vlašské orechy"),
        ("hrozienka", f"one clear bag of raisins, {P}.", "Hrozienka"),
    ]),
    191: ("sladke-slane-2", [
        ("oblatka", f"one wafer bar in red and yellow foil, {P}.", "Oblátka"),
        ("tycinka", f"one chocolate bar in brown foil, {P}.", "Čokoládová tyčinka"),
        ("musli-tycinka", f"one cereal bar in green foil with a small window, {P}.", "Müsli tyčinka"),
        ("bonboniera", f"one flat gift box of chocolates with a gold ribbon, {P}.", "Bonboniéra"),
        ("zuvacky", f"one small box of chewing gum pellets, {P}.", "Žuvačky"),
        ("lizanka", "two lollipops, one red and one yellow, in clear film.", "Lízanky"),
        ("zele", f"one bag of colourful fruit jelly sweets with a window, {P}.", "Želé cukríky"),
        ("pernik", "one iced gingerbread heart with white decorations without letters.", "Perník"),
        ("arasidy", f"one bag of salted peanuts, {P}.", "Arašidy"),
        ("slane-tycinky", f"one box of thin pretzel sticks with a window, {P}.", "Slané tyčinky"),
        ("krekry", f"one box of salted crackers, {P}.", "Krekry"),
        ("popcorn", f"one flat bag of microwave popcorn, {P}.", "Popcorn"),
    ]),
    192: ("napoje-2", [
        ("voda-mala", f"one half-litre clear bottle of still water with a green cap, {P}.", "Nesýtená voda 0,5 l"),
        ("sirup", f"one glass bottle of red raspberry syrup, {P}.", "Sirup"),
        ("ladovy-caj", f"one 1.5-litre bottle of peach iced tea, {P}.", "Ľadový čaj"),
        ("kolovy-napoj", f"one 1.5-litre bottle of dark cola drink with a dark cap, {P}.", "Kolový nápoj"),
        ("tonik", f"one 1-litre clear bottle of tonic water with a yellow cap, {P}.", "Tonik"),
        ("nealko-pivo", "one 0.5 l blue and silver aluminium can without any letters.", "Nealkoholické pivo"),
        ("vino-biele", f"one clear glass bottle of white wine, {P}.", "Biele víno"),
        ("sekt", f"one green bottle of sparkling wine with a gold foil neck, {P}.", "Šumivé víno"),
        ("rum", f"one half-litre clear bottle of amber spirit with a red cap, {P}.", "Lieh 40 %"),
        ("liker", f"one dark brown half-litre bottle of herbal liqueur, {P}.", "Bylinný likér"),
        ("cider", f"one clear 0.3-litre bottle of apple cider, {P}.", "Cider"),
        ("detsky-napoj", f"one small bottle of fruit drink with a sports cap, orange, {P}.", "Detský nápoj"),
    ]),
    193: ("maso-2", [
        ("kare", "one black tray with two slices of raw pork loin under clear film, an empty cream label.", "Bravčové karé"),
        ("hovadzie", "one black tray with a piece of raw beef under clear film, an empty cream label.", "Hovädzie mäso"),
        ("stehna", "one black tray with four raw chicken thighs under clear film, an empty cream label.", "Kuracie stehná"),
        ("cele-kura", "one whole raw chicken in a clear bag with an empty cream label.", "Celé kura"),
        ("slanina", "one piece of smoked bacon with rind, tied with string.", "Slanina"),
        ("salama", "one dry salami with a few slices cut off.", "Saláma"),
        ("spekacky", "a string of six short thick sausages.", "Špekáčky"),
        ("tlacenka", "one round slice of brawn on white paper.", "Tlačenka"),
        ("losos", "one black tray with a raw salmon fillet under clear film, an empty cream label.", "Losos"),
        ("pstruh", "one whole fresh trout on white paper.", "Pstruh"),
        ("tofu", f"one vacuum pack of white tofu, {P}.", "Tofu"),
        ("sunka-krajana", "a small pile of sliced ham on white paper.", "Krájaná šunka"),
    ]),
    194: ("mrazene-2", [
        ("rybie-prsty", f"one frozen box of fish fingers, light frost, {P}.", "Rybie prsty"),
        ("nugety", f"one frozen bag of chicken nuggets, light frost, {P}.", "Kuracie nugety"),
        ("spenat", f"one frozen flat box of spinach, green, light frost, {P}.", "Mrazený špenát"),
        ("lesne-ovocie", f"one frozen bag of forest fruit with a window, light frost, {P}.", "Lesné ovocie"),
        ("pirohy", f"one frozen bag of half-moon dumplings with a window, light frost, {P}.", "Pirohy"),
        ("knedla", f"one long steamed dumpling in clear film, {P}.", "Knedľa"),
        ("listkove-cesto", f"one roll of puff pastry in a blue pack, {P}.", "Lístkové cesto"),
        ("nanuk", f"one ice cream bar on a stick in foil, {P}.", "Nanuk"),
        ("kornutok", f"one ice cream cone in a paper sleeve, {P}.", "Kornútok"),
        ("hrasok", f"one frozen bag of green peas with a window, light frost, {P}.", "Mrazený hrášok"),
        ("bagetky", f"one frozen bag of garlic baguettes, light frost, {P}.", "Cesnakové bagetky"),
        ("lad", f"one clear bag of ice cubes, {P}.", "Ľad"),
    ]),
    195: ("drogeria-2", [
        ("kefka", f"one green and white toothbrush in a clear pack, {P}.", "Zubná kefka"),
        ("dezodorant", f"one tall white spray can with a blue cap, {P}.", "Dezodorant"),
        ("sprchovy-gel", f"one blue bottle of shower gel, {P}.", "Sprchový gél"),
        ("vreckovky", f"one pack of ten small packets of paper tissues, {P}.", "Papierové vreckovky"),
        ("utierky", f"two rolls of kitchen paper in clear film, {P}.", "Kuchynské utierky"),
        ("vlozky", f"one soft pack of sanitary towels, violet, {P}.", "Hygienické vložky"),
        ("vata", f"one clear bag of round cotton pads, {P}.", "Odličovacie tampóny"),
        ("holiace", f"one clear pack with three disposable razors, {P}.", "Holiace strojčeky"),
        ("krem", f"one flat round blue tin of skin cream, {P}.", "Krém"),
        ("avivaz", f"one large pink bottle of fabric softener, {P}.", "Aviváž"),
        ("wc-cistic", f"one angled-neck bottle of toilet cleaner, blue, {P}.", "Čistič WC"),
        ("tablety", f"one bag of dishwasher tablets with a window, {P}.", "Tablety do umývačky"),
    ]),
    196: ("domacnost", [
        ("vrecia", f"one roll of black waste bags with a paper band, {P}.", "Vrecia na odpad"),
        ("hubky", f"one pack of five yellow and green kitchen sponges, {P}.", "Hubky"),
        ("alobal", f"one long box of aluminium foil, {P}.", "Alobal"),
        ("papier-na-pecenie", f"one long box of baking paper, {P}.", "Papier na pečenie"),
        ("sviecky", f"one clear bag of tea lights, {P}.", "Čajové sviečky"),
        ("zapalky", f"one small box of matches, {P}.", "Zápalky"),
        ("ziarovka", f"one LED bulb beside its small box, {P}.", "Žiarovka"),
        ("zosit", "one school exercise book with a plain blue cover.", "Zošit"),
        ("pero", "two blue ballpoint pens.", "Perá"),
        ("krmivo-pes", f"one large bag of dry dog food, {P}.", "Krmivo pre psov"),
        ("stelivo", f"one bag of cat litter, {P}.", "Stelivo"),
        ("kytica", "one small bunch of tulips in clear film.", "Kytica"),
    ]),
    197: ("deti-a-dieta", [
        ("vyziva", f"one small glass jar of orange baby food, {P}.", "Detská výživa"),
        ("dojcenske", f"one tin of infant milk powder, light blue, {P}.", "Dojčenské mlieko"),
        ("obrusky", f"one pack of wet wipes, {P}.", "Vlhčené obrúsky"),
        ("kasa", f"one box of baby porridge, {P}.", "Detská kaša"),
        ("bezlepkove-cestoviny", f"one box of pasta with a light green band and a window, {P}.", "Bezlepkové cestoviny"),
        ("sladidlo", f"one small dispenser of sweetener tablets, {P}.", "Sladidlo"),
        ("protein", f"one protein bar in silver foil, {P}.", "Proteínová tyčinka"),
        ("vitaminy", f"one tube of effervescent vitamin tablets, {P}.", "Šumivé vitamíny"),
        ("caj-bylinkovy", f"one box of herbal tea with a camomile flower picture, {P}.", "Bylinkový čaj"),
        ("pohladnica", "one birthday card with a painted cake and balloons, no letters.", "Blahoželanie"),
        ("darcekova-taska", "one small red gift bag with a ribbon.", "Darčeková taška"),
        ("poukaz", "one plain green plastic gift card with a printed ribbon, no letters.", "Darčeková karta"),
    ]),
    198: ("sezonne", [
        ("kapor", "one whole carp on ice.", "Kapor"),
        ("kapusta-kysla", f"one plastic bag of sauerkraut, {P}.", "Kyslá kapusta"),
        ("salonky", f"one clear bag of wrapped Christmas fondant sweets, {P}.", "Salónky"),
        ("oblatky", f"one pack of thin round Christmas wafers, {P}.", "Vianočné oblátky"),
        ("zajac", "one hollow chocolate bunny in gold foil, plain invented design without a bell, ribbon or letters.", "Čokoládový zajac"),
        ("farby-na-vajicka", f"one flat box of egg dyes with painted eggs, {P}.", "Farby na vajíčka"),
        ("tekvica", "one round orange pumpkin.", "Tekvica"),
        ("kahanec", "one red glass grave candle with a gold lid.", "Kahanec"),
        ("grilovacie-uhlie", f"one paper bag of charcoal, {P}.", "Grilovacie uhlie"),
        ("grilovacia-zmes", "one black tray with raw marinated pork slices under clear film, an empty cream label.", "Mäso na gril"),
        ("prskavky", f"one flat pack of sparklers, {P}.", "Prskavky"),
        ("opalovaci-krem", f"one orange tube of sun cream, {P}.", "Opaľovací krém"),
    ]),
    199: ("obaly-a-vratne", [
        ("fl-plast", "one EMPTY clear plastic bottle with its cap on, not crushed.", "Prázdna plastová fľaša"),
        ("fl-plast-stlacena", "one CRUSHED empty plastic bottle.", "Stlačená fľaša"),
        ("fl-plechovka", "one EMPTY red drink can, opened, not crushed.", "Prázdna plechovka"),
        ("fl-plechovka-stlacena", "one CRUSHED drink can.", "Stlačená plechovka"),
        ("fl-pivo", "one EMPTY brown half-litre beer bottle without a label.", "Prázdna pivová fľaša"),
        ("fl-pivo-rozbita", "one brown beer bottle with a BROKEN neck.", "Rozbitá fľaša"),
        ("fl-vino", "one EMPTY green wine bottle.", "Prázdna fľaša od vína"),
        ("fl-prepravka", "one EMPTY red beer crate.", "Prázdna prepravka"),
        ("fl-karton", "two flattened brown boxes.", "Stlačené kartóny"),
        ("fl-folia", "a bundle of used clear film.", "Použitá fólia"),
        ("fl-europaleta", "one EMPTY wooden pallet.", "Prázdna paleta"),
        ("fl-taska-plast", "one thin white plastic carrier bag without letters.", "Plastová taška"),
    ]),
}


def specialny(c: int, nazov: str, st: int, styl: str, obr) -> str:
    r = len(obr) // st
    kde = [f"{RIADKY[r][i // st]}, {('1st', '2nd', '3rd', '4th')[i % st]}" for i in range(len(obr))]
    return hlavicka(c, f"{c}-obchod-{nazov}.png", f"rozlozenie/{st}x{r}.png", "") + f"""
TASK
Create ONE landscape image, 3:2 (1536 x 1024 or larger), PNG with a truly transparent background: a sheet of {len(obr)} separate pictures for a simulation of work in a grocery shop.

LAYOUT
- Exactly {st} columns and {r} rows, evenly spaced. Every picture sits in the middle of its own cell and fills about 70% of it.
- Wide empty transparent space between the pictures. Nothing touches, overlaps or leaves its cell. The beige cells of the template only mark the place and must not appear.

{styl}

{BEZ}

THE {len(obr)} PICTURES
""" + "\n".join(f"{kde[i]}: {o[1]}" for i, o in enumerate(obr)) + "\n\n(Slovak names of the pictures, for information only, never write them into the image:\n" + "\n".join(f"{i + 1}. {o[2]}" for i, o in enumerate(obr)) + ")\n"


BALIKY = {
    15: dict(
        zadania=sorted([(c, n, specialny(c, n, st, styl, o), len(o)) for c, (n, st, styl, o) in SPECIALNE.items()]
                       + [(c, n, harok(c, n, st, o, c == 184), len(o)) for c, (n, st, o) in LUDIA.items()]
                       + [(c, n, scena(c, n, z, s), 0) for c, (n, z, s) in SCENY.items()]),
        obrazky=[o for _, _, _, o in SPECIALNE.values()] + [o for _, _, o in LUDIA.values()],
        co="the workplace of the cashier: the symbol of our invented shop, icons and keys for the cash register, hands, customers, work procedures, equipment and scenes",
        zvlast=f"""5. Most images are REALISTIC like photographs. Exceptions: 156 to 159 are flat symbols and icons, 184 is painted for small children (use the style pictures).
6. Our shop is invented. Its colours are {ZNACKA}; the staff wear plain dark green. Nothing may look like a real shop chain, cash register maker or payment brand.
7. In 165, 166, 167 and 168 the same person, the same box and the same place appear in several pictures: keep them identical inside one sheet.
8. For 177 use the finished image 176 as the reference, for 183 the finished image 182.
9. After image 156 stop and ask me which of the six symbols I like, then continue with 157 without waiting for anything else.""",
    ),
    16: dict(
        zadania=[(c, n, harok(c, n, 4, o), len(o)) for c, (n, o) in TOVAR.items()],
        obrazky=[o for _, o in TOVAR.values()],
        co="goods for the whole shop",
        zvlast="""5. All images are REALISTIC like product photographs and must look as if they came from the same photo studio as the sheets 130 to 135: the same light, the same camera angle, the same empty cream label areas.""",
    ),
}


def start(cislo: int) -> str:
    b = BALIKY[cislo]
    zadania = b["zadania"]
    prvy, kusov, scen = zadania[0][0], sum(k for *_, k in zadania), sum(1 for *_, k in zadania if k == 0)
    return f"""START HERE
==========

You are the photographer and illustrator of a Slovak family and school app. This is package {cislo} for a simulation of work in a grocery shop for students of a retail trade school. It contains {b['co']}. It has {len(zadania)} images: {len(zadania) - scen} sheets with {kusov} single pictures{f" and {scen} full scenes" if scen else ""}. I cut the sheets into single pictures afterwards, so the layout must be exact.

Talk to me in Slovak, briefly.

HOW TO WORK
1. Read this file and all files in "prompty".
2. Use your IMAGE GENERATION tool for every image. Never draw with Python, SVG, HTML or any other code, and never make placeholders.
3. For each image use the full text of its prompt file as the image prompt, without shortening it, and give the image tool the layout template and the style pictures named in the file as references. One prompt file = one generated image.
4. Start with {prvy} and continue in order, without asking anything in between. If you can make only one image in a reply, make it, write just "Hotovo {prvy}" with the right number, and go on when I write "ďalej". If you reach a usage limit, tell me which number is next.
{b['zvlast']}

CHECK EVERY IMAGE BEFORE YOU SHOW IT
- the right number of pictures in the right grid, wide empty space between them, nothing touching;
- no letters, numbers, barcodes, logos or brands on any package, sign, screen, key or coin;
- screens, labels, shelves and signs that should be empty are really empty;
- sheets have a really transparent background, not white and not a painted checkerboard;
- hands have five fingers and hold things naturally.
If something is wrong, make the image again at once instead of explaining it.

FILES
Name the images exactly as in the list below. When all are finished, put the original full-size PNG files into one ZIP called obrazky{cislo}-hotove.zip and give me the download. If you cannot do that, tell me and I will download them one by one.

IF I ASK YOU TO REPAIR ONE PICTURE
Generate that single picture alone as a square 1024 x 1024 in the same style on a transparent background and name it after the sheet and position, for example "{prvy + 1}-5.png".

LIST OF IMAGES
""" + "\n".join(f"{c}  prompty/{c}-obchod-{n}.txt  ->  {c}-obchod-{n}.png  ({f'{k} pictures' if k else 'one full picture'})" for c, n, _, k in zadania) + "\n"


def main() -> None:
    from playwright.sync_api import sync_playwright

    from balik_obchod import MALOVANE, TOVAR as PRVY

    cislo, ukazky, kam = int(sys.argv[1]), pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3])
    vsetky = [c for b in BALIKY.values() for c, *_ in b["zadania"]]
    assert sorted(vsetky) == list(range(156, 200)), "čísla nejdú po sebe"
    mena = [o[0] for b in BALIKY.values() for obr in b["obrazky"] for o in obr] + [o[0] for _, _, obr in [*PRVY.values(), *MALOVANE.values()] for o in obr]
    dvojite = {m for m in mena if mena.count(m) > 1}
    assert not dvojite, f"rovnaké mená: {dvojite}"
    assert all(len(o) in (6, 12) for b in BALIKY.values() for o in b["obrazky"])
    zadania = BALIKY[cislo]["zadania"]
    with sync_playwright() as p, zipfile.ZipFile(kam, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("START.txt", start(cislo))
        for c, n, text, _ in zadania:
            z.writestr(f"prompty/{c}-obchod-{n}.txt", text)
        b = p.chromium.launch()
        g = b.new_page(viewport={"width": 1536, "height": 1024})
        for st, r in ((3, 2), (4, 3)):
            g.set_content(f"<style>body{{margin:0;background:#fff;display:grid;grid-template-columns:repeat({st},1fr);grid-template-rows:repeat({r},1fr);height:1024px}}div{{margin:13%;background:#f1e9dc;border-radius:18px}}</style>" + "<div></div>" * st * r)
            z.writestr(f"rozlozenie/{st}x{r}.png", g.screenshot())
        b.close()
        if cislo == 15:
            for u in ("styl-ikony.png", "styl-kresby.png"):
                z.write(ukazky / u, f"ukazky/{u}")
    print(f"balík {cislo}: {len(zadania)} zadaní, {sum(k for *_, k in zadania)} obrázkov, {kam.stat().st_size // 1024} kB")


if __name__ == "__main__":
    main()
