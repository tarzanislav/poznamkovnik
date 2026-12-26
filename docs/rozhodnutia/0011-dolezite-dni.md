# 0011 – Dôležité dni a darčeky

- Stav: návrh z 23. 12. 2026, čaká na súhlas koordinátora. Kde zadanie nechalo voľnosť, rozhodol pomocník DNI; také miesta sú v časti „Rozhodnuté bez vlastníka“.
- Nový dokument `ludia` je **len v súkromnom priestore**. Server o ňom vie to isté čo o poznámkach: že existuje a aký je veľký (0002). V rodine prístup k nemu skončí kódom `este_nie_je`.

## Čo je na obrazovke

| Obrazovka | Čo ukáže |
| --- | --- |
| Dôležité dni (`#/dni`) | jedno pole, veta „Vidíš to len ty“, najbližších 60 dní, plány darčekov, ľudia podľa abecedy; dni bez človeka, ktoré sú ďalej než 60 dní, dolu |
| človek (`#/dni/<Id>`) | jeho dni, či a ako príde upozornenie, darčeky, čo už dostal, veľkosti a poznámky |
| plán (`#/dni/plan/<Id>`) | koľko už stojí a koľko ostáva z rozpočtu, kto ešte nič nemá, kto bol v pláne naposledy a teraz chýba |
| Prehľad | panel „Dôležité dni“ na dnes a zajtra, ostatné dni v agende na sedem dní |

- **Zápis jedným riadkom:** „Katka, sestra, 12. 3. 1985“. Meno, vzťah, dátum aj meniny svietia ako štítky ešte pred uložením a ťuknutím sa dajú zmeniť; aplikácia sa na nič nepýta. „Výročie svadby 3. 12. 2001“ založí výročie. Jediný prípad, keď sa otvorí okno, je výročie bez dňa: nemalo by sa kedy pripomenúť.
- **Vek a okrúhle roky** len vtedy, keď je známy rok. Okrúhle sú desiatky, od päťdesiatky aj päťky; pri výročiach každých päť rokov.
- **29. február** je v nepriestupnom roku 28. februára.
- **Darček** ide jedným tlačidlom: nápad → kúpené → zabalené → odovzdané; späť sa ide v úprave alebo cez „Vrátiť“. Podobný darček z minulosti ohlási ešte pred uložením, uložiť sa dá aj tak. Cena je v eurách alebo korunách; **meny sa nesčítajú**, sú vedľa seba a rozpočet ráta len ceny vo svojej mene.
- **Do nákupu** ide darček vždy len na vlastný zoznam, nikdy na rodinný: tam by ho videl aj ten, pre koho je.

## Upozornenia

Idú tou istou cestou ako pripomienky (0009): jeden plán v jadre, tiché hodiny, web, iPhone, Android aj pruh v aplikácii. **Žiadne záznamy pripomienok nevznikajú**, plán si dni odvodí z ľudí. Zmena dátumu alebo zmazanie človeka sa preto prejaví všade samo.

| Deň | Kedy (ráno o 8:00) | Ako |
| --- | --- | --- |
| narodeniny, výročie, iný deň | 14 dní vopred, deň vopred a v ten deň | ako pripomienka |
| meniny | v ten deň | ako pripomienka |
| deň spomienky a narodeniny človeka, ktorý už nežije | v ten deň | **ticho:** bez zvuku, bez slova „narodeniny“, bez gratulácie |

- Dá sa zmeniť pre všetkých aj pri jednom človeku: v ten deň, 1, 3, 7, 14 a 30 dní vopred, viac naraz alebo nič.
- **Kto aplikáciu otvorí neskoro:** upozornenie platí, kým nepríde ďalší krok, a po dni samom ešte dva dni („Včera, narodeniny, 42 rokov“). Deň spomienky sa neskoro nehlási a nikdy nie je „zmeškaný“.
- Kto človeka práve zapísal, toho aplikácia hneď neupozorní na krok, ktorý už prešiel; deň vidí na obrazovke. Keď však dátum doplní človeku zapísanému skôr, ozve sa hneď, ak do dňa ostáva menej než 14 dní.
- Štrnásť dní vopred je v texte „Čas vybrať darček“, len keď pre človeka ešte nič nie je kúpené.
- Modul sa dá vypnúť; s ním prestanú aj upozornenia, pripomienky ostanú.
- Narodeniny sa opakujú každý rok, preto má plán vždy „čo ešte príde“. Kto aplikáciu asi štyri týždne neotvorí, dostane výzvu „Otvor Poznámkovník“ (0009 B1), aj keď nemá žiadnu pripomienku.

## Meniny a zdrobneniny

Meno sa hľadá v kalendári z 0010 podľa krajiny zvolenej v Prehľade (inak podľa jazyka); pri človeku sa dá vybrať deň aj z druhej krajiny, vlastný deň alebo „Nesledovať“. Meno s viac dňami dostane prvý v roku, ostatné sú v ponuke.

`obsah/meniny/zdrobneniny-sk.json` (220 mien, 613 tvarov) a `zdrobneniny-cz.json` (241 mien, 557 tvarov) sú **vlastná práca**, napísaná bez prevzatého zoznamu; licencia je tá istá ako pri ostatnom obsahu (CC BY-SA 4.0). Test stráži, že každé meno, na ktoré zdrobnenina ukazuje, v kalendári naozaj je. Tvar, ktorý môže patriť viacerým menám, má to bežnejšie a deň sa dá zmeniť.

Neúplné: české Josefa a Vladimíra deň nemajú, lebo sa na ňom zdroje v 0010 nezhodli. Nemčina, angličtina a ruština meniny nemajú, kým si človek nezvolí Slovensko alebo Česko.

## Dáta

Polia sú v 0001 §5 (M8). Čo sa oproti pôvodnému návrhu pridalo a prečo:

- **`osoby.meniny`**: deň z kalendára sa ukladá pri človeku. Kalendár je v obrazovke, plán upozornení v jadre; keby si deň počítalo každé zariadenie samo, dve verzie kalendára by mali dva plány.
- **`osoby.kroky_dni`, `osoby.kroky_menin`** a v nastaveniach účtu `kroky_narodenin`, `kroky_menin`: chýba = ako pre všetkých, prázdne = neupozorniť.
- **`darceky.plan`**: darček patrí plánu, nie roku; súčet plánu je súčet jeho darčekov a nikde sa neukladá.
- **`plany.osoby`** sa mení po jednom človeku (`zmenOsoby`). Zápis celej mapy našla náhodná séria R53 ako chybu: keď dvaja naraz pridali každý iného, jeden zmizol.

Export a import zálohy, spojenie účtov, kôš a „z novšej verzie“ platia aj pre tieto záznamy.

## Rozhodnuté bez vlastníka

1. Modul je pod „Viac“, lebo lišta má miesto pre štyri. Dá sa presunúť na lištu.
2. Na spoločnom rodinnom zariadení nie je vôbec: súkromný priestor tam nikto nemá.
3. Vo vyhľadávaní ľudia zatiaľ nie sú; zoznam je podľa abecedy.
4. Ten istý človek zapísaný dvakrát sa nespája, dá sa zmazať.
5. V pláne sa predvyberú ľudia z minulého plánu rovnakého mena („Vianoce 2026“ → „Vianoce 2025“); bez neho všetci, ak ich je najviac osem.
6. Kto je v pláne prvý raz bez darčeka, je navrchu a pod rukou neodskočí, ani keď mu nápad pribudne.
7. Priezvisko sa oddelí od mena, keď je krstné meno známe z kalendára; inak ostane všetko menom.
8. Možnosť 1. marca namiesto 28. februára nie je.
9. Kúpený darček sa z nákupného zoznamu sám neodškrtne a naopak; sú to dve samostatné veci.

## Neoverené

- **Skutočný telefón:** tichý deň spomienky na Androide (skúšané v testoch rozvrhu, nie na zariadení) a pole `silent` na iPhone.
- **Doručenie narodenín od servera po zavretý telefón** v jednom kuse: jadro, server a pomocný skript majú každý svoj test, spolu až do 8:00 v Skúšobni nečakajú.
- **Jazyk:** vzťahy a mesiace v rozpoznávaní pre češtinu, angličtinu, nemčinu a ruštinu a texty v nich prečíta až rodený hovoriaci (`docs/slovnik.md`).

## Veľkosť

Prvá obrazovka sa nezmenila (strop 95 kB drží). Ostatné časti majú 484 kB, strop je zvýšený zo 450 na 500 (s Receptami potom na 550, 0012): modul s textami piatich jazykov a zdrobneninami dvoch krajín. Do zariadenia sa sťahuje len vlastný jazyk a krajina, až pri otvorení modulu.

Strážia to časti `o` a `o2` v `skusky/skusky.py`, veľké písmo časť `r`, testy R48 až R53 (`docs/testy-jadra.md`) a `app/test/zapis-dni.test.ts`.
