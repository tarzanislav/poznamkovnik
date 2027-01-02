# 0032 – Mladý pokladník (cvičná predajňa)

- Stav: návrh z 2. 1. 2027, čaká na obrázky od ChatGPT (balík 14, hárky 130 až 155). Kód sa ešte nepíše.
- Vlastník: „simulácia práce na reálnej pokladni… nastavený pre pokročilých… študijný odbor Obchodná prevádzka – príprava, predaj a skladovanie tovaru… aj sklad a skladové zásoby, inventarizácia a všetko, čo s daným odborom súvisí – ide o maloobchod, nie veľkoobchod… dala používať aj na interaktívnej tabuli.“
- Miesto: Oddych → Mladý objaviteľ, id `pokladnik`.

## Čo to je

Jedna vymyslená predajňa potravín, v ktorej sa dá odpracovať celá cesta tovaru: objednať, prevziať, uskladniť, vyložiť, naceniť, predať, zrátať. Nie je to sada kvízov. Všetko stojí na **jednom účte zásob a peňazí**: čo žiak predá, ubudne z regálu; čo zle prevezme, nájde o dva dni v regáli po záruke; čo zle namarkuje, ukáže sa ako manko pri inventúre. Chyba sa netrestá, ale má následok a dá sa dohľadať.

Predajňa sa volá **Cvičná predajňa**. Názvy, logá, farby, obaly ani obrazovky skutočných reťazcov sa nenapodobňujú. Na každom doklade je „CVIČNÝ DOKLAD“.

## Pre koho

| Režim | Pre koho | Čo v ňom je |
|---|---|---|
| Malý obchodík | deti asi od 4 rokov | maľovaný stánok, nájdi tovar, odváž, zaplať celými mincami; bez čítania a bez pravidiel |
| Pokladník | ktokoľvek | pokladňa s pomocou: čo treba stlačiť, sa rozsvieti |
| Odbor | žiaci odboru, **predvolený** | všetko nižšie, bez pomoci, s vyhodnotením podľa činností |

## Podľa čoho je obsah

Štátny vzdelávací program skupiny 64 Ekonomika a organizácia, obchod a služby II, dnes odbor **6442 K obchodný pracovník**. Absolvent má vedieť objednať, prevziať, uskladniť, ošetriť a pripraviť tovar na predaj, sledovať záručnú dobu, aranžovať, inventarizovať, obslúžiť a poradiť, pracovať s pokladnicou, viesť doklady, vybaviť reklamáciu a dodržať hygienu a bezpečnosť práce. Z toho sú stanice:

| Stanica | Čo sa v nej robí | Na čom sa dá pokaziť |
|---|---|---|
| 1. Pokladňa | skenovanie, kód ručne, váženie s číslom tovaru, množstvo, storno položky, zľava, záloha za fľašu, hotovosť s výdavkom, karta, QR platba, časť tak a časť tak, doklad | zlý výdavok, zabudnutá záloha, dvakrát naskenované, nepreverený vek |
| 2. Začiatok a koniec smeny | počiatočný stav, odvod tržby, denná uzávierka, prepočet podľa nominálov, manko a prebytok | rozdiel treba vysvetliť, nie zamiesť |
| 3. Príjem tovaru | objednávka, dodací list a skutočnosť vedľa seba; kusy, obal, dátum, teplota; prijať, prijať s výhradou, odmietnuť; príjemka | chýbajúca prepravka, rozmrazený tovar, krátky dátum |
| 4. Sklad | kam čo patrí (suchý sklad, chladnička, mraznička, drogéria zvlášť), ťažké dole, najprv ide von to, čomu skôr končí dátum; skladová karta | drogéria pri múke, mäso mimo chladu |
| 5. Vykladanie | nové dozadu, staré dopredu; vyradenie po dátume; plán regálu; cenovka s jednotkovou cenou | prehodené poradie, stará cenovka |
| 6. Ceny | nákupná cena, obchodné rozpätie, DPH, predajná cena, prirážka a marža (nie je to to isté), zľava z najnižšej ceny za 30 dní | počítanie zľavy zo zlej ceny |
| 7. Objednávka | denný predaj, zásoba, dodacia lehota, poistná zásoba, trvanlivosť | prázdny regál alebo odpis |
| 8. Inventúra | spočítať skutočnosť, porovnať s evidenciou, vyčísliť rozdiel, **nájsť príčinu v dokladoch** | prepočet zameneného tovaru, zabudnutý odpis |
| 9. Zákazník | pozdrav, rada, hľadanie tovaru, nahnevaný zákazník, zákazník s bielou palicou, reklamácia a potvrdenie o nej, vrátenie peňazí | odpoveď, ktorá je v poriadku, ale nepomôže |
| 10. Hygiena a bezpečnosť | nájdi osem nebezpečenstiev v predajni a v sklade, dvíhanie, paletový vozík, denný záznam teplôt | |
| **Celá smena** | všetko naraz, 10 až 20 minút, udalosti prichádzajú samy | |

Ku každej stanici je najprv krátka ukážka, potom úloha a vždy ten istý lístok na konci: čo bolo správne, čo nie a prečo.

## Interaktívna tabuľa a trieda

- Na celú obrazovku bez ponuky aplikácie, veľké plochy na prst, všetko dôležité v dosahu (dolné dve tretiny), nič sa neťahá cez celú tabuľu bez možnosti ťuknúť dvakrát.
- **Dvaja pri tabuli:** jeden je zákazník (vyberá tovar, platí, má požiadavku na kartičke), druhý pokladník. Trieda vidí doklad a hľadá chybu.
- **Učiteľ si navolí úlohu:** stanicu, počet zákazníkov, čo sa má pokaziť, bez času alebo s časom. Rovnaké číslo úlohy dá na každom počítači rovnaké zadanie, takže sa dá porovnávať aj písať na známku.
- **Skutočná čítačka kódov:** obyčajná USB čítačka sa správa ako klávesnica, takže funguje bez inštalácie. Aplikácia vytlačí cvičné kartičky tovaru s kódom z rozsahu určeného na vnútornú potrebu predajne (začína sa číslicou 2), nie s kódmi skutočných výrobkov.
- Výsledky ostávajú v zariadení. Mená žiakov sa nezadávajú a nikam sa neposielajú.

## Pravidlá, ktoré sú v zákone

Každé číslo je v jednej tabuľke (`pravidla.ts`) s dňom overenia a zdrojom, nikdy nie rozhádzané v kóde. Pred každým vydaním sa prejde. Pravidlá sú slovenské a aplikácia to v každom jazyku povie.

| Pravidlo | Hodnota | Overené |
|---|---|---|
| DPH | 23, 19 a 5 %; od roku 2026 sladkosti, slané pochutiny a sladené nápoje 23 % | 2. 1. 2027 |
| Zaokrúhlenie hotovosti | na 5 centov; 1 a 2 dole, 3 a 4 na 5, 6 a 7 na 5, 8 a 9 hore; 1 až 2 centy spolu sú 5; karta sa nezaokrúhľuje | 2. 1. 2027 |
| Bezhotovostná platba | musí byť možná pri sume nad 1 € (od 1. 5. 2026) | 2. 1. 2027 |
| Údaje na doklade | podľa zákona 384/2025 (kód pokladnice, QR kód, číslo, čas, tovar, sadzby, zaokrúhlenie, spolu) | 2. 1. 2027 |
| Záloha za plastovú fľašu a plechovku | 0,15 €, obal so značkou Z, nestlačený | 2. 1. 2027 |
| Hlbokozmrazené potraviny | −18 °C a menej, krátko najviac o 3 °C viac (vyhláška 99/2012) | 2. 1. 2027 |
| Chladené potraviny | rozhoduje teplota napísaná na obale, preto ju má každý cvičný výrobok | pravidlo návrhu |
| Zľava | pri zlacnení sa uvádza najnižšia cena za 30 dní pred ním | 2. 1. 2027 |
| Vybavenie reklamácie | bezodkladné potvrdenie o vytknutej chybe, oprava najneskôr do 30 dní, ak dlhšiu lehotu neodôvodní vec mimo predajcu | 2. 1. 2027 |
| Alkohol a tabak | do 18 rokov sa nepredáva | **znenie zákona treba ešte prečítať** |
| Energetické nápoje | do 16 rokov; zdroje sa líšia v tom, od kedy platí | **treba overiť v Zbierke zákonov** |
| Záloha za sklenenú fľašu | | **treba overiť** |

Čo je „treba overiť“, do aplikácie nejde, kým nie je overené.

## Čo to nebude

- Nie je to skutočná pokladnica, nič neposiela finančnej správe a doklad z nej neplatí.
- Nie je to kópia obrazoviek žiadneho reťazca. Kto príde do skutočnej predajne, naučí sa jej systém na mieste; tu sa učí, čo a prečo robí.
- Nenahrádza odborný výcvik a nie je to schválená učebnica. **Odbornú časť má pred vydaním prejsť učiteľ tohto odboru**, tak ako prvú pomoc číta vlastník.
- Na skutočnej interaktívnej tabuli a so skutočnou čítačkou to neviem vyskúšať sám, treba skúšku v triede.

## Obrázky

`docs/obrazky/balik/balik_obchod.py`, 26 zadaní: 72 výrobkov, pokladnica, mince a cvičné bankovky, zákazníci, personál, sklad, poškodený tovar, 10 celých scén. Sú **realistické**, maľovaný je len titulok a Malý obchodík. Na obaloch je prázdna plocha: názov, cenu, kód a dátum kreslí aplikácia, lebo sa menia podľa úlohy a jazyka. Bankovky sú zámerne cvičné (farba a číslo sedia, vzhľad nie), skutočné sa nenapodobňujú.

## Ako sa to postaví

`logika/` bez obrazovky a celá pod testami: tovar a šarže, zásoby, doklad, platba a výdavok, DPH, uzávierka, príjem, inventúra. Peniaze sú celé centy. Zadanie vzniká z čísla úlohy, aby sa dalo zopakovať. Obrazovky sú nad tým.

1. **Pokladňa, začiatok a koniec smeny, Malý obchodík, tabuľa a čítačka.** Dá sa vydať samo.
2. **Príjem, sklad, vykladanie, ceny, inventúra.**
3. **Objednávka, zákazník, hygiena a bezpečnosť, celá smena.**

Veľkosť: obrázky asi 2 až 3 MB, sťahujú sa až pri otvorení; základ aplikácie nenarastie.
