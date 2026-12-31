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
