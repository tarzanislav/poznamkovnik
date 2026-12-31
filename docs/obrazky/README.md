# Obrázky

Farebné maľované obrázky k receptom, oddeleniam obchodu, prázdnym obrazovkám, rozpočtu, dôležitým dňom a termínom. Kreslí ich ChatGPT podľa zadaní v `harky.json`, objednáva a schvaľuje ich vlastník.

- **Hárok** je jeden obrázok od ChatGPT so šiestimi alebo ôsmimi políčkami. V `harky.json` má číslo, celý prompt a zoznam políčok zľava doprava a zhora dole; `id` jedla je id receptu v `obsah/recepty/zbierka.json`.
- `druh`: `jedlo` = štvorce s farebným pozadím a bielou medzerou, `ikona` a `scena` = kresby na priehľadnom pozadí.
- Pôvodné hárky do repozitára nejdú, len hotové výrezy.
- **Symboly** (hárky 27 až 36, po dvanástich) sú pre odkazy, súbory a lístky. `symbol-biely` je namaľovaný v bielosivej a farbu mu dá až aplikácia, takže jeden súbor má osem farieb. `docs/obrazky/balik/balik_symboly.py` z nich zloží balík pre ChatGPT.
- **Ikony aplikácie, kresby obrazoviek a pozadia** (hárky 39 až 56) sú plastickejšie a majú vlastné dva balíky, `docs/obrazky/balik/balik_menu.py`. Hárok 39 je hlavné menu a do aplikácie ide ako `menu-<id>.webp`.
- Hárky, ktoré sú už nakreslené, `vyrob.py` neprepisuje (`NAKRESLENE`), ani keď sa zmení poradie receptov.

## Strihanie

    python3 scripts/obrazky.py <priečinok s hárkami> <kam všetko> [--do-aplikacie]

- Políčka si nájde samo podľa medzier. Keď ich je iný počet, skončí chybou a nič nehádá.
- Opravený obrázok s menom `05-3.png` nahradí tretie políčko hárku 5. Pri symboloch má políčko dve číslice: `27-05.png`.
- Jedlo je v dvoch veľkostiach: `jedlo-<id>.webp` (440 bodov, do 25 kB) do receptu a `jedlo-<id>-male.webp` (160 bodov, do 6 kB) do zoznamu. Farba pozadia ide do `app/src/moduly/recepty/jedla.json`.
- Symboly (hárky 27 až 36) sú 128 bodov. Tie na zafarbenie skript zbaví zvyšku farby a zrovná im svetlosť. Do aplikácie sa samy nezapíšu, zatiaľ ich nemá čo ukázať.
- Kresby z hárkov 19 až 26 majú meno `kresba-<skupina>-<id>.webp` a ukazuje ich `app/src/prvky/Kresba.svelte`: ikona 128 bodov, obrázok prázdnej obrazovky 480 na šírku. Ktoré zatiaľ nemajú obrazovku, hovorí `BEZ_OBRAZOVKY` v skripte; do aplikácie nejdú.

## Čo musí platiť

1. Obrázok nič nezdržiava: do prvej obrazovky ani do základnej inštalácie nepribudne nič, sťahuje sa, až keď ho treba (tak ako `pocasie-*.webp`), a bez internetu ostane miesto s farbou pozadia.
2. Výrez jedla najviac 480 × 480 bodov a asi 25 kB, ikona 128 × 128, kresba prázdnej obrazovky najviac 480 na šírku. WebP bez údajov o pôvode v súbore.
3. Text nikdy nestojí na obrázku.
4. Obrázok je ozdoba: čítačka ho preskočí (`alt=""`) a nič sa nedá zistiť len z neho.
5. Dobre vyzerá vo dne aj v noci, na telefóne 320 bodov aj na počítači.
6. Jedlo na obrázku súhlasí s receptom. Zlý výrez sa radšej vynechá alebo nakreslí znova.
7. V aplikácii a v licenciách je napísané, že obrázky vytvorila umelá inteligencia.
