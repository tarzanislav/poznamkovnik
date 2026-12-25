# 0017 – Fotky v poznámkach pre celú rodinu

- Stav: návrh z 24. 12. 2026, čaká na súhlas koordinátora. Kde zadanie nechalo voľnosť, rozhodol pomocník FOTKY; také miesta sú v časti „Rozhodnuté bez vlastníka“.
- Nahrádza 0004 bod 5 a vetu o prvej verzii v 0001 §9. Prílohy na serveri (R2, 0002 §8.4) ostávajú **vypnuté** a nič sa v nich nemení.
- **Východisko bolo iné, než hovorilo zadanie:** v 0.1.2 sa ostatným neposielal ani náhľad 320 bodov. Videli len vetu „Fotka je uložená len v zariadení …“.

## Čo človek dostane

- Fotku v poznámke **prečíta každý, kto vidí poznámku**: na 1 600 bodov, do 80 kB. Väčšia (do 2 048 bodov a 1 MB) ostáva zašifrovaná v zariadení, kde vznikla.
- Pridá ju fotoaparátom, zo súborov, cez Ctrl + V, pretiahnutím a na Androide aj **zdieľaním z inej aplikácie**. Naraz najviac 5, v poznámke 10.
- Ťuknutie ju otvorí na celú obrazovku: priblíženie prstami, dvojitým ťuknutím, kolieskom aj klávesmi, ďalšia a predošlá, **otočenie pre všetkých**, uloženie ako JPEG (na iPhone cez okno zdieľania, odkiaľ sa dá aj rovno poslať) a odstránenie.
- V zozname poznámok je malý štvorec. Vypočíta sa v zariadení a nikam sa neposiela.
- Pod fotkami je raz napísané, kto čo uvidí. Keď ešte neodišla alebo pre ňu nie je miesto, je tam namiesto toho pravda o tom.
- Čo človek vloží, kým sa predošlé fotky ešte pridávajú, počká v rade a pridá sa po nich. Bez slova sa nezahodí nič.

## Veľkosť podľa merania

Vyrobené fotky 12 Mpx (bloček, školský oznam, husto písaný text, rukopis, krajina), kodér prehliadača Chrome, čítanie programom na rozpoznávanie textu po slovensky. Číslo je podiel správne prečítaných slov.

| | pôvodná | WebP 1 600 bodov, kvalita 0,5 | JPEG 1 280, 0,4 (iPhone) | náhľad z 0.1.2 (320 bodov) |
| --- | --- | --- | --- | --- |
| bloček | 62 % | **76 %**, 43 kB | 74 % | 1 až 10 % |
| oznam | 97 % | **96 %**, 47 kB | 94 % | 1 až 10 % |
| hustý text | 95 % | **98 %**, 77 kB | 92 % | 1 až 10 % |
| rukopis | 94 % | **94 %**, 52 kB | 92 % | 82 % |
| krajina | | 50 kB | | |

- Cieľ je 80 kB; jadro pustí najviac 100 kB (`NAJVACSI_NAHLAD`). Kroky v `poznamky/fotky.ts` idú od najlepšieho a berie sa prvý, ktorý sa zmestí. Aj čistý šum, teda najhorší možný obrázok, sa zmestí na 480 bodov.
- Safari WebP zapísať nevie. JPEG s rovnakým rozmerom má 70 až 104 kB, preto z iPhonu vyjde spravidla 1 280 až 1 400 bodov (50 až 80 kB).

## Ako je fotka uložená

**Čitateľná fotka je vlastný malý dokument druhu `fotka`** v tom istom priestore a okruhu ako poznámka. Zamietnutý variant bolo pole v dokumente poznámky (`nahlad` podľa 0001 §9). Merané na skutočnom Workeri v miestnom workerd s 10 fotkami:

| | vlastný dokument | v dokumente poznámky |
| --- | --- | --- |
| odstránenie 5 fotiek | miesto sa po 31 dňoch uvoľní (−287 kB) | **neuvoľní sa nikdy**, Loro si históriu nechá |
| riadok poznámky v pamäti a v každom zozname | bez zmeny | 800 kB |
| oprava preklepu v poznámke | pár bajtov | pár bajtov, ale fotky prídu s prvým stiahnutím poznámky |
| text čaká na fotku | nikdy | vždy, sú v jednej obálke |

- `Id` = odvodené (`fotka`, rozlíšenie `<Id poznámky>|<Id fotky>`) s číslom vydania. Dve zariadenia, ktoré tú istú fotku doplnia naraz, založia ten istý dokument.
- Mapa `hlavicka`: `poznamka`, `priloha`, `mime`, `bajty`, `vytvorene`, `vytvoril`, `zariadenie`, `zmazane`. Mapa `obrazok`: `data`.
- V poznámke pribudli do `prilohy_info` voliteľné polia: `pre_vsetkych` (má ísť aj ostatným), `pridane` (poradie) a `otocenie` (90, 180, 270).
- **Verzia 0.1.2 v rodine:** dokument neznámeho druhu len prenesie, nič neukáže a nespadne (S38); nové polia zachová. Po prechode na 0.2.0 má fotky hneď, aj bez internetu. Skúša to časť `foto2` so skutočnou 0.1.2.

**Zosúladenie.** Fotka a poznámka sú dva dokumenty, preto sa môžu rozísť: staršia verzia odstráni alebo presunie len záznam, telefón sa vypne uprostred zápisu, niekto si poznámku vezme skôr, než fotka príde. Zariadenie po dočítaní zmien fotku bez poznámky dá do koša a chýbajúcu doplní. Hneď koná len to, kde fotka vznikla, ostatné až po ďalšom spustení; nikdy sa pritom nič nemaže natrvalo.

## Miesto

| | súkromný priestor | rodina |
| --- | --- | --- |
| kvóta servera (0002 §9, nemení sa) | 5 MB | 10 MB na člena |
| z toho najviac na fotky (`PODIEL_FOTIEK` = polovica) | 2,5 MB | 5 MB na člena |
| počet fotiek | **30 až 50** | **60 až 100 na člena** |

- Overené na skutočnom Workeri: 31 najväčších fotiek (78 kB) zabralo 2 442 818 B, ďalšia ostala v zariadení, nákup išiel ďalej a po odstránení a 31 dňoch sa miesto uvoľnilo.
- **Text má vždy prednosť.** Odchádza prvý, každá fotka ide sama a posledných 20 % kvóty (`REZERVA_TEXTU`) fotky nedostanú. Na slabej sieti sa nestihnutá fotka skúsi o 15 minút.
- **Plné miesto** nie je „plný server“: fotka ostane v poznámke a v zariadení, človek dostane jednu vetu a po uvoľnení miesta odíde sama. V okne stavu odosielania je, koľko percent miesta fotky zaberajú.
- **Kedy sa miesto uvoľní:** odstránená fotka po 30 dňoch v koši; fotky poznámky v koši po trvalom zmazaní poznámky a ďalších 30 dňoch, teda do 60 dní. Skôr nie: poznámku z koša môže vrátiť aj verzia 0.1.2, ktorá o fotkách nevie.

**Denné limity.** Fotka 60 000 B zaberie na serveri 61 850 B a stojí 1 zapísaný a 9 prečítaných riadkov. Odstránenie 5 fotiek 16 zapísaných, trvalé zmazanie 16. Z denných 80 000 zápisov je to zanedbateľné; hranicou je miesto, nie riadky. Úplné stiahnutie rodiny so štyrmi členmi prenesie o 20 MB viac.

## Súkromie

- Fotka sa pred uložením prekreslí na plátno a tým **zmizne poloha, čas aj model telefónu**. Stráži to skúška na JPEG s polohou, a to pre obe verzie aj pre uloženú kópiu.
- Obrázok odchádza zašifrovaný rovnako ako text. Server podľa veľkosti obálky uhádne, že ide o väčší obsah; druh nepozná.
- **Fotky spred 0.2.0 sa samé neposielajú.** Človeku bolo sľúbené, že ostanú len v jeho zariadení; pri takej fotke je tlačidlo „Ukázať aj rodine“.

## Zdieľanie z inej aplikácie (Android)

- Bez nového povolenia: prečítať práve tú fotku dovolí aplikácia, ktorá ju posiela. Zoznam povolení v APK stráži `skontroluj_apk.py`.
- Fotky dostanú novú poznámku, ktorú vidí len jej autor; komu ju ukázať, povie človek až v nej. Text, ktorý prišiel s nimi, je v poznámke.
- Prečíta ich systém (`ImageDecoder`), takže prejde aj HEIC. Android 8 ho nemá, tam ide súbor tak, ako je.
- Prijme sa len adresa `content://`, ktorá nepatrí nám. Cudzia aplikácia tak nepodstrčí naše vlastné súbory.
- Vo webovej aplikácii na iPhone zdieľanie do aplikácie nie je; Apple ho pre ne neponúka.

## Rozhodnuté bez vlastníka

- Najviac 5 fotiek naraz a 10 v poznámke; polovica kvóty na fotky.
- Text pri fotke hovorí „väčšia“, nie „originál“: ani v zariadení, kde vznikla, nie je pôvodný súbor z fotoaparátu, len verzia do 2 048 bodov.
- Otočenie platí pre všetkých, lebo bloček odfotený naležato je naležato pre každého.
- Odstrániť fotku smie každý, kto smie poznámku upravovať, a nedá sa vrátiť; obrazovka sa preto pýta.

## Čo nie je overené

- **iPhone a Safari:** zápis JPEG-u je zmeraný len kodérom Chrome a vyskúšaný vo WebKite na Linuxe. Krok 7 v `docs/prevadzka/skuska-iphone.md`.
- **Skutočné fotky:** meralo sa na vyrobených. Pokrčený bloček v zlom svetle bude horší v každej veľkosti.
- **Skutočná Galéria a WhatsApp** pri zdieľaní; emulátor má namiesto nich príkaz s rovnakým povolením na čítanie.
- Sieť pomalšia než asi 1 kB/s: fotka na nej neprejde nikdy, text áno.
