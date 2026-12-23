# Overenie opráv po prvej kontrole

> **Stav 23. 12. 2026:** nálezy N1 až N9 sú opravené vo vetve `vyvoj`; posúdi ich ešte spoločná kontrola. Text nižšie opisuje kód v čase kontroly, ktorý sa nikdy nenasadil.

Dátum: 23. 12. 2026. Kontrolovaný stav: miestna kópia (pracovná kópia), commit `6700844` (= `vyvoj e5348c5` spojený s `praca/jadro 9650a29`). Na konci je zvlášť novší stav servera (`vyvoj 8de84d7`), o ktorý počas práce požiadal koordinátor. Recenzent na kóde nepracoval. Nič som necommitoval, nepushoval ani neopravoval; pribudli len moje skúšky (necommitované).

**Stav správy: HOTOVÁ.**

„Overené“ znamená skúškou, ktorá beží; kde ide o úsudok z čítania kódu, je to napísané. Skúška nového nálezu je napísaná tak, že **zlyhá, kým chyba trvá**.

## Záver

1. **Na skúšku vlastníkovi (jeho zariadenia, skúšobné dáta) ísť môže.** Tri príčiny straty textu pri ukladaní a synchronizácii sú opravené a testy na ne prechádzajú; bez ovládnutia servera som nenašiel cestu, ako cudziu poznámku prečítať alebo zničiť, ani ako poctivý človek príde o text.
2. **Rodine zatiaľ nie.** Nález 2 nie je zavretý: číslice oboma smermi sedia, a útočník s odfoteným QR kódom a serverom aj tak pripojí nové zariadenie k svojmu účtu alebo dá novému členovi svoj kľúč (N1). Oprava mení správy párovania, treba ju spraviť pred prvým ostrým použitím. Pred rodinou treba ešte N2 (kôš sa dá skrátiť z 30 dní na nulu) a N4 (jeden odmietnutý dokument zastaví odosielanie všetkého), a ak sa nasadí novší server, aj N3.
3. **Stav pôvodných nálezov:** 4, 6, 7, 8 sú zavreté; 1, 3 a 5 čiastočne (hlavný prípad zavretý, zvyšok je v nových nálezoch); 2 ostáva v podstate otvorený; z 9 ostala neopravená veta v zásadách súkromia. Opravy nepriniesli nový spôsob, ako poznámky prečítať; priniesli dva nové stavy, z ktorých sa zariadenie samo nedostane alebo je na deň odstavené (N4, N3).

## Nálezy 1 až 9

| # | Stav | Ako overené |
| --- | --- | --- |
| 1 | **čiastočne** | Hlavný prípad zavretý: zopakovaný zrušený náhrobok obnovenú poznámku už nezmaže na zariadení, ktoré zmazanie videlo, v oboch cestách (`poDocitani` aj `serverHovoriZmazany`). F1 a F1b prešli; S17 a S18 v `synchronizacia.test.ts` (43 testov) prešli; čítanie `prijimac.ts` r. 360–424. Poctivé prípady (zariadenie dlho offline, vyprázdnený rad, dvaja mažú naraz, obnovenie po lehote → záchranná kópia) pokrývajú testy S17 a sedia s kódom. Ostali dve cesty, obe overené: vec, ktorá práve JE v koši (N2), a zariadenie, ktoré zmazanie alebo obnovenie nevidelo (N7). Nový stav bez východu: N4. |
| 2 | **otvorený (pôvodný postup zavretý, cieľ nie)** | Prijímajúca strana už bez číslic nepotvrdí: F6 sa zastaví na „Kód nesedí“, P17 pokrýva zariadenie aj člena, `parovanie.test.ts` (26 testov) prešiel. Čítanie `relacia.ts` r. 168–222: obe strany opisujú, 3 pokusy na stranu, tajomstvá odídu až po opísaní na odovzdávajúcej strane A súhlase; jedno párovanie dáva útočníkovi uprostred jeden pokus s pravdepodobnosťou 10⁻⁶ (záväzok bráni hľadaniu). **Číslice však overujú len prvé dve správy.** Poslednú správu `tajomstva` ten istý útočník vymení aj po tom, čo číslice sedeli: N1, overené pre zariadenie, člena aj spoločné zariadenie. |
| 3 | **zavretý v hlavnom, zvyšok N6** | Pole `vznik` je v podpísanom texte balíka a `vznik > n` sa nedá zakódovať ani dekódovať (`podpisy.ts`); šifruje sa len kľúčom, ktorý vznikol po poslednom odobratí (`stav-rodiny.ts` `klucNaSifrovanie`, `priestor.ts` `#stavKluca`, `#pripravDavku`); kľúč tej istej epochy sa nahradí len vtedy, keď môj vznikol pred posledným odobratím a nový po ňom, takže dobrý kľúč server ani odobratý člen nahradiť nevedia (`prijmiBaliky` r. 218). F3b prešla; vlastné H3a (F3a v novom formáte) a H3b (F8 v novom formáte) prešli; R24 v `rodina.test.ts` (34 testov) prešli. F3a v pôvodnom tvare zlyhá právom. Ostáva čítanie podstrčeným kľúčom: N6. |
| 4 | **zavretý** | F2 prešla, R23 (tri testy) prešli. `prijmiBaliky` prevezme aj staršie epochy na čítanie; kým sú odložené obálky s dôvodom `kluc`, pýta sa znova s odstupom 1, 2, 5, 15, 60 min (`priestor.ts` r. 1026–1040), neodpovedajúci server spojenie po 10 s zavrie. Text napísaný počas čakania ostáva v zariadení a odíde po výmene (R24 „písanie počas čakania“, prešiel). |
| 5 | **čiastočne** | Časti (a) a (b) zavreté: náhrobok má najviac 8 kB a nad plnou kvótou aj po dennom zastavení prejde len do malej rezervy (F4a prešla); správa s 1 000 balíkmi sa odmietne (F4b zlyhá právom), platný balík sa druhý raz nezapisuje, tempo 120 riadiacich správ za minútu, každý priestor má denný strop 5 000 / 10 000 riadkov (čítanie `server/src/priestor.ts` r. 471–509, 617–622, 666–714, 866–876). **Hlavná veta nálezu platí ďalej s viac účtami:** N5, overené zmenšenou skúškou J3. Rezerva náhrobkov sa neobnovuje: N8. |
| 6 | **zavretý** | F7 prešla (majiteľ po 100 cudzích neprihlásených spojeniach dostal výzvu); čítanie `server/src/priestor.ts` r. 129–140 (neprihlásené majú vlastný strop 32, pri plnom stave sa zavrie najstaršie) a r. 361 (strop 100 platí len pre prihlásené). |
| 7 | **zavretý** | F5 prešla (nový človek z inej adresy o mesiac dostal `ok`); čítanie `server/src/schranka.ts` `novyPriestor`, `zivych`, `pripocitaj`: do stropu sa ráta priestor, z ktorého sa za 90 dní písalo, čerstvý len 2 dni; nič sa nemaže. |
| 8 | **zavretý** | G1 prešla proti Miniflare; čítanie `priestor.ts` r. 484–511 a 593–597: po `neznamy_clen` na `ahoj` do vlastného súkromného priestoru skúsi klient raz `zaloz` a server dá vlastníkovi prednosť. Skúša sa raz za spustenie aplikácie; keď `zaloz` narazí na plný strop účtov, ostane stav „chyba“ do ďalšieho spustenia (úsudok z kódu). |
| 9 | **(a) otvorený, (b) zavretý v rozsahu nálezu 1** | (a) `obsah/stranka/sukromie.html` r. 70 je bez zmeny: „…server zmaže tvoje obálky aj kópiu kľúča. Ostane len záznam, že účet bol zmazaný“; o tom, čo ostáva rodine, tam nič nepribudlo. (b) Text „Nič sa nezmazalo“ pri podozrení už sedí; cesty N2 a N7 podozrenie vôbec neohlásia. Čítanie textov. |

### Pôvodné skúšky prvej kontroly na opravenom kóde (všetky spustené)

| Skúška | Výsledok | Posudok |
| --- | --- | --- |
| F1, F1b, F2, F3b, G1 (jadro); F4a, F5, F7 (server, Miniflare) | prešli | |
| F3a | zlyhá | právom: `posudBalik` už nerozhoduje, či sa kľúčom šifruje; rozhoduje `klucNaSifrovanie` podľa poľa `vznik`. V novom formáte overené skúškou H3a (prešla). |
| F6 | zlyhá | právom: útok sa zastaví na `potvrd()` bez číslic; skúška meria starý postup. Pozor, cieľ nálezu tým splnený nie je (N1). |
| F8 | zlyhá chybou v skúške | skúška vyrába balík bez poľa `n`; autor ju zrejme upravil inde. V novom formáte overené skúškou H3b (prešla). |
| F4b | zlyhá | právom: server správu s 1 000 balíkmi odmietne (`nespravne`), skúška čaká na `hotovo`. |

## Nové nálezy

Kritický nie je. Zoradené podľa toho, čo treba riešiť skôr.

### N1 (stredná až vysoká; nález 2 ostáva otvorený): po overení číslic sa dá vymeniť posledná správa párovania
- **Čo sa môže stať človeku:** urobí všetko správne (číslice opíše oboma smermi, obe sedia, obe zariadenia ukážu „Pripojené“), a predsa: (a) nové zariadenie patrí účtu útočníka a všetko, čo naň napíše, útočník číta; (b) pri vstupe do rodiny a pri spoločnom zariadení je nový člen v reťazi rodiny naozaj, ale kľúč okruhu má od útočníka: čo zapíše do rodiny, číta útočník, rodina to neotvorí, on sám z rodiny nevidí nič, stav je „synchronizované“ bez jediného varovania, a pravý kľúč už neprijme (iné semienko), kým ho hlavný účet neodoberie a nepridá znova. Útočník potrebuje to isté čo v náleze 2: odfotený QR kód a server.
- **Príčina:** kanál schránky je šifrovaný len kľúčom z tajomstva `T` v QR kóde a číslice sa počítajú z prvých dvoch rámcov. Správa `tajomstva` je zapečatená pre verejný kľúč príjemcu, ale zapečatiť vie ktokoľvek, a príjemca jej obsah nemá s čím porovnať: pri zariadení predstavenie odovzdávajúcej strany nenesie žiadny kľúč účtu, pri rodine sa porovná len karta zakladateľa (verejná), nie kľúče okruhov.
- **Kde:** `packages/jadro/src/ucet/relacia.ts` r. 198–203; `packages/jadro/src/sifrovanie/parovanie.ts` r. 64–65 (`klucSmeru` len z `T`) a r. 115–127 (`kontrolneKody`); `packages/jadro/src/ucet/pripojenie.ts` r. 80 a 117 (predstavenie odovzdávajúcej strany), r. 226–245 a 283–296 (`prijmi`).
- **Ako overené:** `packages/jadro/test/kontrola-fable2/h2-vymena-tajomstiev.test.ts`, server v pamäti, pravé A a pravé C, `dokonciParovanie` s pravými číslicami, server mení jediný rámec. H2a: „C patrí účtu útočníka: true, obálok C čitateľných útočníkom: 2“, A aj C `hotovo`. H2b (člen aj spoločné zariadenie): „C je v reťazi A: dieta / zariadenie, kľúč C je útočníkov: true, čitateľných útočníkom: 1, C vidí poznámky rodiny: [], udalosti: []“.
- **Navrhovaná oprava (mení formát správ párovania, preto pred prvým nasadením):** naviazať všetko po čísliciach na to, čo číslice overili. Najčistejšie: obe strany pridajú do svojej PRVEJ správy čerstvý verejný kľúč X25519 a od chvíle, keď majú číslice, šifrujú kanál kľúčom z ich spoločného tajomstva (spolu s `T` a oboma prvými rámcami). Menšia oprava s rovnakým účinkom na tento útok: odovzdávajúca strana pošle v prvej správe verejný kľúč identity účtu a správu `tajomstva` ním podpíše; prijímajúca podpis overí a pri zariadení navyše skontroluje, že prijatý koreň dáva tú istú identitu. Doplniť P17 o výmenu poslednej správy a opraviť riadok tabuľky v 0003 §5.2.
- Vedľajšie pozorovanie (čítanie): mená (účtu, rodiny, člena, zariadenia) a verejné karty idú v prvých správach ešte pred akýmkoľvek potvrdením; kto má odfotený QR a server, ich prečíta.

### N2 (stredná; zvyšok nálezu 1): kôš server skráti z 30 dní na nulu
- **Čo sa môže stať človeku:** poznámka alebo zoznam, ktoré dal do koša, zmiznú natrvalo zo všetkých jeho zariadení hneď, nie po 30 dňoch; „Obnoviť“ už nie je. Stačí na to server, kľúč nepotrebuje. Varovanie sa neukáže. (Zariadenie s neodoslanými zmenami si spraví záchrannú kópiu.)
- **Kde:** `packages/jadro/src/siet/prijimac.ts` r. 365–368 (`poDocitani`), r. 380–391 (`serverHovoriZmazany`), r. 402–403 (`#nahrobokPlati`: keď dokument sám hovorí, že je zmazaný, náhrobok platí bez ohľadu na to, kedy bol zmazaný).
- **Ako overené:** `kontrola-fable2/h1-nahrobok-zvysok.test.ts`, H1a: minútu po zmazaní server pridá do radu 40 bajtov hlavičky; A aj B `zmazaneTrvalo: true`, kôš prázdny, žiadne `podozrivy_server`.
- **Navrhovaná oprava:** čas `zmazane` je v náhrobku zašifrovaný a overený kľúčom. Trvalo mazať (okrem `hned`) až vtedy, keď podľa hodín zariadenia uplynulo 30 dní od skoršieho z časov v náhrobku a v hlavičke dokumentu, s rezervou asi deň na rozdiel hodín. Skôr nič nemazať, vec nechať v koši, skúsiť neskôr a pri veľkom rozdiele ohlásiť `podozrivy_server`. Platí pre obe cesty.

### N3 (stredná; nové, len novší stav servera 83a3d02): vyčerpaný podiel čítania jedného priestoru odstaví celé zariadenie do polnoci
- **Čo sa môže stať človeku:** keď rodina minie denný podiel čítania (pokazené zariadenie v slučke, člen rodiny úmyselne, alebo deň, keď všetky zariadenia čítajú rad odznova), zariadenie, ktoré má čo dočítať, dostane na `daj` chybu `preplnene`. Klient ju berie ako „denný limit celej služby“: zavrie spojenie a do polnoci UTC (plus až 30 minút) neotvorí **žiadne**, ani do súkromného priestoru. Dovtedy z neho nič neodíde ani doň nepríde, hoci server zápisy prijíma. Po vyčerpaní rezervy (20 000 riadkov) sa to týka každého zariadenia rodiny, ktorému v rade chýba čo len jedna obálka; člen rodiny to vie zopakovať každý deň krátko po polnoci (asi 510 žiadostí `daj`; tempo čítania obmedzené nie je). Natrvalo to nie je: o polnoci UTC sa počítadlá nulujú.
- **Kde:** `packages/jadro/src/siet/priestor.ts` r. 603–611 a 700–711 (`preplnene` mimo `posli` → `#pozastav(…, zavri = true)` → `odlozSpojenia`); `packages/jadro/src/jadro.ts` r. 959–975 (`#smieSpojenie`, `#odlozSpojenia` platia pre všetky priestory); server v novšom stave: `daj`, `dajKluce`, `dajClenstvo` vracajú `preplnene` pre strop jedného priestoru.
- **Ako overené:** správanie servera jeho testami V18 (prešli, pozri časť o novšom stave) a čítaním; správanie klienta skúškou `kontrola-fable2/h5-podiel-citania.test.ts` (server v pamäti odpovie na `daj` rodiny chybou `preplnene`): po zatvorení a otvorení aplikácie je zariadenie `offline`, súkromná poznámka z druhého zariadenia toho istého človeka neprišla ani po 11 minútach, do polnoci UTC ostávalo 7 hodín. Kým pôvodné spojenie súkromného priestoru drží, súkromné veci ešte chodia.
- **Navrhovaná oprava:** strop jedného priestoru nesmie vyzerať ako zastavenie celej služby. Klient má pri `preplnene` na `daj`, `daj_kluce`, `daj_clenstvo` odložiť len čítanie toho priestoru do `skus_po`, spojenie nechať, ďalej posielať a prijímať `nove`; `odlozSpojenia` volať len pri odmietnutí hneď po pripojení. Zvážiť tempo `daj` na zariadenie.

### N4 (stredná; nové): jeden dokument, ktorý server odmieta kódom `zmazany`, natrvalo spomalí a „rozsvieti“ celý priestor
- **Čo sa môže stať človeku:** keď server považuje dokument za natrvalo zmazaný a zariadenie ho má obnovený (živý, so zmazaním v histórii), zariadenie pri každom spojení skúsi poslať jeho obsah, dostane `zmazany`, vyhlási chybu spojenia a do jeho konca (15 minút) neposiela **nič**, ani iné poznámky. Stav je trvalo „chyba“, `caka: 1`, a každých 15 až 20 minút príde nové `podozrivy_server`. Sám sa z toho človek nedostane, kým tú poznámku nezmaže (že zmazanie pomôže, je úsudok z kódu).
- **Kedy to nastane s poctivým serverom (odhad z kódu, proti Miniflare neskúšané):** obnovenie z koša, pri ktorom server prijal zmenu dokumentu, ale zrušenie náhrobku odmietol (`plny`: plná kvóta a minutá rezerva náhrobkov, pozri N8) a do 30 dní ho nikto nezrušil; alebo zriedkavý súbeh opakovaného náhrobku (`#poLehoteVKosi`) s obnovením na inom zariadení, po ktorom sú všetci 30 dní offline. So zlým serverom kedykoľvek (ten však vie synchronizáciu zastaviť aj inak).
- **Kde:** `packages/jadro/src/siet/priestor.ts` r. 937–944 (`#podozrivy` → `#oznacChybu` pre celé spojenie), r. 1229–1236 (`#blokovane` platí len do konca spojenia); `prijimac.ts` r. 416–424 (`#zrusZopakovany`: obsah sa posiela znova pri každom spojení).
- **Ako overené:** `kontrola-fable2/h1c-po-vyprazdneni.test.ts`, server v pamäti nastavený do stavu „náhrobok hotový, obálky vyprázdnené“: obe zariadenia `stav: 'chyba'`; nová nesúvisiaca poznámka z A neprišla na B do 2 minút (prišla až po ďalšom spojení); za 3 hodiny 9 a 10 udalostí `podozrivy_server`.
- **Navrhovaná oprava:** odmietnutie jedného dokumentu nemá zastaviť odosielanie ostatných: zablokovať len tento dokument, trvalo (značka v riadku, nie len v pamäti spojenia), podozrenie ohlásiť raz a ponúknuť človeku „uložiť ako novú poznámku“ (kópia s novým Id, ako pri obnovení po lehote).

### N5 (stredná; zvyšok nálezu 5, server): denný rozpočet služby minie pár čerstvých účtov z jednej adresy
- **Čo sa môže stať človeku:** kto si z jednej adresy založí 8 prázdnych „rodín“ (alebo 16 účtov), vie každý deň do hodiny minúť denný rozpočet zápisov celej služby. Poctivým ľuďom potom do polnoci UTC neodchádzajú zmeny: priestor to zistí pri svojom najbližšom hlásení (po 200 riadkoch, pri odchode posledného zariadenia už po 50), dovtedy ešte píše. Miestne dáta ohrozené nie sú. So 40 účtami (dva dni alebo dve adresy) sa dá súčtom rezerv prekročiť aj tvrdý limit bezplatného plánu, spoločný s iným projektom vlastníka (výpočet z konštánt, neskúšané).
- **Kde:** `server/src/priestor.ts` r. 58 (`RIADKOV_ZA_DEN`) a r. 870–876 (`zostavaRiadkov`); `server/src/schranka.ts` r. 152–163 (`novyPriestor`: jediná podmienka je počet z adresy za deň); `server/wrangler.jsonc` (`RIADKY_MAX` 80 000, `PRIESTORY_ADRESA_MAX` 20, `UCTY_MAX` 300).
- **Ako overené:** `server/test/kontrola-fable2/j3-denny-rozpocet.test.ts` proti Miniflare s rozpočtom zmenšeným na štvrtinu (`RIADKY_MAX` 20 000, stropy priestoru ostré): dve čerstvé rodiny jedného človeka zapísali 19 821 riadkov za 19 sekúnd, každá skončila na `preplnene` pri 10 000; poctivému účtu potom prešla prvá zmena a 200 riadkov, ďalších 200 a jedna zmena dostali `preplnene`. Pri ostrom rozpočte je to 8 rodín; to je výpočet, nie beh.
- **Navrhovaná oprava:** čerstvý priestor (napr. prvých 7 dní) má nízky denný strop (stovky riadkov) a všetky čerstvé priestory spolu smú minúť len časť denného rozpočtu; zvyšok je vyhradený priestorom, ktoré existujú dlhšie. Znížiť `PRIESTORY_ADRESA_MAX`. V novšom stave to isté pre rozpočet čítania (4 000 000 minie 14 čerstvých súkromných priestorov; výpočet).

### N6 (nízka až stredná; zvyšok nálezu 3): kľúč „ďalekej“ epochy od neskôr odobratého hlavného účtu sa ďalej používa na ČÍTANIE
- **Čo sa môže stať človeku:** bývalý hlavný účet, ktorý si to pripravil ešte pred odobratím, vie spolu so serverom aj po odobratí (a) vložiť do rodiny obsah, ktorý sa členovi ukáže ako platný, a (b) natrvalo ho odrezať od všetkého, čo rodina napíše potom: poctivé obálky sa mu odložia ako poškodené, stav je „synchronizované“, varovanie žiadne, nepomôže ani reštart. Šifrovanie tým dotknuté nie je (to oprava nálezu 3 drží).
- **Príčina:** `klucNaSifrovanie` podstrčený kľúč vyradí, ale `StavRodiny.kluc(okruh, epocha)`, ktorým prijímač otvára obálky, vráti každý kľúč v kľúčenke. Obálka epochy 99 otvorená podstrčeným kľúčom posunie hranicu epoch a všetko poctivé s nižšou epochou je potom „stará epocha“.
- **Kde:** `packages/jadro/src/ucet/stav-rodiny.ts` r. 86–88 (`kluc`), r. 215–228 (`prijmiBaliky` prijme epochu ľubovoľne vzdialenú); `packages/jadro/src/siet/prijimac.ts` r. 134–148, 164–168, 184.
- **Ako overené:** `kontrola-fable2/h3-kluce.test.ts`, H3c: po odobratí B a poctivej výmene (epocha 1) server vloží obálku epochy 99; C ukáže poznámku „od odobratého B“, novú poznámku od A už neuvidí ani po reštarte a 6 minútach, `odlozenych('poskodena') = 1`, udalosti len `clen_odobrany`. Balík som C vložil priamo do `prijmiBaliky` (tú volá spracovanie správy `kluce`), ostatné išlo cez server v pamäti.
- **Navrhovaná oprava:** (1) balík prijať len pre epochu najviac o 1 vyššiu než moja platná najvyššia; (2) na otváranie obálok nepoužiť kľúč, ktorý vznikol pred posledným odobratím a má vyššiu epochu než kľúč na šifrovanie, a po príchode platného kľúča také kľúče z kľúčenky vyhodiť; (3) keď sa kľúč epochy nahradí alebo vyhodí, zabudnúť hranice epoch (`epochy`), ktoré vznikli jeho pomocou, a odložené obálky skúsiť znova. Doplniť R24 o čítanie.

### N7 (nízka až stredná; zvyšok nálezu 1): zaostávajúce zariadenie príde o obnovenú poznámku
- **Čo sa môže stať človeku:** poznámku, ktorú niekto zmazal a potom obnovil, vie server natrvalo zmazať na zariadení, ktoré v tom čase nebolo pripojené (aj na novo pridanom, ktoré číta rad od začiatku, a na takom, ktoré videlo zmazanie, ale nie obnovenie). Na ostatných zariadeniach ostane; na postihnutom sa už nikdy neukáže, ani keď ju niekto ďalej upravuje (riadok `zmazaneTrvalo` nové obálky odmieta). Varovanie sa neukáže.
- **Kde:** `prijimac.ts` r. 403 a r. 409–411 (vetva „je živý a o zmazaní z náhrobku nikdy nevedel: platí“). Autor ju zvolil vedome kvôli poctivému prípadu (zariadenie offline dlhšie než 30 dní); zariadenie tie dva prípady rozlíšiť nevie, lebo vyprázdniť smie server čokoľvek a zrušenie náhrobku môže zatajiť.
- **Ako overené:** `kontrola-fable2/h1-nahrobok-zvysok.test.ts`, H1b: B offline počas zmazania aj obnovenia; server nechá zo zmien len hlavičky a zrušenie náhrobku nahradí hlavičkou; B `zmazaneTrvalo: true`, bez varovania; na A poznámka ostáva. (Variant „videlo zmazanie, nie obnovenie“ je úsudok z r. 403.)
- **Navrhovaná oprava:** úplne sa to bez zmeny návrhu zavrieť nedá. Zmierni to pravidlo z N2 (náhrobok mladší než 30 dní sa nepoužije). Na zvyšok: zariadenie, ktoré má dokument živý a zmazanie nikdy nevidelo, ho nemusí ničiť hneď, ale presunúť do miestneho koša (napr. 30 dní, „Zmazané na inom zariadení“), takže človek o nič nepríde bez toho, aby to videl. Minimálne to zapísať do 0003 §1 ako prijaté riziko.

### N8 (nízka; nové, server): rezerva náhrobkov nad plnou kvótou sa minie raz a navždy
- **Čo sa môže stať človeku:** priestor na kvóte prijíma už len mazanie a jeho zrušenie, a aj to len do 500 kB **za celý život priestoru** (počítadlo `nad_kvotu` nikdy neklesne). Keď sa minie, plný priestor odmietne aj mazanie a obnovenie z koša; nemá sa ako uvoľniť a rodina sa z toho sama nedostane. Poctivá rodina na to potrebuje vyše 3 000 zmazaní alebo obnovení pri plnom priestore; člen rodiny to vie spraviť úmyselne za pár minút. (Že plný priestor sa mazaním malých vecí neuvoľní a aplikácia má radiť „Napíšte autorovi“, je už zapísané v 0002 §9; toto je k tomu navyše.)
- **Kde:** `server/src/priestor.ts` r. 65 (`REZERVA_BAJTOV`), r. 477, 491, 498, 506 (`nad_kvotu` sa len zvyšuje).
- **Ako overené:** `server/test/kontrola-fable2/j1-plny-priestor.test.ts` proti Miniflare. J2: pri plnom priestore prešlo 3 166 náhrobkov a zrušení (počas 32 simulovaných dní, aby nezasiahol denný strop), potom `plny`; `nad_kvotu = 499 968`; o rok neskôr jeden náhrobok: `plny`. J1 (opačný smer, prešla): po trvalom zmazaní veľkého dokumentu (3 obálky po 1,3 MB) veľkosť podľa servera klesla zo 4,85 MB na 0,96 MB a zápis znova prešiel.
- **Navrhovaná oprava:** rezervu obnovovať: vynulovať `nad_kvotu`, keď veľkosť klesne pod kvótu, alebo ju počítať za deň ako riadky. Zrušenie náhrobku (druh 4) by malo prejsť vždy.

### N9 (nízka; nález 9a ostáva): veta v zásadách súkromia
- `obsah/stranka/sukromie.html` r. 70 stále sľubuje, že po zmazaní účtu „ostane len záznam, že účet bol zmazaný“. V rodine ostávajú poznámky, ktoré do nej človek napísal, a v reťazi jeho karta a história rolí. Doplniť vetu podľa prvej kontroly. Čítanie textu; ostatné jazyky som nepozeral.

## Ukladanie a synchronizácia: tri opísané príčiny straty

Čítal som po riadkoch `dokumenty/spravca.ts`, `siet/priestor.ts`, `siet/prijimac.ts`, `ulozisko/databaza.ts` a rozdiel oproti `2a5c0a3`. Spustené: `ulozisko.test.ts` (14 testov vrátane U12 až U14) a `synchronizacia.test.ts` (43 testov vrátane S36, S37): prešli.

- **Úspech ohlásený pred zápisom (č. 2):** `ulozZvysok` najprv čaká, kým nič nebeží, až potom pozerá, čo ostalo; `zatvorVsetko` a `predPozadim` skončia chybou, keď niečo neuložené ostalo; zmeny editora ostávajú v pamäti aj po zatvorení editora a dokument s nimi sa z pamäte nevyhodí. `Databaza.zapis` sa splní až na `oncomplete`. Sedí.
- **Stav starého spojenia v novom (č. 1):** nulovanie stavu ide cez rad úloh, `#prihlasene` a koniec `#krok` nič netvrdia o skončenom spojení, „rad dočítaný“ smie povedať len odpoveď na najnovšiu otázku. Prešiel som všetky polia stavu spojenia; ďalšie miesto, kde by stará úloha pokazila nové spojenie, som nenašiel.
- **Kurzor pred uloženým obsahom (č. 3):** kurzor preskočí vlastné obálky, len keď je ich obsah naozaj uložený (`potvrdene` po `vyprazdni`); prijaté obálky a kurzor idú v jednej transakcii a tá sa nepotvrdí, ak sa dokument medzitým načítal znova. Sedí.

Miesta s podobným tvarom, ktoré som našiel (všetko úsudok z kódu, bez skúšky; žiadne nevedie k strate poctivého textu bez zlyhávajúceho úložiska):
- `priestor.ts` r. 1187–1213: medzi `vyprazdni()` a `potvrdene()` môže pri dávke s viacerými dokumentmi (jeden treba načítať z disku) pribudnúť nový zápis editora, ktorý zoberie so sebou skôr neuloženú zmenu; ak potom zlyhá a aplikácia spadne, kurzor už vlastnú obálku preskočil a zariadeniu tá zmena chýba. Veľmi úzke okno a len pri zlyhávajúcom úložisku. Oprava: v `potvrdene` vrátiť `false`, aj keď na dokument čaká alebo beží zápis.
- `prijimac.ts` r. 440–456 (`zmazMiestne`) a `priestor.ts` `#prijate`: pamäť sa mení pred zápisom; pri zlyhaní zápisu je pamäť do reštartu popredu. Vedie najviac k zvyškom v úložisku alebo k druhej záchrannej kópii, nie k strate.
- `prijimac.ts` r. 407: `vPotvrdenejVerzii` dostane `odoslane`, ktoré po zlyhanom zápise môže siahať za to, čo dokument má; ak `forkAt` vtedy vyhodí chybu, `poDocitani` zlyhá pri každom spojení. Neskúšal som, či knižnica chybu naozaj vyhodí.

## Záchranný kód a spoločné zariadenie

- **Výmena záchranného kódu (čítanie `jadro.ts` r. 774–829, `ucet/zachrana.ts`, `server/src/schranka.ts` `zapisZalohu`):** poradie nová záloha → kód do úschovy → poznámka „zrušiť starú“ → zápis do dokumentu účtu → zrušenie starej znesie prerušenie v každom bode: v každej chvíli platí aspoň jeden kód, ktorý zariadenie vie ukázať. Po prerušení pred zápisom do dokumentu ostane na serveri nová záloha, ku ktorej kód nikto nevidel (neškodná), platí starý. Po prerušení po zápise platí nový a starý sa zruší pri najbližšom overení; človek ho nemusel vidieť, ale `kodJeOdlozeny` je vtedy `false`. Dve súbežné výmeny na dvoch zariadeniach: vyhrá jedna, záloha druhej ostane na serveri platná a nikto ju nezruší (kód mohol byť sekundu na obrazovke). Voči tomu, kto má dáta servera, starý kód spolu so starou zálohou účet otvorí stále (koreň sa nemení); to je známe z prvej kontroly. Vlastnou skúškou som to neskúšal.
- **Spoločné zariadenie:** má právo len na okruh `vsetci` (`maPravoNaOkruh`), server mu z okruhu dospelých nedá obálky, kľúče ani oznámenia, pri párovaní dostane len kľúče okruhu 0 (`pripojenie.ts` r. 135–137); R1 a R2 prešli. Po odobratí server spojenie zavrie, zariadenie dostane dôkaz (reťaz po záznam o odobratí), ohlási `odobrali_ma` a prestane synchronizovať; test „odobratý rodinný tablet“ prešiel. Spoločné veci, ktoré malo v čase odobratia, v ňom ostanú, kým ich niekto nezmaže (zámer návrhu). Vstup spoločného zariadenia má rovnakú dieru ako každé párovanie: N1.
- Po odchode alebo odobratí kohokoľvek čakajú zápisy ostatných do rodiny, kým sa nepripojí zariadenie hlavného účtu a nevymení kľúč. Autor to má medzi otvorenými vecami; potvrdzujem z kódu, že je to tak a že sa to samo vyrieši pripojením hlavného účtu.

## Novší stav servera (commity 0188310 a 83a3d02, hlava `vyvoj 8de84d7`)

Na žiadosť koordinátora som prešiel aj `git diff e5348c5 8de84d7 -- server/src packages/protokol/src` (v `packages/protokol/src` zmena nie je). Tento stav **nie je** v kópii `kontrola2`; server z neho som si rozbalil do (pracovná kópia) (mimo projektu) a tam spustil jeho testy V17, V18, S17, S34 z `server/test/priestor.test.ts`: 9 prešlo.

- **Budík a hromadné zmazanie (0188310), čítanie kódu + V17 a S34:** nič navyše sa nezmaže a nič sa nevynechá. `vyprazdni` mení len riadky `druh = 1` dokumentov z odovzdaného zoznamu a v správnom okruhu; budík berie len náhrobky `hotovo = 0 AND zmazat_po <= teraz`, najviac 1 000 naraz, zvyšok hneď ďalším budíkom; okamžité zmazanie ide v tej istej transakcii ako zápis obálok. Po uspaní objektu si server budík pred zápisom náhrobku zistí (`zistiBudik`), takže neskorší náhrobok skorší budík neprepíše; stratený budík sa obnoví pri prvom prihlásení zariadenia za deň. Dôsledok: trvalé zmazanie nastane až o polnoci UTC po uplynutí 30 dní (najviac o deň neskôr); klient s tým počíta. Nemeral som, či jeden `UPDATE` cez celý rad 250 000 riadkov prejde časom procesora na skutočnom Cloudflare.
- **Podiel čítania (83a3d02):** rodina natrvalo zaseknutá neostane, počítadlá sa o polnoci UTC nulujú, kto má v rade všetko, dostane odpoveď vždy, a komu chýba do 500 riadkov, číta z rezervy (V18, prešli). Treba však opraviť alebo vedome prijať **N3** (celé zariadenie odstavené do polnoci).
- Poznámky (nízke, úsudok z kódu): (1) okamžité zmazanie (`hned`) sa pri vyčerpanom podiele čítania odmietne kódom `preplnene` a klient potom do polnoci z toho priestoru neposiela nič; dnes bez dosahu, lebo okamžité zmazanie jadro ešte neponúka. (2) Neprihlásený pokus `ahoj` do rodiny prečíta zo SQL celú reťaz (`retazPoOdobratie`) a riadky sa pripočítajú k podielu rodiny; pri krátkej reťazi to nič neznamená, pri stovkách záznamov by bývalý člen vedel podiel míňať zvonka. Stačí výsledok držať v pamäti alebo čítanie pred prihlásením nepočítať. (3) Počet z príloh spojení (`citane`) sa o polnoci nenuluje; ide o najviac 2 000 riadkov na spojenie.

## Moje skúšky

Všetko miestne, server v pamäti alebo Miniflare. Spúšťanie po jednom súbore: `npx vitest run <súbor> --silent=false` (bez prepínača vitest výpisy úspešných testov skryje).

| Súbor | Skúšky | Výsledok |
| --- | --- | --- |
| `packages/jadro/test/kontrola-fable2/h1-nahrobok-zvysok.test.ts` | H1a (N2), H1b (N7) | zlyhajú (chyba trvá) |
| `packages/jadro/test/kontrola-fable2/h1c-po-vyprazdneni.test.ts` | H1c (N4) | zlyhá |
| `packages/jadro/test/kontrola-fable2/h2-vymena-tajomstiev.test.ts` | H2a, H2b člen, H2b spoločné (N1) | zlyhajú |
| `packages/jadro/test/kontrola-fable2/h3-kluce.test.ts` | H3a, H3b (nález 3 zavretý), H3c (N6) | H3a a H3b prešli, H3c zlyhá |
| `packages/jadro/test/kontrola-fable2/h5-podiel-citania.test.ts` | H5 (N3, klient) | zlyhá |
| `server/test/kontrola-fable2/j1-plny-priestor.test.ts` | J1, J2 (N8) | J1 prešla, J2 zlyhá |
| `server/test/kontrola-fable2/j3-denny-rozpocet.test.ts` | J3 (N5) | zlyhá |

Spustené sady projektu (po jednom súbore): `rodina` 34, `parovanie` 26, `synchronizacia` 43, `ulozisko` 14: všetky prešli.

## Čo som nekontroloval

- Celú sadu testov naraz, `zbiehanie.test.ts` (S2, semienka), `skutocny-server.test.ts`, `zaloha`, `sifrovanie`, `zly-obsah`, `hladanie`, `nahrada`, testy aplikácie a skriptov; zo servera len skúšky vymenované vyššie.
- Obrazovky aplikácie okrem `Parovanie.svelte` a `ZachrannyKod.svelte` (čítanie); čo obrazovka urobí, keď `zatvor()` poznámky skončí chybou; hľadanie, export, náhradu (`nahrada.ts`).
- Záchranný kód a prechod na iný účet vlastnou skúškou (len čítanie a existujúce testy).
- N4 a N3 so skutočným jadrom proti skutočnému serveru v Miniflare; poctivú cestu do stavu N4 (plná kvóta) som neprehral, je to úsudok.
- Skutočný Cloudflare (či `databaseSize` klesá rovnako ako v Miniflare, čas procesora budíka, hibernácia), skutočné prehliadače a zariadenia.
- `src-tauri`, Android, nasadzovanie, závislosti: neotváral som ich.
- Ostatné jazyky textov a zásad súkromia.
- Zlomyseľného ČLENA rodiny s platným kľúčom (vie mazať a prepisovať spoločné veci aj bez chyby v kóde); spomínam ho len tam, kde mu oprava dala niečo navyše (N3, N8).
