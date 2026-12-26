# 0013 – Rozpočet

- Stav: návrh z 23. 12. 2026, čaká na súhlas koordinátora. Kde zadanie nechalo voľnosť, rozhodol pomocník ROZPOCET; také miesta sú v časti „Rozhodnuté bez vlastníka“.
- Je to prvá časť M14. Banka, import výpisu, účtenky, viac mien naraz, ciele sporenia a vreckové v nej nie sú. **Aplikácia nikdy nehodnotí, na čo ľudia míňajú, a neradí, ako šetriť.**

## Čo je na obrazovke

| Obrazovka | Čo ukáže |
| --- | --- |
| Rozpočet (`#/rozpocet`) | pole na zápis, mesiac (prijaté, minuté, ostáva), platby na zaplatenie, kategórie s pruhom, šesť mesiacov, zápisy po dňoch; prázdna má jedno pole a jeden príklad |
| kategória (`#/rozpocet/kategoria/<Id>`) | zápisy kategórie v zvolenom mesiaci a jej limit |
| Kategórie a limity (`#/rozpocet/kategorie`) | všetky kategórie, limity, vlastná kategória |
| Pravidelné platby (`#/rozpocet/platby`) | platby podľa toho, kedy sú na rade; „Zaplatené“ len pri tej, ktorá je na rade |
| okná | zápis, platba, kategória, nastavenie (mena, začiatok mesiaca), uloženie tabuľky |
| Prehľad | panel „Rozpočet“, koľko tento mesiac ostáva; **vypnutý, kým si ho človek nezapne** |

- **Zápis jedným riadkom** („23,40 potraviny“, „nájom 550“, „mzda 1 200“, „včera 12.50 obed“, „vratka 15 topánky“, „+50 predaj“) sa na nič nepýta. Čo sa rozpoznalo, svieti na štítkoch; ťuknutím sa zmení. Tri naposledy použité kategórie sú na jedno ťuknutie.
- **Limit** je dráha pruhu a pod ňou veta: „ostáva 23 € z 100 €“, „limit 100 € je vyčerpaný“, „prekročené o 12,50 €“. Farba to len opakuje. Pruh bez limitu porovnáva kategórie medzi sebou a dráhu nemá.
- **Graf** je z obyčajných prvkov stránky, bez knižnice. Prijaté má obrys, minuté plnú výplň; čítačka má tabuľku. Ukáže sa, až keď je čo porovnať.
- **Šírka** sa meria v písme: tablet a počítač majú dva stĺpce, pri dvojnásobnom písme jeden.

## Rozpoznanie zápisu

Čisté funkcie v `app/src/moduly/rozpocet` (`rozpoznaj.ts`, `slova.ts`), päť jazykov, nič sa neposiela.

- **Suma** sa skladá zo znakov, nie z desatinného čísla. Prednosť má číslo s menou, potom s centmi, potom na konci riadka. Trojica za oddeľovačom sú tisíce („1.200“, „1 200“). „2 ks“, „1,5 l“ ani „benzín 95“ suma nie sú.
- **Deň:** dnes, včera, predvčerom, „20. 12.“, „30. novembra“; bez roka platí najbližší. „12.10“ je suma, a dňom sa stane, len keď je v riadku ešte iná suma.
- **Kategória:** čo človek naposledy zvolil pri tej istej poznámke, potom vlastná kategória, potom slovník. Neznáme slovo ide do Ostatných.

## Dáta

Polia sú v 0001 §5 (M14).

- **V priestore je jeden rozpočet a nič sa nezakladá.** Id je odvodené, takže dvaja, čo začnú naraz bez internetu, píšu do toho istého. Súkromný je v mojom priestore, spoločný v rodine v okruhu `dospeli`.
- **Súčty sa neukladajú.** Sumy sú celé centy alebo haliere, nič sa nezaokrúhľuje.
- **Vstavané kategórie** (13 výdavkov, 3 príjmy) nemajú názov v dátach; povie sa v jazyku toho, kto sa pozerá. Po zmazaní kategórie sú jej zápisy v Ostatných a po jej obnovení zasa v nej.
- **Pravidelná platba** pripomienku nevyrába, plán upozornení si ju odvodí. „Zaplatené“ zapíše výdavok **ku dňu splatnosti** a platbu posunie. Dvaja naraz vyrobia jeden výdavok, aj keď jeden z nich splatnosť v tom mesiaci medzitým posunul; „Vrátiť“ zruší len moje „Zaplatené“, nie to druhé. 31. je v kratšom mesiaci posledný deň.
- **Export, dovoz, kôš 30 dní a spojenie účtov** platia aj pre rozpočet.

## Kto čo vidí

- Súkromný rozpočet len ja. Je predvolený a obrazovka hovorí, kto ju vidí.
- Spoločný len dospelí. **Dieťa a spoločné zariadenie nemajú dokument ani kľúč**, nie je to len skryté; modul v ponuke nemajú vôbec. Okruh `dospeli` skúšajú R2, R3, R17, R34, S20 a S27, pre rozpočet R60 a časť q2.
- Server vidí to isté čo inde: že sa niečo zmenilo, nie čo. Do chýb ani do „Napíš nám“ suma a poznámka nejdú.

## Upozornenia

| Čo | Kedy | Čo povie |
| --- | --- | --- |
| platba | o 8:00, 3 dni vopred (dá sa zmeniť alebo vypnúť); aj v zavretej aplikácii | „Nájom“, „Pravidelná platba, o 3 dni“; s „Neukazovať, o čo ide“ len „Pravidelná platba“. **Nikdy suma.** |
| limit | pri 80 % a 100 %, raz za mesiac na zariadenie, **len v otvorenej aplikácii** | „Potraviny“, „Minutých je 80 % limitu“ |

Limit na server nejde: aj čas, kedy by zvonil, by prezradil, ako ľudia míňajú.

## Tabuľka

UTF-8 s BOM, bodkočiarka, dátum `RRRR-MM-DD`, výdavok so znamienkom mínus, aby sa stĺpec dal sčítať. Desatinná čiarka, po anglicky bodka. Poznámka, ktorá sa začína ako vzorec, dostane apostrof, aby ju tabuľka nespustila.

## Rozhodnuté bez vlastníka

1. **„Ostáva“ je vidno, len keď v mesiaci niečo prišlo.** Kto príjmy nezapisuje, videl by stále len záporné číslo.
2. Mena sa predvolí podľa jazyka: česky koruny, inak eurá. Po zmene meny sa sumy neprepočítajú.
3. Suma v inej mene („500 Kč“ v rozpočte v eurách) sa uloží so svojou menou a do súčtov sa neráta; obrazovka to povie. To isté po spojení dvoch účtov; limity sa vtedy neprenášajú.
4. Presunúť medzi dospelých sa dá jeden zápis aj celý rozpočet, späť len po jednom. Celý sa pýta, lebo sa naraz vrátiť nedá, a otázka povie, že ostatné moje zariadenia majú byť najprv na internete.
5. V spoločnom rozpočte sa ako platiaci zapíše ten, kto píše; v okne sa to dá zmeniť.
6. Platba, ktorú nikto neoznačil ako zaplatenú, sa ozve aj ďalší mesiac.
7. Odchod z rodiny si spoločný rozpočet nenesie. Dovoz zálohy ide do súkromného.
8. Modul je pod „Viac“, lišta sa nikomu nepohne. Dá sa vypnúť; s ním zmizne panel aj upozornenia, údaje ostanú.
9. Z pôvodného M14 nie je koláčový graf (kategórie s pruhom hovoria to isté čitateľnejšie), porovnanie s minulým rokom, prenos zostatku limitu ani platba, ktorá sa zapíše sama.
10. Strop ostatných obrazoviek v `velkost.ts` je 630 kB; rozpočet pridal asi 45 kB, prevažne texty a slovník v piatich jazykoch.

## Čo platí, keď sa dvaja stretnú, a známe obmedzenia

Z nezávislej kontroly 24. 12. 2026 (R90 až R92, časť q2). Opravené:

- **Rýchly zápis povie, čí rozpočet to je** (kto má len svoj, nevidí nič navyše). Štítok „Len ja“ alebo „Dospelí“ sa ťuknutím prepne, len pre tento zápis. Začína sa v rozpočte, ktorý bol otvorený naposledy. **Čo vyzerá ako darček, začína sa v „Len ja“:** slovo darček, nápad na darček, ktorý som ešte nedal, alebo človek, ktorý má do 31 dní svoj deň. Oznam povie, kam zápis išiel, a „Otvoriť“ otvorí práve ten rozpočet.
- Dva nájmy v jednom mesiaci, zaplatené bez výdavku a zamenená mena: pravidlá sú v 0001 §5 (M14).
- Z výdavku v inej mene vznikne pravidelná platba v tej istej mene.

Vedome neopravené:

1. **Presun celého rozpočtu, kým moje druhé zariadenie píše bez internetu.** Čo na ňom medzitým vzniklo, ostane v súkromnom rozpočte, a oprava staršieho zápisu sa neprenesie. Dodatočné presúvanie by samo, bez ťuknutia, menilo rozpočet, ktorý vidia aj iní, a mohlo by prepísať opravu, ktorú v ňom medzitým urobil druhý dospelý. Človeku to povie otázka pred presunom.
2. Splatnosť, ktorú druhý bez internetu posunie **do iného mesiaca**, sú dve platby. Či je to ten istý nájom, sa z údajov zistiť nedá; radšej zápis navyše, ktorý vidno, než chýbajúci.
3. Kto „Zaplatené“ vráti až potom, čo druhý zaplatil ďalší mesiac, má výdavok v koši, ale platba sa nevráti: pamätá si len jeden deň.
4. Limity kategórií sa rátajú v mene rozpočtu, aj keď ich niekto nastavil v rozpočte, ktorý začal v inej.

## Neoverené

- **Skutočný Excel a iPhone:** tvar tabuľky stráži test, súbor nikto v Exceli neotvoril; ukladanie na iPhone cez okno zdieľania je skúšané len ako cesta v kóde.
- **Skutočná čítačka a skutočný telefón:** skúšané v Chrome na počítači.
- **Slovník** kategórií v nemčine a ruštine nečítal rodený hovoriaci.
- **Upozornenie na platbu v zavretom telefóne** ide rovnakou cestou ako pripomienky (0009); s platbou je overený plán a balík, nie skutočné doručenie.
