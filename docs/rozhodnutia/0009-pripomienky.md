# 0009 – Pripomienky a Strážca termínov

- Stav: návrh koordinátora 23. 12. 2026. Vlastník o 12:08 schválil všetky ďalšie moduly po poradí; tento je prvý. Pred programovaním upozornení (časť B) ho prejde nezávislá kontrola.
- Dáta a rozhranie sú hotové od začiatku: 0001 §5 (M7), `rozhranie.ts` (`Pripomienka`, `Termin`, `PridelitelnaKolekcia`). Tu je len to, čo v nich nie je: ako sa upozornenie dostane k človeku a ako modul vojde do aplikácie.

## Zásada

**Aplikácia nikdy nesľúbi upozornenie, ktoré nevie doručiť.** Pri prvej pripomienke jednou vetou povie, čo na tomto zariadení príde aj so zavretou aplikáciou a čo nie. Server sa nedozvie, čo sa pripomína.

## A. Čo sa ráta v zariadení (jadro)

1. **Jediná čistá funkcia `planUpozorneni(teraz, záznamy, nastavenia)`** vráti zoznam `{ kluc, kedy, druh, uroven, záznam }` na najbližších 14 dní. Nič iné upozornenia neplánuje; Android, web aj otvorená aplikácia berú to isté. `kluc` = Id záznamu, výskyt a predstih, preto sa jeden výskyt na zariadení ukáže najviac raz.
2. **Pre koho:** pridelené mne, moje bez „Komu“ a spoločné bez „Komu“. Pridelené niekomu inému nie.
3. **Opakovanie:** podmnožina RRULE z plánu. Ráta sa v miestnom čase, nie pripočítavaním hodín: „každý deň o 7:00“ je o 7:00 aj po zmene času; 2:30 v noci prechodu na letný čas je o 3:00; 31. deň v kratšom mesiaci sa vynechá podľa RFC 5545, „posledný deň“ je `BYMONTHDAY=-1`.
4. **Tiché hodiny:** čo v nich vychádza, príde naraz po ich konci ako jeden súhrn. Po dlhšom vypnutí jeden súhrn „Zmeškané“, nie desiatky okien.
5. **Čo zaznelo, sa nesynchronizuje** (0001 §6). Vybavené a odložené áno, takže po potvrdení na mobile zmizne upozornenie aj na počítači.
6. **Strážca** používa ten istý plán: predstih podľa kategórie, po 72 hodinách bez odozvy výraznejšie, od 3 dní pred termínom denne o 8:00, po termíne najviac 7 dní.

## B. Ako sa upozornenie doručí

| Kde | Ako | Bez internetu | Zavretá aplikácia |
| --- | --- | --- | --- |
| otvorená aplikácia | sama, nenápadným pruhom hore; nikdy neprekryje rozpísaný text | áno | – |
| Android (APK) | `AlarmManager` v zariadení, naplánované dopredu, obnovené po reštarte telefónu | áno | áno |
| web a iPhone (z plochy) | Web Push cez náš server | nie | áno |
| bez povolenia | po otvorení „Zmeškané“ a ponuka pridať do kalendára telefónu (`.ics`) | – | nie |

**Web Push bez prezradenia obsahu.** Norma (RFC 8291) šifruje správu kľúčom prehliadača, ktorý ju prijme. Ten kľúč pozná naše zariadenie, takže správu **vopred zašifruje samo** a serveru dá len hotový balík a čas. Server ho v tom čase odovzdá prehliadačovej službe (Google, Apple, Mozilla, Microsoft) a obsah nevidí ani jeden z nich. Dozvie sa: ktoré zariadenie, kedy a ktorá služba.

- `budiky { odber, zoznam: [{ kedy, balik }] }`: zariadenie posiela **celý** zoznam najbližších výskytov naraz (najviac 20 a na 14 dní), nie po jednom. Uloží sa ako **jeden riadok** na zariadenie. Posiela sa len pri zmene plánu a najviac raz za 60 s, pokojnou triedou z 0006.
- Doručuje budík objektu zariadenia; naraz jeden budík, nastavený na najbližší čas. Keď sa pripomienka vybaví inde, iné zariadenie po synchronizácii pošle nový zoznam; kým je zavreté, upozornenie ešte príde.
- Adresa odberu smie viesť len na známe služby (pevný zoznam mien), inak by server volal cudzie adresy.
- Podpisový kľúč pre služby (VAPID) si server vyrobí sám pri prvom použití a nechá si ho. Vlastník nič nevkladá.
- Neplatný odber (404, 410) sa zmaže. Po 30 dňoch bez pripojenia zariadenia sa zmaže zoznam aj odber.
- Denný strop: 40 upozornení na zariadenie, aby sa rozpočet servera nedal minúť.
- Zásady súkromia dostanú vetu: „kedy má ktoré zariadenie dostať upozornenie; čo v ňom je, nevidí“.

**Vedomé obmedzenia:** kto má zavretú aplikáciu, o novej úlohe od iného člena sa dozvie až po otvorení. iPhone doručuje len aplikácii pridanej na plochu a musí to povoliť človek ťuknutím. Na Androide môžu výrobcovia upozornenia zdržať; aplikácia ponúkne krátky návod.

## C. Ako modul vojde do aplikácie

1. **Lišta.** S ďalšími modulmi by sa na telefón nezmestila. Ukáže najviac štyri časti a **Viac**. Predvolene Poznámky, Nákupy, Pripomienky, Rodina; vo Viac je všetko ostatné vrátane Nastavení. Poradie si človek mení v Nastaveniach, platí pre zariadenie. Na počítači ostáva bočný panel so všetkým.
2. **Modul sa dá vypnúť** (`nastavModul`). Vypnutý nezmizne z údajov, len z lišty, a neupozorňuje.
3. **Jedna obrazovka Pripomienky**, dve časti: *Pripomienky* (Zmeškané, Dnes, Zajtra, Neskôr) a *Termíny* (Do 30 dní, Neskôr). Vybavené sú pod čiarou.
4. **Zápis jedným riadkom:** „zajtra 7:00 zobrať kostým“, „každý prvý pondelok 18:00 krúžok“. Rozpozná sa v piatich jazykoch v zariadení, nikam sa neposiela. Čo sa rozpoznalo, ukáže sa ako štítky, ktoré sa dajú ťuknutím zmeniť; nikdy sa neuloží niečo, čo človek nevidel.
5. **Komu:** ten, komu to patrí, vidí „Beriem“ a „Hotovo“; kto pridelil, vidí, či to druhý videl.
6. Pripomienka sa dá pridať aj z poznámky a zo zoznamu a otvorí ich.

## D. Postup

| Krok | Kto | Kedy |
| --- | --- | --- |
| 1. jadro: kolekcie, opakovanie, sviatky, plán upozornení, Strážca, `.ics`, náhrada pre obrazovky | PRIPOMIENKY-JADRO (Extra) | prvé |
| 2. obrazovky, lišta s Viac, zápis jedným riadkom, upozornenia v otvorenej aplikácii | PRIPOMIENKY-OBRAZOVKY (High) | súbežne nad náhradou |
| 3. doručovanie: Web Push, Android | UPOZORNENIA (Extra) | po kontrole časti B |
| 4. nezávislá kontrola B a spotreby servera | žiadosť o Fable | pred krokom 3 |

Vývoj ide na vetve **`dalsia`**, nie na `vyvoj`. Prvá verzia sa tak vydá presne taká, aká bola skontrolovaná; `dalsia` si z nej opravy berie priebežne. Že staršia aplikácia v rodine nové záznamy prenesie a nespadne na nich, stráži test S38.

Povinné testy: S22, R15, R16, R22 (0001), K8 pre pripomienky, S7 so vzorkou 0.1.0. Nové: 40 pravidiel opakovania na tri roky, prechod času, tiché hodiny, zmeškané, stupňovanie každej kategórie, odtlačok toho, čo o budíkoch vidí server.
