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
