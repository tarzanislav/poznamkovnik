# SPDX-License-Identifier: MPL-2.0
"""Ikony hlavného menu, nástrojov, kresby obrazoviek a maľované pozadia (hárky 39 a vyššie).

`menu` je farebný a plastickejší než ostatné symboly: v menu je malý a stojí v dlaždici, ktorú kreslí aplikácia.
Id ikon menu sú mená častí aplikácie, súbor je `menu-<id>.webp`."""

MENU = [
    ('Hlavné menu', [
        ('prehlad', 'Prehľad', 'a small cosy house with a warm orange roof and a big round yellow sun peeking out behind it. Main colours: warm orange and sunny yellow'),
        ('poznamky', 'Poznámky', 'a thick closed notebook with a leaf-green cover, cream pages, an elastic band and a pencil lying diagonally on top. Main colour: fresh leaf green'),
        ('nakupy', 'Nákupy', 'a round wicker shopping basket with a tall handle, filled with a red apple, a baguette and green salad. Main colours: golden straw and apple red'),
        ('pripomienky', 'Pripomienky', 'a plump golden hand bell, slightly tilted as if it has just rung, with a small red bow on its handle. Main colour: warm gold'),
        ('nastenka', 'Nástenka', 'a small cork board in a wooden frame with three blank paper notes (pink, mint, yellow) held by round pins. Main colours: cork brown, pink and mint'),
        ('recepty', 'Recepty', 'a red enamel cooking pot with a lid half open, a little steam and a wooden spoon. Main colour: tomato red'),
        ('dni', 'Dôležité dni', 'a wrapped gift box in raspberry pink with a big cream ribbon bow. Main colour: raspberry pink'),
        ('rozpocet', 'Rozpočet', 'a chubby turquoise ceramic piggy bank with one gold coin above the slot. Main colour: turquoise'),
        ('napady', 'Nápady', 'a big round glowing light bulb with a brass base and a tiny green sprout growing inside it. Main colour: bright yellow'),
        ('rodina', 'Rodina', 'four simple rounded wooden peg figures without faces, two taller and two smaller, standing close together, painted coral, blue, green and yellow. Main colours: coral and blue'),
        ('ucitel', 'Pre učiteľov', 'a sky blue school bag with a ruler and two pencils sticking out and a red apple beside it. Main colour: sky blue'),
        ('nastavenia', 'Nastavenia', 'two chunky interlocking gear wheels, the big one violet, the small one light lavender, with a small round brass knob in the middle. Main colour: violet'),
    ]),
    ('Nástroje a nastavenia', [
        ('zapisat', 'Zapísať', 'one thick wooden pencil with an emerald green body and a sharp tip, drawing a short curly line. Main colour: emerald green'),
        ('hladat', 'Hľadať', 'a round magnifying glass with a brass rim and a dark green handle. Main colour: brass'),
        ('kluc', 'Záchranný kód', 'a big old-fashioned golden key with a heart-shaped bow and a small cream ribbon. Main colour: gold'),
        ('ochrana', 'Nová ochrana', 'a rounded emerald green shield with a brass rim and a closed golden padlock in its centre. Main colours: emerald and gold'),
        ('zariadenia', 'Moje zariadenia', 'an open laptop with a plain light blue screen and a phone with a plain mint screen leaning against it. Main colour: slate blue'),
        ('hlas', 'Diktovanie', 'a chunky retro microphone, coral red with a silver grille. Main colour: coral red'),
        ('fotka', 'Fotka', 'a small rounded camera in teal with a big shiny lens and a red button. Main colour: teal'),
        ('zaloha', 'Záloha', 'a small wooden treasure chest, slightly open, with neatly stacked cream sheets of paper inside. Main colour: chestnut brown'),
        ('kos', 'Kôš', 'a round wicker waste basket with two crumpled paper balls. Main colour: soft grey-brown'),
        ('vzhlad', 'Vzhľad a farby', 'a painter\'s palette with six thick blobs of bright paint and one brush. Main colours: wood and rainbow blobs'),
        ('jazyk', 'Jazyk', 'a small desk globe on a brass stand with simplified blue sea and green land, without any names or borders. Main colour: ocean blue'),
        ('navody', 'Návody', 'an open book with blank cream pages, a deep red cover and a yellow ribbon bookmark. Main colour: deep red'),
    ]),
]

SCENY_OBRAZOVIEK = [
    ('Pozdrav na Prehľade', [
        ('pozdrav-rano', 'Dobré ráno', 'an open window sill with a steaming mug, a small potted plant and a big soft orange sun rising over two green hills'),
        ('pozdrav-den', 'Dobrý deň', 'a meadow with a small tree, a wooden bench and two round white clouds under a bright sun'),
        ('pozdrav-vecer', 'Dobrý večer', 'a small wooden porch lantern shining warmly beside a cosy armchair with a knitted blanket, a violet dusk hill behind it'),
        ('pozdrav-noc', 'Dobrú noc', 'a sleeping village of three tiny houses with lit windows on a dark blue hill, a crescent moon and a few stars'),
        ('pozdrav-sviatok', 'Sviatok', 'a festive table corner with a candle, evergreen branches, golden baubles and a small garland'),
        ('pozdrav-oslava', 'Oslava v rodine', 'a birthday cake with candles, two balloons and a string of little paper flags'),
    ]),
    ('Okná a začiatok', [
        ('zaciatok-vitaj', 'Vitaj', 'a wooden kitchen table with a green notebook, a shopping basket, a small bell and a mug, arranged like a friendly welcome'),
        ('zaciatok-pripojit', 'Pripojenie zariadenia', 'two phones with plain coloured screens standing side by side, joined by a loose red ribbon tied in a bow'),
        ('zaciatok-kod', 'Záchranný kód', 'a golden key resting on an open cream envelope with a red wax seal without any symbol, a sprig of lavender beside it'),
        ('zaciatok-ochrana', 'Nová ochrana', 'a small sturdy treasure chest with two different padlocks, one golden and one emerald green, a soft light around it'),
        ('zaciatok-tabula', 'Ukázať na tabuli', 'a small green classroom board on a wooden easel with blank coloured paper notes and a box of chalk'),
        ('zaciatok-tyzden', 'Jedálniček', 'a long wooden tray with seven little bowls of colourful food in a row and a folded linen napkin'),
    ]),
]

POZADIA = [
    ('Pokojná krajina cez deň', 'pozadie-den',
     'a very calm wide landscape of soft layered hills in sage green and pale mint, a light cream sky with one pale warm glow in the upper right, a few tiny simplified trees at the far left and right edges'),
    ('Pokojná krajina v noci', 'pozadie-noc',
     'the same calm wide landscape at night: soft layered hills in deep green and blue-green, almost black sky with a soft teal glow in the upper right and very few faint stars, a few tiny simplified trees at the far left and right edges'),
]

#: Druhý balík: časti receptov, obrázky členov rodiny, odpočty, pochvaly a ročné obdobia.
CASTI_A_RODINA = [
    ('Časti receptov a jedálničeka', [
        ('polievky', 'Polievky', 'a round deep bowl of steaming golden soup with a few big carrot slices and a spoon. Main colour: golden orange'),
        ('s-masom', 'S mäsom a rybou', 'a roasted chicken leg and a small whole baked fish on one oval plate. Main colour: golden brown'),
        ('bez-masa', 'Bez mäsa', 'a big stuffed yellow pepper beside a broccoli floret and a tomato. Main colours: yellow and green'),
        ('prilohy', 'Prílohy a šaláty', 'a wooden bowl of green salad with tomato and cucumber, two wooden salad servers. Main colour: salad green'),
        ('ranajky', 'Raňajky a desiata', 'a soft-boiled egg in a blue egg cup with a slice of buttered toast. Main colour: sky blue'),
        ('pecivo', 'Chlieb a pečivo', 'a crusty round loaf of bread with a golden bread roll in front. Main colour: crust brown'),
        ('sladke', 'Sladké', 'a slice of layered strawberry cream cake on a small plate. Main colour: strawberry pink'),
        ('ine', 'Iné', 'a stack of two mixing bowls, mint and cream, with a whisk. Main colour: mint'),
        ('obed', 'Obed', 'a white plate with a fork and a knife beside it and a small orange sun above it. Main colour: warm orange'),
        ('vecera', 'Večera', 'a covered silver serving dish with a small crescent moon above it. Main colour: evening violet'),
        ('olovrant', 'Olovrant', 'a lunch box in teal, open, with a sandwich and a green apple. Main colour: teal'),
        ('chladnicka', 'Čo mám doma', 'a small rounded retro fridge in pale red, door half open, with colourful food inside. Main colour: soft red'),
    ]),
    ('Obrázky členov rodiny', [
        ('liska', 'Líška', 'the head and shoulders of a friendly orange fox with a green scarf'),
        ('medved', 'Medveď', 'the head and shoulders of a friendly brown bear with a small yellow bow tie'),
        ('sova', 'Sova', 'the head and shoulders of a wise grey-brown owl with round blue spectacles'),
        ('zajac', 'Zajac', 'the head and shoulders of a cream white rabbit with a pink flower at its ear'),
        ('jelen', 'Jeleň', 'the head and shoulders of a young deer with small antlers and a red scarf'),
        ('macka', 'Mačka', 'the head and shoulders of a grey tabby cat with a turquoise collar'),
        ('pes', 'Pes', 'the head and shoulders of a brown and white dog with floppy ears and a blue neckerchief'),
        ('ovecka', 'Ovečka', 'the head and shoulders of a fluffy white sheep with a small bell on a purple ribbon'),
        ('zabka', 'Žabka', 'the head and shoulders of a bright green frog with a tiny yellow raincoat hat'),
        ('jezko', 'Ježko', 'the head and shoulders of a hedgehog with a small red cap'),
        ('tucniak', 'Tučniak', 'the head and shoulders of a dark blue penguin with orange knitted earmuffs'),
        ('drak', 'Dráčik', 'the head and shoulders of a small friendly violet dragon with soft rounded horns'),
    ]),
    ('Odpočty na nástenku', [
        ('dovolenka', 'Dovolenka', 'a sun umbrella, a sun lounger and a bucket with a spade. Main colours: turquoise and yellow'),
        ('prazdniny', 'Prázdniny', 'a school bag hanging on a wooden signpost without any writing, a kite beside it. Main colour: bright red'),
        ('skola', 'Začiatok školy', 'a small old school house with a clock tower without numbers and a yellow leaf. Main colour: brick red'),
        ('oslava', 'Oslava', 'a party hat, a wrapped sweet and a paper streamer. Main colour: magenta'),
        ('vylet', 'Výlet', 'a green mountain peak with a small red cable car. Main colour: mountain green'),
        ('lyze', 'Lyžovačka', 'a pair of crossed skis with a blue bobble hat. Main colour: ice blue'),
        ('svadba', 'Svadba', 'a three-tier white wedding cake with pink roses. Main colour: blush pink'),
        ('babatko', 'Bábätko', 'a wicker pram with a pale yellow blanket and a small bear. Main colour: pale yellow'),
        ('stahovanie', 'Sťahovanie', 'two cardboard boxes, a lamp and a potted plant on top. Main colour: cardboard brown'),
        ('koncert', 'Koncert', 'a wooden guitar with two music notes floating beside it. Main colour: honey brown'),
        ('zapas', 'Zápas', 'a golden trophy cup with two handles and a football in front. Main colour: gold'),
        ('silvester', 'Silvester', 'two clinking glasses with golden drink and a small firework above. Main colour: midnight blue and gold'),
    ]),
    ('Pochvaly a nálepky', [
        ('dakujem', 'Ďakujem', 'a small bunch of daisies tied with a red ribbon. Main colours: white and yellow'),
        ('super', 'Výborne', 'a round golden medal on a blue ribbon with a plain star. Main colours: gold and blue'),
        ('pomocnik', 'Pomocník týždňa', 'a red superhero cape tied around a small smiling yellow star. Main colours: red and yellow'),
        ('kuchar', 'Kuchár rodiny', 'a white puffy chef hat with a crossed whisk and wooden spoon. Main colour: cream white with coral band'),
        ('upratane', 'Upratané', 'a shiny clean bucket with soap bubbles and a sponge. Main colour: aqua'),
        ('srdiecka', 'Mám ťa rád', 'three plump hearts of different size, red, pink and coral. Main colour: red'),
        ('zahradnik', 'Záhradník', 'a watering can with a sunflower growing out of it. Main colour: sunflower yellow'),
        ('ziak', 'Usilovný žiak', 'a stack of three colourful books with a small green apple on top. Main colours: blue, orange and green'),
        ('sportovec', 'Športovec', 'a pair of bright running shoes with small wings. Main colour: lime green'),
        ('kratky-oddych', 'Zaslúžený oddych', 'a hammock between two small palm trees. Main colours: orange and green'),
        ('nakupca', 'Kráľ nákupov', 'a paper shopping bag wearing a small golden crown. Main colours: kraft brown and gold'),
        ('hviezdy', 'Tri hviezdy', 'three plump golden stars in an arc, the middle one the biggest. Main colour: gold'),
    ]),
]

_KRAJINA = 'a very calm wide landscape of soft layered hills'
OBDOBIA = [
    ('Jar cez deň', 'obdobie-jar-den', _KRAJINA + ' in fresh light green with a few tiny blossoming cherry trees at the far left and right edges, pale pink and cream sky, soft morning light from the upper right'),
    ('Leto cez deň', 'obdobie-leto-den', _KRAJINA + ' in warm meadow green and pale wheat gold, a light blue sky fading to cream, a warm sun glow in the upper right, a few tiny round trees at the far left and right edges'),
    ('Jeseň cez deň', 'obdobie-jesen-den', _KRAJINA + ' in soft ochre, pale rust and muted olive, thin mist between the hills, a pale peach sky, a few tiny golden trees at the far left and right edges'),
    ('Zima cez deň', 'obdobie-zima-den', _KRAJINA + ' covered with snow, in pale blue, lavender and cream white, a very light rosy sky, a few tiny snowy fir trees at the far left and right edges'),
    ('Jar v noci', 'obdobie-jar-noc', _KRAJINA + ' at night in very dark green with a hint of plum, a few tiny pale blossoming trees at the far left and right edges, an almost black violet sky with a soft moon glow in the upper right'),
    ('Leto v noci', 'obdobie-leto-noc', _KRAJINA + ' at night in very dark green and teal, a few tiny fireflies near the lower edge, an almost black blue-green sky with very few faint stars and a soft moon glow in the upper right'),
    ('Jeseň v noci', 'obdobie-jesen-noc', _KRAJINA + ' at night in very dark brown and burgundy, thin dark mist between the hills, an almost black sky with a soft amber moon glow in the upper right'),
    ('Zima v noci', 'obdobie-zima-noc', _KRAJINA + ' covered with snow at night, in very dark navy and slate blue, a few tiny snowy fir trees at the far left and right edges, an almost black blue sky with a faint green glow and very few stars'),
]

#: Tretí balík: titulné obrázky výziev (hárok 61); k nemu patria štyri hárky nových receptov (57 až 60).
VYZVY = [
    ('Výzvy', [
        ('foto', 'Foto', 'a rounded retro camera in warm orange with a small photo sliding out that shows only a plain sun over a hill. Main colour: warm orange'),
        ('kreslenie', 'Kreslenie', 'an open sketchbook with a simple drawn flower and three thick coloured pencils on it. Main colours: sky blue and pink'),
        ('tvorive-ruky', 'Tvorivé ruky', 'a ball of red wool with two wooden knitting needles, a big button and a pair of small blunt scissors. Main colour: red'),
        ('pohyb', 'Pohyb pre radosť', 'a skipping rope with wooden handles curled around a bright yellow ball. Main colours: yellow and green'),
        ('priroda', 'Von do prírody', 'a small green rucksack with a rolled mat, a pine cone and a magnifying glass in front. Main colour: forest green'),
        ('citanie', 'Čítanie', 'a thick open book with a soft blanket and a reading lamp shining over it. Main colour: deep blue'),
        ('dobre-skutky', 'Malé dobré skutky', 'a small wooden box with an open lid from which three plump hearts rise. Main colours: coral and wood'),
        ('kuchyna-sveta', 'Kuchyňa sveta', 'a frying pan holding a small globe with blue sea and green land, a little steam above it. Main colours: dark red and blue'),
        ('pokusy', 'Pokusy doma', 'a round glass flask with bubbling green liquid and a lemon half beside it. Main colour: lime green'),
        ('bez-obrazovky', 'Bez obrazovky', 'a phone asleep under a tiny patchwork blanket, its plain dark screen without any picture. Main colour: lavender'),
        ('poriadok', 'Poriadok po kúskoch', 'a neat stack of folded colourful jumpers in a wicker basket with a sprig of lavender. Main colour: soft teal'),
        ('odvaha', 'Odvaha a nové veci', 'a small red paper kite flying above a tiny mountain peak with a plain orange flag. Main colours: red and orange'),
    ]),
]

#: Štvrtý balík: hry (hárky 62 až 66). Rastliny sú po riadkoch, v každom riadku štyri štádiá zľava doprava.
_FIGURY = [
    ('kral', 'Kráľ', 'chess king: tall round body and a crown with a small ball on top'),
    ('dama', 'Dáma', 'chess queen: tall slim body and a wide crown with five round tips'),
    ('veza', 'Veža', 'chess rook: a short round tower with four battlements'),
    ('strelec', 'Strelec', 'chess bishop: a slim body with a pointed rounded head and one diagonal notch'),
    ('jazdec', 'Jazdec', 'chess knight: a horse head on a round base, looking to the left'),
    ('pesiak', 'Pešiak', 'chess pawn: a small round body with a ball as a head, clearly shorter than the others'),
]


def _rast(id_, nazov, stadia):
    return [(f'{id_}-{i}', f'{nazov} {i}', s) for i, s in enumerate(stadia, 1)]


HRY = [
    ('Šachové figúrky', [
        (f'{id_}-{farba}', f'{nazov} {meno}', f'{popis}, made of {material}')
        for farba, meno, material in (('biela', 'biela', 'light cream maple wood with a thin golden ring'), ('cierna', 'čierna', 'dark walnut wood with a thin golden ring'))
        for id_, nazov, popis in _FIGURY]),
    ('Rastliny, prvá časť', [
        *_rast('slnecnica', 'Slnečnica', ['a small mound of brown soil with a tiny green sprout with two leaves', 'the same mound with a young green stem and four leaves', 'the same mound with a tall stem, big leaves and one closed green bud', 'the same mound with a tall sunflower in full bloom, big yellow petals']),
        *_rast('rajciak', 'Rajčiak', ['a small mound of brown soil with a tiny tomato seedling', 'the same mound with a young tomato plant tied to a short wooden stick', 'the same mound with a bushy tomato plant with small yellow flowers and green tomatoes', 'the same mound with a big tomato plant full of ripe red tomatoes']),
        *_rast('jahoda', 'Jahoda', ['a small mound of brown soil with a tiny strawberry leaf', 'the same mound with a small tuft of strawberry leaves', 'the same mound with a strawberry plant with three white flowers', 'the same mound with a strawberry plant with many ripe red strawberries']),
    ]),
    ('Rastliny, druhá časť', [
        *_rast('tulipan', 'Tulipán', ['a small mound of brown soil with a pointed green tulip tip', 'the same mound with two long tulip leaves', 'the same mound with leaves and one closed pink bud', 'the same mound with three open tulips, pink, red and yellow']),
        *_rast('tekvica', 'Tekvica', ['a small mound of brown soil with a tiny pumpkin seedling with two round leaves', 'the same mound with a short creeping vine with three big leaves', 'the same mound with a vine with a large yellow flower and a small green pumpkin', 'the same mound with a big orange pumpkin between large leaves']),
        *_rast('jablon', 'Jabloň', ['a small mound of brown soil with a thin twig with two leaves', 'the same mound with a small young tree with a little round crown', 'the same mound with a bigger tree covered with pale pink blossom', 'the same mound with a round apple tree full of red apples']),
    ]),
    ('Rastliny, tretia časť', [
        *_rast('levandula', 'Levanduľa', ['a small mound of brown soil with a tiny silver-green sprig', 'the same mound with a small silver-green tuft', 'the same mound with a lavender bush with closed pale violet buds', 'the same mound with a full lavender bush in deep violet bloom and one bee']),
        *_rast('mrkva', 'Mrkva', ['a small mound of brown soil with two thin green threads', 'the same mound with a small feathery green top', 'the same mound with a thick feathery green top and a little orange showing above the soil', 'the same mound with three big orange carrots lying in front of the green tops']),
        *_rast('ruza', 'Ruža', ['a small mound of brown soil with a short reddish shoot', 'the same mound with a small rose bush with dark green leaves', 'the same mound with a rose bush with closed red buds', 'the same mound with a rose bush with five open red roses']),
    ]),
    ('Ozdoby do záhrady', [
        ('krhla', 'Krhla', 'a blue metal watering can with three drops of water'),
        ('budka', 'Vtáčia búdka', 'a wooden bird house on a post with a small robin'),
        ('lavicka', 'Lavička', 'a small green garden bench with a striped cushion'),
        ('jazierko', 'Jazierko', 'a small round pond with stones around it, two water lilies and a green frog'),
        ('jezko', 'Ježko', 'a small hedgehog beside a heap of autumn leaves'),
        ('motyle', 'Motýle', 'three colourful butterflies above a small tuft of grass'),
        ('vcelin', 'Včelí domček', 'a small yellow wooden beehive with two bees'),
        ('lampas', 'Lampáš', 'a warm shining garden lantern on a short post'),
        ('strasiak', 'Strašiak', 'a friendly scarecrow made of straw with a hat and a checked shirt, its head is a plain cloth ball without a face'),
        ('mostik', 'Mostík', 'a small arched wooden bridge over a narrow blue stream'),
        ('sklenik', 'Skleník', 'a tiny glass greenhouse with green plants inside'),
        ('hojdacka', 'Hojdačka', 'a wooden swing hanging from a simple wooden frame with climbing flowers'),
    ]),
]

#: Piaty balík: hry, druhá časť (hárky 71 až 76); k nemu patria štyri hárky tretej várky receptov (67 až 70).
HRY_DRUHE = [
    ('Titulky hier', [
        ('had', 'Had', 'a friendly bright green snake curled into a loose spiral, looking at a red apple. Main colour: bright green'),
        ('dama', 'Dáma', 'a small stack of three round wooden draughts pieces, two dark and one light on top. Main colours: walnut and cream'),
        ('sach', 'Šach', 'a dark wooden chess knight beside a light wooden pawn. Main colours: walnut and cream'),
        ('pasians', 'Pasians', 'a fan of four blank cream playing cards showing only one big heart, spade, diamond and club shape without any letters. Main colours: red and black on cream'),
        ('sudoku', 'Sudoku', 'a small wooden tray with nine square coloured wooden blocks in a 3 x 3 grid, without any numbers. Main colours: rainbow pastel'),
        ('mahjong', 'Mahjong', 'a small pyramid of thick ivory tiles with green backs, the top tile shows a painted pink flower. Main colours: ivory and jade green'),
        ('krtko', 'Krtko', 'a friendly dark grey mole looking out of a mound of brown soil, a tiny red flag beside it. Main colours: brown and grey'),
        ('pexeso', 'Pexeso', 'two square cards side by side, both showing the same red strawberry on a yellow background. Main colours: yellow and red'),
        ('slova', 'Uhádni slovo', 'three wooden letter blocks with blank faces in red, yellow and blue and a small magnifying glass. Main colours: red, yellow and blue'),
        ('piskvorky', 'Piškvorky', 'a wooden board with a big red cross piece and a big blue ring piece lying on it. Main colours: red and blue'),
        ('styri-v-rade', 'Štyri v rade', 'a small upright blue frame with round holes holding red and yellow discs. Main colours: blue, red and yellow'),
        ('zahradka', 'Záhradka', 'a tiny raised wooden garden bed with a sunflower, a tomato plant and a small watering can. Main colours: green and yellow'),
    ]),
    ('Veci do hier', [
        ('had-hlava', 'Hlava hada', 'the head of a friendly bright green snake seen exactly from above, pointing up, with two round eyes and a tiny red tongue'),
        ('jablko', 'Jablko', 'a shiny red apple with one leaf'),
        ('ceresne', 'Čerešne', 'two dark red cherries on one stem with a leaf'),
        ('hruska', 'Hruška', 'a yellow-green pear with one leaf'),
        ('hrozno', 'Hrozno', 'a small bunch of violet grapes with a leaf'),
        ('hviezda', 'Zlatá hviezda', 'a plump shining golden star with a soft glow painted on the star itself'),
        ('krtko-von', 'Krtko', 'a surprised friendly mole popping out of a round mound of soil, seen slightly from above'),
        ('vlajka', 'Vlajka', 'a small red flag on a wooden stick standing in a little soil'),
        ('kamen-svetly', 'Svetlý kameň', 'one round light maple draughts piece with two raised rings, seen slightly from above'),
        ('kamen-tmavy', 'Tmavý kameň', 'one round dark walnut draughts piece with two raised rings, seen slightly from above'),
        ('koruna', 'Koruna', 'a small golden crown with five round tips'),
        ('pohar', 'Pohár', 'a golden trophy cup with two handles and a laurel twig'),
    ]),
]
STOLY = [
    ('Lúka zhora', 'hra-luka', 'a calm meadow seen exactly from above: soft short grass in two very similar shades of fresh green, a few tiny daisies and clover leaves only near the edges'),
    ('Drevený stôl', 'hra-stol', 'a warm wooden table top seen exactly from above: wide smooth boards in honey brown with very soft grain, a little darker at the edges'),
    ('Záhrada cez deň', 'hra-zahrada-den', 'an empty family garden seen from slightly above: a large smooth lawn with soft beds of brown soil in the middle, a low white picket fence and round bushes along the upper edge, a small wooden garden house far at the upper left, pale blue sky'),
    ('Záhrada v noci', 'hra-zahrada-noc', 'the same empty family garden at night: the same lawn, the same beds of soil in the middle, the same low fence and bushes along the upper edge, the same small garden house at the upper left with one warm lit window, deep blue-green sky with a small moon'),
]

#: Šiesty balík: logická hra so strojmi a karty (hárky 77 až 81).
STROJE = [
    ('Súčiastky strojov', 'ikona-plasticka', [
        ('lopticka', 'Loptička', 'a shiny red rubber ball with one white stripe. Main colour: red'),
        ('rampa', 'Rampa', 'a straight wooden plank, seen exactly from the side, completely horizontal, with two small brass screws. Main colour: honey wood'),
        ('pruzina', 'Pružina', 'a thick steel coil spring standing upright between two small round wooden plates, seen exactly from the side. Main colour: steel blue'),
        ('trampolina', 'Trampolína', 'a small low trampoline with a blue frame and a dark elastic top, seen exactly from the side. Main colour: blue'),
        ('koleso', 'Ozubené koleso', 'one big brass gear wheel with eight teeth, seen exactly from the front. Main colour: brass'),
        ('vetrak', 'Vetrák', 'a small table fan with four turquoise blades in a round wire cage, turned to the right. Main colour: turquoise'),
        ('kocka', 'Domino', 'one tall narrow wooden domino block standing upright, painted yellow, without any dots. Main colour: yellow'),
        ('kladka', 'Kladka', 'a round wooden pulley wheel in a small metal holder with a rope over it. Main colour: orange wood'),
        ('balonik', 'Balónik', 'one round violet balloon with a short string. Main colour: violet'),
        ('tlacidlo', 'Tlačidlo', 'a big round green push button on a low metal base, seen exactly from the side. Main colour: green'),
        ('kosik', 'Košík', 'an open wicker basket with a small golden star on its front. Main colour: golden straw'),
        ('raketka', 'Hojdacia doska', 'a wooden seesaw plank balanced on a small red triangle, seen exactly from the side. Main colours: wood and red'),
    ]),
    ('Ďalšie zvieratká rodiny', 'ikona-plasticka', [
        ('lev', 'Lev', 'the head and shoulders of a friendly young lion with a soft golden mane and a blue scarf'),
        ('tiger', 'Tiger', 'the head and shoulders of a friendly orange tiger with a green bandana'),
        ('panda', 'Panda', 'the head and shoulders of a black and white panda with a small bamboo leaf at its ear'),
        ('koala', 'Koala', 'the head and shoulders of a grey koala with round fluffy ears and a red bow'),
        ('jednorozec', 'Jednorožec', 'the head and shoulders of a white unicorn with a pastel pink and blue mane and a golden horn'),
        ('konik', 'Koník', 'the head and shoulders of a chestnut horse with a dark mane and a red halter'),
        ('korytnacka', 'Korytnačka', 'the head and shoulders of a green turtle with a small straw hat, a little of its shell showing'),
        ('delfin', 'Delfín', 'the head and shoulders of a smiling blue dolphin with a white and red striped scarf'),
        ('veverica', 'Veverička', 'the head and shoulders of a red squirrel with a bushy tail behind it and an acorn'),
        ('vcielka', 'Včielka', 'the head and shoulders of a round friendly bee with small wings and tiny round spectacles'),
        ('dinosaurus', 'Dinosaurus', 'the head and shoulders of a small green dinosaur with orange spikes and a yellow neckerchief'),
        ('robot', 'Robot', 'the head and shoulders of a friendly rounded turquoise robot with two round lamp eyes and a small antenna'),
    ]),
    ('Dielňa', 'pozadie', 'hra-dielna', 'the inside wall of a cosy workshop seen straight from the front: calm light blue-grey boards, a narrow empty wooden shelf along the lower edge, a few very faint outlines of tools only near the left and right edges, soft light from the upper left'),
    ('Kartový stôl', 'pozadie', 'hra-karty', 'a card table seen exactly from above: smooth deep green felt with a very soft glow in the middle and a narrow rounded walnut frame along the edges'),
    ('Rub karty', 'pozadie', 'karta-rub', 'the back of a playing card as a full-surface ornament: a symmetrical, calm pattern of small leaves and flowers in deep green and cream, one larger round flower in the exact centre, the same border on all four sides'),
]

#: Siedmy balík: čo po prerobení vzhľadu ešte chýba (hárky 82 až 84).
DOPLNKY = [
    ('Doplnky aplikácie', 'ikona-plasticka', [
        ('agenda', 'Najbližších 7 dní', 'a small desk calendar with a blue header, seven coloured squares without any numbers, one of them circled in red. Main colour: blue'),
        ('ine', 'Iný termín', 'a cardboard folder with a coloured ribbon and a wooden rubber stamp on top. Main colours: folder yellow and wood'),
        ('obnova', 'Vrátiť zo súboru', 'an open cardboard folder from which a green curved arrow brings back two cream sheets of paper. Main colours: cardboard and green'),
        ('novinky', 'Čo je nové', 'an open sky blue envelope with small paper stars and one golden star flying out. Main colours: sky blue and gold'),
        ('verzia', 'Nová verzia', 'a small parcel in brown paper with a green ribbon and a round green arrow around it. Main colours: brown and green'),
        ('napis', 'Napíš nám', 'a rounded blue post box with a yellow envelope half inside. Main colours: blue and yellow'),
        ('klavesy', 'Klávesové skratky', 'three plump keyboard keys with blank tops, two cream and one green, pushed close together. Main colours: cream and green'),
        ('odoslane', 'Odoslané', 'a plump white-blue cloud with a big green tick in front. Main colours: light blue and green'),
        ('caka', 'Čaká na odoslanie', 'a plump light blue cloud with a small wooden hourglass in front. Main colours: light blue and wood'),
        ('bez-internetu', 'Bez internetu', 'a plump grey-blue cloud with an unplugged orange cable in front. Main colours: grey-blue and orange'),
        ('kupene', 'Kúpené', 'a full paper shopping bag with a round green tag showing a tick. Main colours: kraft brown and green'),
        ('hry', 'Hry', 'a wooden chess pawn beside a big rounded red die with white dots and one blue round counter. Main colours: red, wood and blue'),
    ]),
    ('Titulky hier, druhá časť', 'ikona-plasticka', [
        ('pavuk', 'Pavúk', 'a friendly small black spider with big eyes sitting on a blank cream playing card. Main colours: cream and black'),
        ('volne-polia', 'Voľné polia', 'four empty wooden card holders in a row, one of them with a blank card showing a red heart shape. Main colours: wood and red'),
        ('pyramida', 'Pyramída', 'a small pyramid built from blank cream playing cards showing only simple heart and leaf shapes. Main colours: cream and red'),
        ('prsi', 'Prší', 'two blank playing cards under a small open blue umbrella with a few raindrops. Main colours: blue and cream'),
        ('sedma', 'Sedma', 'a fan of three blank cards showing one acorn, one green leaf and one golden bell shape. Main colours: cream, green and gold'),
        ('dielna', 'Dielňa', 'a wooden ramp, a brass gear wheel and a red ball about to roll down. Main colours: wood, brass and red'),
        ('osemsmerovka', 'Osemsmerovka', 'a small wooden tray with blank cream tiles, four of them in a diagonal row coloured green, and a pencil. Main colours: cream and green'),
        ('mlyn', 'Mlyn', 'a small wooden board with three carved nested squares and six round pieces, three light and three dark. Main colour: wood'),
        ('ovocie', 'Ovocný sad', 'a wooden crate split into four compartments with an apple, a pear, cherries and a plum. Main colours: wood and fruit colours'),
        ('potrubie', 'Potrubie', 'three thick copper pipe pieces joined together with a drop of water at the end. Main colours: copper and blue'),
        ('akvarium', 'Akvárium', 'a round glass fish bowl with one orange fish and a green water plant. Main colours: aqua and orange'),
        ('kocky', 'Kocky', 'two plump cream dice with coloured dots and a small leather cup lying behind them. Main colours: cream and brown'),
    ]),
    ('Obrazovky, druhá časť', 'scena-plasticka', [
        ('prazdne-pripomienky', 'Nič nečaká', 'a golden hand bell sleeping on a soft striped cushion under a tiny blanket'),
        ('prazdne-vyber', 'Vyber poznámku', 'an open notebook with blank cream pages, a fountain pen and a mug on a green cloth'),
        ('zaciatok-moje', 'Moje zariadenie', 'a phone with a plain mint screen on a wooden stand with a blank name tag and a small plant'),
        ('zaciatok-rodina', 'Rodinné zariadenie', 'two phones with plain coloured screens leaning on each other and a big red heart between them'),
        ('zaciatok-spolocne', 'Spoločný tablet', 'a tablet with a plain cream screen on a kitchen stand beside a bowl of apples'),
        ('zaciatok-kluc', 'Mám záchranný kód', 'a golden key on a red string hanging from a small wooden hook, a folded cream card below it'),
    ]),
]
