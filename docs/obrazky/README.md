# Obrázky

Farebné maľované obrázky k receptom, oddeleniam obchodu, prázdnym obrazovkám, rozpočtu, dôležitým dňom a termínom. Kreslí ich ChatGPT podľa zadaní v `harky.json`, objednáva a schvaľuje ich vlastník.

- **Hárok** je jeden obrázok od ChatGPT so šiestimi alebo ôsmimi políčkami. V `harky.json` má číslo, celý prompt a zoznam políčok zľava doprava a zhora dole; `id` jedla je id receptu v `obsah/recepty/zbierka.json`.
- `druh`: `jedlo` = štvorce s farebným pozadím a bielou medzerou, `ikona` a `scena` = kresby na priehľadnom pozadí.
- Pôvodné hárky do repozitára nejdú, len hotové výrezy.

## Čo musí platiť

1. Obrázok nič nezdržiava: do prvej obrazovky ani do základnej inštalácie nepribudne nič, sťahuje sa, až keď ho treba (tak ako `pocasie-*.webp`), a bez internetu ostane miesto s farbou pozadia.
2. Výrez jedla najviac 480 × 480 bodov a asi 25 kB, ikona 128 × 128, kresba prázdnej obrazovky najviac 640 na šírku. WebP bez údajov o pôvode v súbore.
3. Text nikdy nestojí na obrázku.
4. Obrázok je ozdoba: čítačka ho preskočí (`alt=""`) a nič sa nedá zistiť len z neho.
5. Dobre vyzerá vo dne aj v noci, na telefóne 320 bodov aj na počítači.
6. Jedlo na obrázku súhlasí s receptom. Zlý výrez sa radšej vynechá alebo nakreslí znova.
7. V aplikácii a v licenciách je napísané, že obrázky vytvorila umelá inteligencia.
