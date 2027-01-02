# Obrázky

Farebné maľované obrázky k receptom, oddeleniam obchodu, prázdnym obrazovkám, rozpočtu, dôležitým dňom a termínom. Kreslí ich ChatGPT podľa zadaní v `harky.json`, objednáva a schvaľuje ich vlastník.

- **Hárok** je jeden obrázok od ChatGPT so šiestimi alebo ôsmimi políčkami. V `harky.json` má číslo, celý prompt a zoznam políčok zľava doprava a zhora dole; `id` jedla je id receptu v `obsah/recepty/zbierka.json`.
- `druh`: `jedlo` = štvorce s farebným pozadím a bielou medzerou, `ikona` a `scena` = kresby na priehľadnom pozadí.
- Pôvodné hárky do repozitára nejdú, len hotové výrezy.
- **Symboly** (hárky 27 až 36, po dvanástich) sú pre odkazy, súbory a lístky. `symbol-biely` je namaľovaný v bielosivej a farbu mu dá až aplikácia, takže jeden súbor má osem farieb. `docs/obrazky/balik/balik_symboly.py` z nich zloží balík pre ChatGPT.
- **Ikony aplikácie, kresby obrazoviek a pozadia** (hárky 39 až 56) sú plastickejšie a majú vlastné dva balíky, `docs/obrazky/balik/balik_menu.py`. Do aplikácie idú takto:
  - 39 hlavné menu: `menu-<id>.webp`, 96 bodov, do 5 kB, orezané až po obrázok; `menu-viac.webp` skript zloží zo štyroch z nich. Ukazuje ich `prvky/ZnakCasti.svelte`.
  - 40 nástroje: `kresba-nastroj-<id>.webp`, kôš navyše ako `kresba-prazdne-kos.webp`.
  - 41 a 42 pozdravy a začiatky: `kresba-pozdrav-<čas>.webp` a `kresba-zaciatok-<čo>.webp`, 360 bodov, do 26 kB.
  - 45 časti receptov a jedlá dňa: `kresba-cast-<id>.webp`, 96 bodov.
  - 49 až 56 ročné obdobia: `obdobie-<jar|leto|jesen|zima>-<den|noc>.webp` a k nim `-nahlad` do Nastavení. Hárky 43 a 44 (krajina bez obdobia) už netreba.
  - 46 a 78 členovia rodiny: `clen-<id>.webp`; 82 nástroje a prázdne obrazovky, 84 `kresba-zaciatok-<čie>.webp` a `kresba-prazdne-<čo>.webp`.
- **Hry, tvorivé veci a náučné aktivity** (hárky 62 až 104) idú ako `hra-<meno>.webp` a ukazuje ich `obrazokHry('<meno>')`. Titulok aktivity je `hra-titul-<id>.webp` (360 bodov, celý viditeľný). Aké meno, veľkosť a najviac koľko bajtov dostane políčko, hovorí tabuľka `ODDYCH` v `scripts/obrazky.py`. Čo sa po narezaní poskladalo ručne (`RUCNE`) alebo čo aplikácia neukazuje (`NEUKAZUJE`), skript nechá tak.
- **Kroky prvej pomoci a praktických rád** (hárky 105 až 129) skladajú `balik_pomoc.py` a `balik_rady.py`, strihá ich `scripts/obrazky_kroky.py <priečinok>` na `hra-pomoc-<krok>.webp` a `hra-krok-<vec>.webp` v ploche 3 : 2.
- **Mladý pokladník** (zadania 130 až 155, `balik_obchod.py`, rozhodnutie 0032) je realistický ako fotografia, nie maľovaný; na obaloch je prázdne miesto a názov, cenu a kód naň kreslí aplikácia.
- Čo sa pohybuje, mení farbu alebo ukazuje stav, kreslí ďalej kód; namaľovaný obrázok je predmet, ktorý v ňom stojí. Keď sa obrázok nenačíta, ostane kresba z kódu alebo pokojné miesto a dá sa hrať ďalej.
- Hárky, ktoré sú už nakreslené, `vyrob.py` neprepisuje (`NAKRESLENE`), ani keď sa zmení poradie receptov.

## Strihanie

    python3 scripts/obrazky.py <priečinok s hárkami> <kam všetko> [--do-aplikacie]

- Políčka si nájde samo podľa medzier. Keď ich je iný počet, skončí chybou a nič nehádá.
- Opravený obrázok s menom `05-3.png` nahradí tretie políčko hárku 5. Pri symboloch má políčko dve číslice: `27-05.png`.
- Jedlo je v dvoch veľkostiach: `jedlo-<id>.webp` (440 bodov, do 25 kB) do receptu a `jedlo-<id>-male.webp` (160 bodov, do 6 kB) do zoznamu. Farba pozadia ide do `app/src/moduly/recepty/jedla.json`.
- Symboly (hárky 27 až 36) sú 128 bodov. Tie na zafarbenie skript zbaví zvyšku farby a zrovná im svetlosť. Do aplikácie sa samy nezapíšu, zatiaľ ich nemá čo ukázať.
- Kresby z hárkov 19 až 26 majú meno `kresba-<skupina>-<id>.webp` a ukazuje ich `app/src/prvky/Kresba.svelte`: ikona 128 bodov, obrázok prázdnej obrazovky 480 na šírku. Ktoré zatiaľ nemajú obrazovku, hovorí `BEZ_OBRAZOVKY` v skripte; do aplikácie nejdú.

## Čo musí platiť

1. Obrázok nič nezdržiava: do prvej obrazovky ani do základnej inštalácie nepribudne nič (výnimkou sú malé znaky hlavného menu, `menu-*` a `blok-*`, ktoré vidí každý hneď a treba ich aj bez internetu), sťahuje sa, až keď ho treba (tak ako `pocasie-*.webp`), a bez internetu ostane miesto s farbou pozadia.
2. Výrez jedla najviac 480 × 480 bodov a asi 25 kB, ikona 128 × 128, kresba prázdnej obrazovky najviac 480 na šírku. WebP bez údajov o pôvode v súbore.
3. Text nikdy nestojí na obrázku.
4. Obrázok je ozdoba: čítačka ho preskočí (`alt=""`) a nič sa nedá zistiť len z neho.
5. Dobre vyzerá vo dne aj v noci, na telefóne 320 bodov aj na počítači.
6. Jedlo na obrázku súhlasí s receptom. Zlý výrez sa radšej vynechá alebo nakreslí znova.
7. V aplikácii a v licenciách je napísané, že obrázky vytvorila umelá inteligencia.
