# 0014 – Nápady, rýchly zápis a diktovanie

- Stav: návrh z 24. 12. 2026, čaká na súhlas koordinátora. Kde zadanie nechalo voľnosť, rozhodol pomocník NAPADY; také miesta sú v časti „Rozhodnuté bez vlastníka“.
- Je to zúžený výber z M3, M4 a M9. **Teraz v ňom nie sú:** fotky pri nápade (server prílohy neprijíma), okno a skratka vo Windows, dlaždica v Androide, rozpoznávanie reči v aplikácii a nástenka so stĺpcami.

## Rýchly zápis

Tlačidlo „Zapísať“ otvorí jedno pole. Aplikácia **sama navrhne, kam text patrí**; návrh je predvybraný štítok a ťuknutím sa zmení. Na nič sa nepýta.

| Človek napíše | Návrh |
| --- | --- |
| „zajtra 7:00 zobrať kostým“ | Pripomienka |
| „mlieko, chlieb“, „kúpiť žiarovku“ | Nákup |
| „nápad: záhradka na balkóne“ | Nápad |
| „Katka, sestra, 12. 3. 1985“ | Dôležitý deň |
| „23,40 potraviny“, „nájom 550“ | Výdavok |
| čokoľvek iné, dlhý text, text s odkazom | Poznámka |

- **Keď si aplikácia nie je istá, je to poznámka.** V tej sa nič nestratí.
- Pod štítkami je vidno, čo z textu vznikne: deň, suma, veci do nákupu. Rozpoznáva to ten istý kód ako v moduloch (`Rozpoznane.svelte` pri dňoch, rozpočte a pripomienkach); nič sa nepíše druhý raz.
- Ponúkajú sa len zapnuté moduly.
- Pri výdavku je na štítku aj to, čí rozpočet to je, a ťuknutím sa prepne (0013).
- Po uložení je tu oznam s **Vrátiť** a **Otvoriť**. Keď človek vec medzitým zmaže, oznam o uložení zmizne. Svieti len na obrazovke, kde zápis vznikol; na inej by ležal nad jej tlačidlami. Kto sa do 9 sekúnd vráti, nájde ho tam aj s Vrátiť.
- **Doplniť do poznámky** nájde poznámku a text pridá na jej koniec, s Vrátiť.
- Čo príde zvonku (zdieľanie, schránka, fotka), ukáže to isté okno ako „Kam to dáme?“ s dlaždicami (0025). Prázdne okno má namiesto štítkov „Vložiť skopírované“, „Odfotiť“ a „Vybrať fotku“. Zavreté okno písaný text uloží ako poznámku, ako doteraz.

Rozhoduje čistá funkcia `kamPatri` (`app/src/kostra/kam.ts`). Stráži ju `app/test/kam.test.ts`: vyše 60 viet po slovensky, po 20 v ostatných jazykoch a **žiadna falošná pripomienka** vo vetách bez dátumu.

**Rýchlosť.** Okno a pole sú v prvej obrazovke (93 kB z 95). Rozpoznávanie a štítky sa načítajú až pri otvorení zápisu a písať sa dá skôr. Od ťuknutia na Uložiť po oznam to v Skúšobni trvalo 0,08 až 0,18 s aj s vykreslením, na stroji s dvoma jadrami, kde bežalo aj iné.

## Nápady

| Kde | Čo ukáže |
| --- | --- |
| Nápady (`#/napady`, pod „Viac“) | veta, že ich vidíš len ty, jedno pole, tri zoznamy: Nové, Rozpracované, Hotové |
| okno nápadu (`#/napady/<Id>`) | text, stav, „Pripomeniem ti“, rozpracovať, zahodiť |
| karta prezretia | raz za týždeň nové nápady: ponechať, rozpracovať, zahodiť, teraz nie |
| Prehľad, „Pamätáš si?“ | jeden starší nápad |
| poznámka | odkaz „Z nápadu“ späť |

- **Zápis je jedna veta,** bez názvu a zošita. Pri písaní sa ukážu najviac tri podobné staršie nápady.
- **Zahodené** je 30 dní v koši, ako všetko ostatné.
- **Pripomeniem ti:** o týždeň, o mesiac alebo na prázdniny (1. júla), vždy o 9:00. Plán upozornení si to odvodí z nápadu (0009); záznam pripomienky nevzniká. Hotový ani zahodený nápad sa neozve.
- **Rozpracovať** vytvorí poznámku s textom nápadu, nápad presunie medzi rozpracované a prepojí ich.
- **„Pamätáš si?“** je najviac raz za deň, ten istý nápad nie skôr než po 90 dňoch, len z nových nápadov starších než 30 dní a až keď má človek spolu aspoň päť nápadov. Dá sa vypnúť.
- **Prezretie** je len karta v aplikácii, nikdy upozornenie, a len keď je čo prezrieť.

## Dáta

Polia sú v 0001 §5 (M9). Dokument `napady` je jeden a len v mojom súkromnom priestore; Id má odvodené, takže dve zariadenia, ktoré začnú bez internetu, píšu do toho istého. Rodina nedostane dokument ani kľúč. Export, dovoz, kôš a spojenie účtov platia aj preň; odkaz na poznámku sa pri nich prepíše na nové Id.

Čo nápad pripomenulo a kedy človek povedal „Teraz nie“, si pamätá len zariadenie (0001 §6).

Strážia to testy R64 až R67 a časti `n2` a `n3` Skúšobne.

## Diktovanie

**Poznámkovník reč nerozpoznáva a zvuk k nemu nepríde.** Web Speech API sa nepoužíva, lebo prehliadač pri ňom môže zvuk poslať na internet a aplikácia to neovplyvní.

Mikrofón pri poli zameria pole a prvý raz ukáže, kde je diktovanie v tomto zariadení: na klávesnici iPhonu alebo Androidu, vo Windows klávesy Windows a H, na Macu v ponuke Úpravy. Povie aj, že reč spracuje zariadenie podľa svojich nastavení, možno cez internet. Žiadne nové povolenie nepribudlo. Tlačidlo sa dá vypnúť v Nastaveniach.

## Rozhodnuté bez vlastníka

1. **Stavy sú len tri.** Pôvodný plán mal aj „ponechaný“ a „zahodený“: ponechaný je nový nápad, ktorý si už videl (`prezrety`), zahodený je v koši.
2. Pripomenutie nápadu je o 9:00. Pruh s ním ostane, kým ho človek nezavrie.
3. Týždeň sa láme v nedeľu o 18:00, podľa nastavenia účtu, ktoré už existuje. „Teraz nie“ platí do ďalšej nedele a len na tom zariadení.
4. Nápady nie sú v hľadaní medzi poznámkami; podobné sa ukážu pri písaní.
5. Keď má pripomienka, dôležitý deň alebo výdavok viac riadkov, uloží sa aj celý text ako poznámka, aby sa nič nestratilo.
6. Mikrofón nie je tam, kde aplikácia nevie povedať, ako sa diktuje (napríklad Linux).
7. Poznámka z nápadu, ktorú človek presunie do rodiny, stratí spojenie s nápadom: rodina o nápade nemá vedieť. Nápad sa dá rozpracovať znova.
8. Dva oznamy o uložení nad sebou nie sú; nový nahradí starý. Aj „Poznámka je uložená“ má teraz Vrátiť.
9. Lišta sa nikomu nepohla. Panel „Nápady“ je v Prehľade za pripnutými poznámkami; kto si poradie panelov už zmenil, má ho na konci.
10. Strop ostatných obrazoviek v `velkost.ts` je 685 kB (bol 650); nápady a rýchly zápis pridali asi 33 kB.

## Známe obmedzenia

- **Ten istý nápad rozpracovaný naraz na dvoch mojich zariadeniach bez internetu** dá dve rovnaké poznámky; nápad vedie k jednej z nich a nič sa nestratí, nadbytočnú stačí zmazať. Spoločné Id odvodené z nápadu by bolo horšie: poznámka by sa zliala do jednej s **dvakrát zopakovaným textom** (vyskúšané) a nápad, ktorého poznámka je natrvalo zmazaná, by sa už rozpracovať nedal, lebo zmazané Id sa nesmie použiť znova.

## Neoverené

- **Skutočné telefóny a klávesnice.** Kde presne je mikrofón, sa líši podľa klávesnice a verzie systému; návod je zámerne všeobecný a skúšaný je len výber správnej vety.
- **Safari na iPhone a aplikácia pre Android** s touto verziou. Skúšané je v Chrome na počítači.
- **Upozornenie na nápad v zavretom telefóne:** overený je plán a zašifrovaný balík, nie skutočné doručenie.
- **Rozpoznávanie a texty v češtine, angličtine, nemčine a ruštine** nečítal rodený hovoriaci.
- **Slovenské vety na skúšku** vymyslel ten, kto písal aj pravidlá. Ako sa návrh trafí do toho, čo ľudia naozaj píšu, ukáže až používanie.
