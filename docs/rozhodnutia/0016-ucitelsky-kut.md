# 0016 – Pre učiteľov

- Stav: návrh z 24. 12. 2026, čaká na súhlas koordinátora. Kde zadanie nechalo voľnosť, rozhodol pomocník UCITEL; také miesta sú v časti „Rozhodnuté bez vlastníka“.
- **Aplikácia je pre rodiny, preto je časť vypnutá, kým si ju učiteľ nezapne** v Nastaveniach. Je len po slovensky a po česky, v ostatných jazykoch sa neponúka. Na spoločnom rodinnom zariadení a u dieťaťa nie je.
- **O žiakoch sa aplikácia na nič nepýta a miesto na ich údaje v nej nie je:** žiadne mená, známky, dochádzka ani zoznamy tried. Veta o tom je stále na obrazovke pri poradách. Stráži to test: v module je jediné pole na písanie, hľadanie v odkazoch.

## Čo je na obrazovke

| Kde | Čo ukáže |
| --- | --- |
| Pre učiteľov (`#/ucitel`, pod „Viac“) | najbližšie prázdniny a o koľko dní, počas prázdnin kedy do školy; koniec polroka a vyučovania; kraj alebo okres |
| Čo teraz príde vhod | úlohy, ktoré sa v tomto čase roka zvyknú robiť; plusom z nich je pripomienka, krížikom zmiznú, samo nevznikne nič |
| Porady a akcie | päť tlačidiel (porada, pedagogická rada, rodičovské združenie, školská akcia, dozor) a najbližšie z nich |
| Dôležité termíny | maturita, prijímačky, Testovanie 9: deň, odkaz na oficiálny zdroj, deň overenia a zvonček, ktorý z termínu urobí pripomienku. Prešlé tam nie sú. Len pre Slovensko. |
| Celý školský rok (`#/ucitel/rok`) | všetky obdobia pod sebou, jarné prázdniny všetkých krajov alebo okresov; z počítača tlač na jednu stranu A4 |
| Odkazy pre učiteľov (`#/ucitel/odkazy`) | 32 odkazov s hľadaním, oblasťou a krátkym vlastným opisom |
| Prehľad, panel „Prázdniny“ | „Polročné prázdniny, o 20 dní“, počas nich „do školy o 3 dni“; má ho aj rodič, pozri nižšie |

- **Kraj alebo okres sa vyberá raz** a platí na všetkých zariadeniach účtu. Kým nie je zvolený, jarné prázdniny sa neukážu a obrazovka aj panel povedia prečo; cudzie by mýlili.
- **Prázdniny pre rodičov (26. 12. 2026):** panel si v „Upraviť Prehľad“ zapne ktokoľvek so slovenčinou alebo češtinou, aj dieťa; učiteľská časť na to netreba. Sám sa neukáže a aplikácia sa naň nepýta. Kraj sa vyberá hneď pod prepínačom, ako obec pri počasí. Z panela sa ide na celý školský rok. Učiteľ má panel zapnutý hneď a vypnúť ho môže. Na spoločnom zariadení nie je, lebo kraj je v nastavení účtu.
- **Do školy** sa ráta: prvý deň po prázdninách, ktorý nie je víkend, sviatok ani ďalšie prázdniny. Pre Slovensko to test porovnáva s dňami nástupu od ministerstva. Víkend na konci prázdnin sa ráta ešte k nim.
- **Tlač** má dvanásť mesiacov, vyznačené prázdniny, sviatky a koniec polroka a pod nimi dátumy. Rozlíši sa to aj na čiernobielej tlačiarni. Porady človeka na papieri nie sú, lebo býva na nástenke.

## Porady a termíny sú obyčajné pripomienky

**Nový druh záznamu ani nové pole nepribudli.** Druh udalosti sa spozná podľa názvu, tak ako druh termínu v Pripomienkach (`druhUdalosti` v `udaje.ts`). Preto:

- medzi školskými je aj „dozor na chodbe pozajtra 7:30“ napísaný rýchlym zápisom alebo v Pripomienkach,
- k porade sa dá pripojiť poznámka so zápisnicou. Pole `ciel`, do ktorého by sa druh dal uložiť, by to znemožnilo,
- upozornenia, kôš, export, spojenie účtov aj staršie verzie fungujú bez zmeny.

Kto poradu premenuje tak, že v názve žiadne z tých slov nie je, nájde ju len v Pripomienkach.

Rovnako sa podľa názvu a školského roka spozná, že z termínu alebo z návrhu už pripomienka je, aj po prepnutí medzi slovenčinou a češtinou. Zmazaná pripomienka sa ponúkne znova, vybavená nie. Pripomienka z termínu sa ozve týždeň a deň vopred, z návrhu ráno v ten deň.

## Dáta

- Nastavenie účtu `oblast_skoly` (0001 §5 M10): `SK/BA` alebo `CZ/Kladno`. Hodnota, ktorú verzia nepozná, akoby nebola; v dátach ostane.
- `moduly.ucitel`: zapnuté je len pri `true`. Pri ostatných častiach chýbajúci údaj znamená zapnuté. V registri to hovorí `predvoleneVypnuty`, jazyky `jazyky`.
- Skryté návrhy (`ucitel.skryte`) si pamätá len zariadenie.

Strážia to test R75, `app/test/ucitel.test.ts` a časti `u2` a `u3` Skúšobne.

## Odkiaľ sú údaje

Všetky sú v `obsah/skola/`, licencia CC BY-SA 4.0 ako ostatný obsah. Dátumy prevzala aplikácia z vlastných zbierok autora; tie ich majú z oznamov ministerstiev.

| Súbor | Čo v ňom je | Overené |
| --- | --- | --- |
| `rok.json` | prázdniny a dni školského roka 2026/2027, Slovensko podľa krajov, Česko podľa okresov | 31. 10. 2026 |
| `terminy.json` | 21 termínov maturity, prijímacích, záverečných skúšok a Testovania 9, každý s odkazom | 23. 10. 2026 |
| `odkazy.json` | 32 odkazov, len oficiálne inštitúcie a stránky s otvorenou licenciou (v `preco` je jej značka); z obsahu stránok nič neprevzaté | 25. 10. 2026 |
| `ulohy.json` | 17 návrhov, vlastné texty; nie sú to povinnosti zo zákona | – |

- Slovenské prázdniny sú v dvoch zbierkach autora, porovnané 24. 12. 2026 a zhodné. Ministerstvo v tabuľke pri prvom jarnom termíne vynechalo Trenčiansky kraj; v pedagogicko-organizačných pokynoch je.
- České prázdniny sú len v jednej zbierke. Že je v nej všetkých 76 okresov a obe časti Prahy práve raz, stráži test.
- **Údaje platia pre školský rok 2026/2027.** Aplikácia to hovorí na obrazovke a od 1. septembra 2027 prázdniny, termíny ani návrhy neukáže; porady a odkazy ostanú.

**Každý rok do konca augusta** treba vydať nové súbory: prázdniny a deň overenia, termíny skúšok (na jeseň ich ministerstvo dopĺňa), návrhy na september až december (teraz sú od Vianoc do augusta) a prejsť odkazy. Test padne, keď je obdobie mimo roka, kraj chýba alebo návrh padne na víkend.

## Rozhodnuté bez vlastníka

1. V aplikácii sa časť volá **„Pre učiteľov“**, nie „Učiteľský kút“: rovnako v Nastaveniach, na lište aj v nadpise. Dlhší názov sa na lištu nezmestí (najviac 13 znakov).
2. Vypínač je v Nastaveniach samostatne, nie medzi „Zapnuté časti“, kde by ostatným zavadzal.
3. Odkazy sa triedia podľa **oblasti** (zákony, osnovy, na hodinu, skúšky, financie, cudzie jazyky…), nie podľa vyučovacích predmetov: s takou licenciou sú väčšinou stránky pre všetky predmety a väčšina predmetov by bola prázdna.
4. České termíny maturity a prijímacích skúšok tu nie sú, lebo ich zbierka autora nemá. Aplikácia to povie a odkáže na ministerstvo.
5. Zmeny v zozname maturantov a podobné úlohy školského koordinátora medzi termínmi nie sú.
6. Prázdniny školského roka 2027/2028 už ministerstvo ohlásilo, ale nie sú tu: termíny skúšok k nim ešte nie sú a zadanie hovorí o jednom roku.
7. Pri porade sa hodina nepredvyplní. Zlý odhad, ktorý si nikto nevšimne, je horší než pripomienka ráno v ten deň.
8. Strop ostatných obrazoviek v `velkost.ts` je 715 kB (bol 685, skutočnosť 701 po zlúčení s praca/celok); časť pridala 28 kB. Kým ju niekto nezapne, jej obrazovka sa nenačíta ani vopred.

## Neoverené

- **Dátumy znova na stránkach ministerstiev:** z tohto stroja sa otvoriť nedali. Platí to, čo zbierky autora overili v októbri 2026.
- **Odkazy:** že dnes vedú tam, kam majú, sa odtiaľto overiť nedalo; adresy sú z októbrového registra.
- **Návrhy úloh** nečítal žiadny učiteľ. Čo má v nich pribudnúť alebo zmiznúť, povie až prax.
- **Češtinu** nečítal rodený hovoriaci.
- **Skutočná tlačiareň, iPhone a Android:** tlač je overená ako súbor PDF v Chrome, obrazovky v Chrome na počítači.
