# 0010 – Prehľad, sviatky, meniny a počasie

- Stav: návrh z 23. 12. 2026, čaká na súhlas koordinátora. Kde nebolo čo preberať z plánu, rozhodol pomocník PREHLAD; také miesta sú v časti „Rozhodnuté bez vlastníka“.
- Uložené dáta sa nemenia. Prehľad len číta to, čo majú ostatné časti; nové sú štyri nastavenia zariadenia a jeden kľúč v `localStorage` (`docs/nemenne-hodnoty.md`).

## Čo na ňom je

Kto dostal pochvalu (0025), má ju hneď pod „Dnes“, kým si ju nezavrie. Nie je to panel: v úprave Prehľadu nie je a kto ju nedostal, o nej nevie.

| Panel | Čo ukáže | Kedy nie je |
| --- | --- | --- |
| Dnes | pozdrav, dátum, sviatok, meniny dnes a zajtra | nikdy, len keď ho človek vypne |
| Počasie | teraz, dnes a štyri ďalšie dni | kým si človek nevyberie obec |
| Zmeškané a po termíne | pripomienky a termíny, ktoré mali byť vybavené; najviac tri a „Ukázať ešte…“ | nič nemešká |
| Pre mňa | čo mi niekto pridelil alebo čo som si vzal, bez ohľadu na dátum | nič také nie je |
| Najbližších 7 dní | pripomienky, termíny a sviatky po dňoch | nemám žiadnu pripomienku ani sviatok |
| Dnes varíme | čo je dnes v jedálničku, kto varí; ťuknutie otvorí recept (0012) | na dnes nie je nič napísané |
| Nákupy | zoznamy, na ktorých niečo ostáva; prvých šesť vecí z prvého sa dá odškrtnúť | všetko je kúpené |
| Pripnuté poznámky | názov a začiatok textu | nič nie je pripnuté |
| Nápady | „Pamätáš si?“: jeden starší nápad, najviac raz za deň; raz za týždeň karta, že nové nápady čakajú na prezretie (0014) | nič nečaká alebo je pripomínanie vypnuté |
| Rozpočet | koľko tento mesiac ostáva; kto príjmy nezapisuje, vidí, koľko sa minulo (0013) | **kým si ho človek nezapne**: na obrazovku sa pozerajú aj iní |
| Prázdniny | najbližšie školské prázdniny a o koľko dní sú, počas nich kedy do školy (0016) | **kým si ho človek nezapne** (učiteľ ho má hneď), v iných jazykoch než slovenčina a čeština, a keď sa školský rok skončil |

- **Každá vec je na Prehľade raz.** Čo mešká, je hore; čo mi pridelili, v „Pre mňa“; zvyšok v agende. Vypnutý panel svoje veci pustí ďalej. Čo je pridelené niekomu inému, tu nie je (0009 A2).
- **Opakovaná pripomienka** je tu raz, najbližším výskytom. Lieky trikrát denne by inak z týždňa urobili dvadsať riadkov.
- **Nový človek** uvidí dnešok a jednu kartu, čím začať. Prázdne panely nie sú.
- **Nič neposkočí:** kým nie sú načítané všetky panely, vidno len „Dnes“; ostatné sa ukážu naraz pod ním.
- **Stĺpce** sa rátajú zo šírky v písme: telefón jeden, tablet dva, počítač tri, pri dvojnásobnom písme menej.
- Vypnutý modul (Nákupy, Pripomienky, Recepty, Rozpočet, Nápady) berie so sebou aj svoje panely. Prázdniny na časti pre učiteľov nezávisia: učiteľ ich má hneď, rodič si ich zapne (0016).

**Nový panel** má komponent, funkciu, čo sleduje, a jeden riadok v `app/src/moduly/prehlad/panely.ts`. Kto si už poradie zmenil, má ho na konci. Panel, ktorý má byť najprv vypnutý, dostane `predvoleneVypnuty`; zapnutie sa uloží do poľa `zapnute` v `m15.rozlozenie`. So `spoluS` je zapnutý tomu, kto má daný modul; voľba človeka má vždy prednosť.

## Lišta a otvorenie

| Kto | Čím sa aplikácia otvorí | Lišta |
| --- | --- | --- |
| nové zariadenie | prvý raz poznámkami („Začať písať“), potom Prehľadom | Prehľad, Poznámky, Nákupy, Pripomienky, Viac |
| kto Poznámkovník používal už predtým | ako doteraz | ako doteraz; Prehľad je pod „Viac“ |
| kto si zapne „Otvárať aplikáciu Prehľadom“ | Prehľadom | Prehľad je prvý, ak si poradie nezvolil sám |
| kto si poradie zvolil sám | podľa prepínača | jeho poradie sa nemení, Prehľad je na konci |

Rozbehnutý nákup má vždy prednosť. Kartu „Nové: Prehľad“ uvidí nad poznámkami raz ten, kto Poznámkovník používal už predtým. Rodina je u nových ľudí pod „Viac“; ponúka ju aj úvodná karta Prehľadu a prázdny nákup.

## Sviatky a dni voľna

Čistá funkcia `sviatky(krajina, od, dni)` v `packages/jadro/src/sviatky.ts`. Pravidlo je pevný deň alebo počet dní od Veľkej noci, či je sviatok štátny a v ktorých rokoch sa v ten deň pracuje. Názvy sú v textoch Prehľadu. Krajina sa berie z voľby v „Upraviť Prehľad“, kým nie je, z jazyka aplikácie a zariadenia; keď sa to nevie, Prehľad sa opýta. Poloha sa nezisťuje.

Overené pre roky 2026 až 2030 (`packages/jadro/test/vektory/sviatky.json`):

| Krajina | Balík `holidays` 0.111 (Python) | `date-holidays` 3.40.1 (npm) | OpenHolidays (súbory z 23. 12. 2026) |
| --- | --- | --- | --- |
| Slovensko | zhoda | **iné:** 8. 5. a 15. 9. berie ako pracovné aj po roku 2026 | **iné:** nepozná zmeny z roku 2025 |
| Česko, Rakúsko | zhoda | zhoda | zhoda |
| Nemecko | zhoda | zhoda | neporovnané, dni voľna má po krajinách |

**Slovensko.** Zákon 241/1993 Z. z. zmenili 530/2023 (1. september je štátny sviatok, ale pracuje sa) a 261/2025 (17. november rovnako natrvalo, 8. máj a 15. september len v roku 2026). Že sa 8. máj a 15. september v roku 2027 vracajú, hovorí balík `holidays` s odkazom na znenie zákona, Nager.Date (kód na GitHube) a nadpis článku pravnenoviny.sk „Sviatky 2027: 8. máj a 15. september budú opäť dňami pracovného pokoja“. **Samotné znenie zákona sa z tohto stroja otvoriť nedalo.**

**Neoverené a vynechané:**

- **Pamätné dni** tu nie sú. Nie sú to dni voľna a ich zoznam sa zmenil ešte v októbri 2026 (256/2026 Z. z., podľa správ pribudol Deň štátnej vlajky); platné znenie sa nedalo otvoriť a z hlavy sa nepíše. Pribudnú ako ďalší druh pravidla.
- **Rusko a anglicky hovoriace krajiny** nemajú kalendár. Ruský sa mení každý rok nariadením, vo Veľkej Británii a Spojených štátoch závisí od časti krajiny.
- **Nemecko** má len deväť dní, ktoré platia všade; aplikácia to pri výbere krajiny povie.
- Obchody zatvorené vo sviatok sa neriešia.

Slovenské sviatky treba skontrolovať **každý december**; ďalšia zmena zákona je pravdepodobná.

## Meniny

`obsah/meniny/sk.json` a `cz.json`, 366 dní, načítajú sa až s Prehľadom. Licencia MIT (`obsah/meniny/LICENSE`, je aj v licenciách aplikácie).

**Slovensko:** `slovak-name-days` (commit 2a9e495), ktorý uvádza ako zdroj oficiálne kalendárium ministerstva kultúry. Porovnané s dvomi inými:

| Deň | Tu | `sk-meniny` 1.0.0 | `name-day-calendar` 1.7.0 |
| --- | --- | --- | --- |
| 9. 1. | Alex, Alexej, Alexia | rovnako | „Akexia“ (preklep) |
| 20. 1. | Dalibor, Fabián, Sebastián | rovnako | bez Fabiána |
| 24. 2. | Matej, Matias, Matiáš | rovnako | len Matej |
| 13. 3. | Letícia, Vlastimil | rovnako | bez Letície |
| 17. 7. | Bohuslav | rovnako | prázdne |
| 25. 7. | Jakub, Timur | bez Timura | bez Timura |
| 20. 8. | Anabela, Bela | rovnako | bez Bely |
| 29. 8. | Nikola, Nikolaj, Nikoleta | rovnako | bez Nikolety |

Prázdne sú 1. 1., 1. 5., 2. 11. a 25. 12.

**Česko:** oficiálny kalendár nie je, zdroje sa líšia. Základ je `namedays-cs` 3.0.0; ostali len mená, ktoré má aj aspoň jeden z troch iných zdrojov (`holidays-cz` 1.1.0, `namedays` 5.0.1, `webchemistry/svatky`). `name-day-calendar` sa neráta, je zhodný so základom okrem Hromníc. Vypadlo 41 mien, väčšinou druhý rod hlavného mena: Radomil, Valtr, Vladislava, Sebastián, Slavomíra, Erna, Spytihněv, Slávka, Věnceslava, Valentýna, Kunhuta, Zoltán, Vlastimila, Josefa, Leontina, Ernest, Mirka, Bernadeta, Alex, Vladimíra, Dobroslava, Herta, Milana, Ladislava, Radomíra, Drahomír, Vítězslava, Magda, Lidmila, Naďa, Zlatuše, Ráchel, Terezie, Galina, Michala, Jidáš, Sylva, Leonard, Bohumíra, Gertruda, Radan. Mená, ktoré má len jeden z troch ďalších zdrojov, sa nepridali. Prázdne sú 1. 1., 1. 5., 8. 5., 6. 7. a 25. 12.

Neoverené: či sa kalendárová komisia v lete 2026 na niečom uzniesla. Nemecko a Rakúsko meniny nemajú.

## Počasie

Predvolene vypnuté. Zapne sa výberom obce podľa názvu; skôr, než sa čokoľvek odošle, je na obrazovke napísané, že služba Open-Meteo uvidí obec a adresu pripojenia.

- **Podmienky** (zdrojový kód stránky open-meteo.com, stav z 23. 12. 2026): bezplatné pre nekomerčné použitie, výslovne aj pre súkromné a neziskové aplikácie bez predplatného a reklám; najviac 600 volaní za minútu, 5 000 za hodinu a 10 000 za deň podľa adresy a aplikácie; údaje CC BY 4.0, preto je pri predpovedi odkaz „Počasie: Open-Meteo.com“. Záznamy servera s adresou a súradnicami si služba necháva 90 dní.
- **Ak by aplikácia niekedy mala predplatné alebo reklamy, počasie treba vypnúť alebo zaplatiť.** Pri 10 000 volaniach denne je strop asi 1 000 ľudí s desiatimi otvoreniami.
- **Volá sa priamo zo zariadenia**, bez cookies a bez adresy stránky v `Referer`; prehliadač však pošle `Origin`, takže služba vie, že sa pýta Poznámkovník. Súradnice sú zaokrúhlené na dve desatinné miesta. Náš server sa o obci nedozvie.
- Najviac raz za 30 minút, po chybe najskôr o 10, len keď je Prehľad na obrazovke. Bez internetu ostáva posledná predpoveď s časom; po dvoch hodinách už netvrdí, koľko je „teraz“. Vypnutie obec aj predpoveď zo zariadenia zmaže.
- **Pravidlá stránky (CSP)** pribudli o dve presné adresy tej istej služby: `api.open-meteo.com` a `geocoding-api.open-meteo.com` (hľadanie obce). Hviezdička by povolila viac. Rovnaké sú v `src-tauri/tauri.conf.json`.

- **Obrázky počasia** (`app/src/obrazky/pocasie-*.webp`, 24 kusov, spolu 239 kB) navrhol vlastník projektu generátorom obrázkov 23. 12. 2026 a dovolil ich tu použiť. Zmenšené sú na 192 bodov. Každý kód WMO má svoj, jasno, polojasno a prehánky aj zvlášť pre noc. Zariadenie si stiahne a uloží len tie, ktoré sú práve v predpovedi, zvyčajne štyri alebo päť; potom sú aj bez internetu. Kým obrázok nie je po ruke, a pri vyššom kontraste, je na jeho mieste jednoduchá kresba.
- **Panel počasia je plná modrá obloha** s bielym písmom vo všetkých vzhľadoch, v noci tmavšia: perlové obrázky by na bielom papieri zanikli. Písmo má na oblohe kontrast najmenej 4,5.
- **Mrznúci dážď a mrholenie** (56, 57, 66, 67) majú vlastné slovo, lebo na nich ide o pošmyknutie.

**Neoverené:** skutočná služba sa z tohto stroja volať nedala. Tvar odpovede je podľa jej dokumentácie, skúšky používajú náhradu. Pred vydaním treba na skutočnom telefóne vybrať obec a pozrieť predpoveď.

## Rýchlosť

500 poznámok, procesor spomalený 6×, bez siete, šesť behov z každého, na stroji pracovali aj iní (záťaž 2,1). Meralo sa od otvorenia stránky po vykreslenie.

| ms | stredná hodnota | najmenej a najviac |
| --- | --- | --- |
| otvorenie poznámkami pred Prehľadom (c3d3bf7) | 1 630 | 1 423–1 915 |
| otvorenie poznámkami teraz | 1 634 | 1 571–2 733 |
| otvorenie Prehľadom | 1 719 | 1 453–2 116 |
| prechod na Prehľad v bežiacej aplikácii (sedem ťuknutí) | 105 | 62–358 |

Po zlúčení s upozorneniami a `praca/cas` (päť behov, striedavo, záťaž 4,8): poznámky pred Prehľadom 1 906 (1 303–2 201), poznámkami teraz 1 287 (1 119–2 865), Prehľadom 1 417 (1 297–2 085). Rozsahy sa prekrývajú, takže to znamená len „nespomalilo sa“. Pri záťaži 6,9 trvalo jedno otvorenie Prehľadom v Skúšobni 4,7 s; tá preto čas otvorenia len vypisuje a stráži prechod na Prehľad (do 1 s).

**Prehľad samotný je na obrazovke hlboko pod sekundu.** Studené otvorenie celej aplikácie na tak spomalenom procesore pod sekundu nie je a nebolo ani s poznámkami; Prehľad k nemu pridáva menej, než je rozdiel medzi behmi. Prvá obrazovka má 92 kB z 95, ostatné časti aj s upozorneniami 434 kB (strop zvýšený zo 420 na 450).

## Rozhodnuté bez vlastníka

1. Existujúcim ľuďom sa Prehľad neotvára sám a lišta sa im nepohne; ponúkne ho karta.
2. Prehľad sa nedá vypnúť ako Nákupy; kto ho nechce, má ho pod „Viac“.
3. Hlavička je „Prehľad“, pozdrav je v paneli Dnes, aby sa dal vypnúť a presunúť.
4. „Prehľad dňa“, príslovia, odpočítavanie a zápis jedným riadkom z plánu tu nie sú; zapisuje sa tlačidlom „Zapísať“ ako inde.
5. Poradie panelov sa mení šípkami rovnako ako lišta; ťahanie prstom z plánu nie je, šípky fungujú aj s čítačkou a klávesnicou.

Stráži to časť `z` v `skusky/skusky.py`, `app/test/prehlad.test.ts` a `packages/jadro/test/sviatky.test.ts`.
