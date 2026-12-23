# Kontrola: kapacita servera a úsporné odosielanie (23. 12. 2026)

> **Stav 23. 12. 2026:** zmeny servera z tejto správy sú hotové, úsporné odosielanie sa pripravuje. Čísla platia pre kód pred ním.

> Hotové 23. 12. 2026. Označenia: **zmerané** (miestny workerd), **z dokumentácie**, **odhad**.

Recenzent: Fable (nezávislá kontrola, nič nenasadené, nič necommitnuté). Vlastný worktree: (pracovná kópia) (odpojený od `origin/vyvoj`, 8de84d7).

## 0. Čo je už overené z dokumentácie Cloudflare (stav stránok 21.–22. 12. 2026)

| Vec | Bezplatný plán | Workers Paid (5 USD/mes.) | Zdroj |
| --- | --- | --- | --- |
| Požiadavky Workera | 100 000 / deň, potom chyba 1027 do polnoci UTC | 10 mil./mes. v cene, potom 0,30 USD / mil. | workers/platform/pricing, limits |
| Čas procesora Workera | 10 ms na požiadavku | 30 mil. ms/mes. v cene, potom 0,02 USD / mil. ms | workers/platform/pricing |
| Požiadavky Durable Objects | 100 000 / deň (zvlášť počítadlo od Workera) | 1 mil./mes. v cene, potom 0,15 USD / mil. | durable-objects/platform/pricing |
| Čo je požiadavka objektu | otvorenie spojenia = 1; prijaté správy 20 : 1; volanie RPC (hlásenie bráne) = 1; budík = 1; odoslané správy a `ping` s automatickou odpoveďou = 0 | to isté | tamže |
| Čas behu objektu | 13 000 GB-s / deň (128 MB → asi 28 hodín behu) | 400 000 GB-s/mes. v cene, potom 12,50 USD / mil. GB-s | tamže |
| Nečinný objekt, ktorý sa smie uspať | neúčtuje sa | neúčtuje sa | tamže + lifecycle |
| Zapísané riadky SQLite | 100 000 / deň | 50 mil./mes. v cene, potom 1,00 USD / mil. | tamže |
| Prečítané riadky SQLite | 5 mil. / deň | 25 mld./mes. v cene, potom 0,001 USD / mil. | tamže |
| Uložené dáta | 5 GB spolu | 5 GB v cene, potom 0,20 USD / GB a mesiac | tamže |
| `setAlarm()` | 1 zapísaný riadok | 1 zapísaný riadok | tamže |
| Statické súbory (aplikácia, stránka) | zadarmo, bez limitu | zadarmo, bez limitu | workers/platform/pricing |
| Čas procesora objektu | 30 s na požiadavku (10 ms platí pre Worker, nie pre objekt) | 30 s, dá sa zvýšiť | durable-objects/platform/limits |
| Jeden objekt | mäkký limit asi 1 000 požiadaviek/s, potom chyba „overloaded“ | to isté | tamže |

## 1. Zmerané: čo stojí server jedna vec (dnešný kód, vetva `vyvoj`)

Spôsob: skutočné jadro (6 zariadení: dvaja dospelí s telefónom a počítačom, dve deti s telefónom; súkromné priestory a jedna rodina) proti skutočnému Workeru v miestnom workerd (Miniflare). Čas zariadení simulovaný, hodiny servera posúvané s ním, objekt sa uspáva po 10 s ticha ako v Cloudflare. Riadky sú z `rowsRead`/`rowsWritten` kurzorov SQL (to isté číslo ide do faktúry) vrátane objektu `brana` a `setAlarm`. Skúšky: `packages/jadro/test/kapacita-jednotky.test.ts` a `kapacita-den.test.ts` vo worktree (pracovná kópia) (necommitnuté).

| Čo človek urobí | Požiadavky Workera | Požiadavky objektov | Prijaté správy | Zapísané riadky | Prečítané riadky |
| --- | --- | --- | --- | --- | --- |
| otvorí aplikáciu (dospelý: súkromný priestor + rodina) | 2 | 2,25 | 5 | 0 | 70 – 110 |
| otvorí aplikáciu (dieťa) | 2 | 2,2 | 4 | 0 | 55 |
| prvé otvorenie v daný deň | 2 | 2,25 | 5 | 2 | 240 (číta, čo pribudlo) |
| vráti sa do 2 minút, spojenie žije | 0 | 0,15 | 3 | 0 | 43 |
| vráti sa po 20 minútach, spojenie je mŕtve | 2 | 2,25 | 5 | 0 | 105 |
| hodina s otvorenou aplikáciou bez práce (120 × `ping`) | 0 | 0 | 0 | 0 | 0 |
| pridá 1 položku | 0 | 0,05 | 1 | 1 | 29 |
| vloží 5 položiek naraz | 0 | 0,05 | 1 | 1 | 29 |
| **E1** 30 položiek po jednej za 4 minúty | 0 | 1,5 | 30 | **30** | 290 |
| **E2** nákup sám, 30 odškrtnutí za 25 minút | 0 | 1,5 | 30 | **30** | 870 |
| **E3** nákup dvaja, 30 odškrtnutí za 13 minút | 0 | 1,5 | 30 | **30** | 870 |
| nová poznámka (300 znakov) | 0 | 0,05 | 1 | 1 | 22 |
| **E4** vlastná poznámka písaná 20 minút | 0 | 4,05 | 81 | **81** | 1 650 |
| **E5** spoločná poznámka 20 minút, druhý číta | 0 | 4,05 | 81 | **82** | 2 130 |
| zmaže poznámku | 0 | 0,05 | 1 | 5 | 24 |
| jednorazovo: nový účet | 3 | 5,2 | 3 | 38 | 48 |
| jednorazovo: založenie rodiny | 1 | 2,4 | 7 | 32 | 73 |
| jednorazovo: nový člen rodiny (nový účet + vstup) | 6 | 8,8 | 16 | 36 | 100 |
| jednorazovo: druhé zariadenie účtu | 5 | 6 | 19 | 3 | 100 |

Čo z toho vidno:

- **Otvorenie aplikácie nestojí žiadny zápis, ale dve požiadavky Workera a 2,25 požiadavky objektov.** Preto počet otvorení určuje spotrebu požiadaviek a písanie určuje spotrebu riadkov. Sú to dva nezávislé limity.
- **`ping` naozaj nestojí nič** (zmerané: 120 pingov za hodinu, nula obslúh objektu). Otvorená aplikácia na počítači celý deň je zadarmo.
- **Jedna obálka = presne jeden zapísaný riadok**, réžia hlásení bráne je malá (v celom meraní 30 riadkov brány na 440 riadkov priestorov, teda asi 7 %).
- Malá obálka má 190 – 430 bajtov, v databáze zaberie s réžiou SQLite asi 450 – 550 bajtov. Prázdny priestor má 37 kB, záchranná záloha 8 kB.
- Čas behu objektu: miestne pod 1 ms na správu (376 ms na 436 obslúh). V prevádzke rátam 5 – 50 ms na udalosť (odhad; overenie podpisu a zápis).

## 2. Zmerané: deň štvorčlennej rodiny, prepočet na jedného človeka

Rodina: 2 dospelí (telefón + počítač), 2 deti (telefón). Čísla sú za deň a človeka (rodina ÷ 4), ustálený deň. **Koľko ľudia aplikáciu otvárajú a píšu, je môj odhad; čo to stojí, je zmerané.**

| Profil (čo robí rodina za deň) | Požiadavky Workera | Požiadavky objektov | Zapísané riadky | Prečítané riadky | Nové dáta |
| --- | --- | --- | --- | --- | --- |
| **málo**: telefón 3× (deti 2×), 6 položiek naraz, 6 odškrtnutí, minúta písania | 5 | 6 | 9 | 400 | 3 kB (1,1 MB/rok) |
| **bežne**: telefón 8× (deti 5×), počítač 2× po 30 min, 18 položiek, nákup 16, písanie 5 + 5 + 3 + 3 + 3 min | 15 | 19 | 40 | 1 500 | 13 kB (4,7 MB/rok) |
| **veľa**: telefón 25× (deti 15×), počítač 4× po 2 h, 55 položiek, nákup 45 vo dvojici, písanie 40 + 40 + 20 + 20 + 15 min | 44 | 59 | 184 | 5 800 | 67 kB (24 MB/rok) |
| odhad koordinátora (`kapacita.py`, bežne) | 40 | 49 | 35 | 3 000 | 3,5 MB/rok |

- Odhad koordinátora sedel v riadkoch, **požiadavky nadhodnotil asi 2,5-krát** (rátal 40 spojení na človeka, namerané správanie dá 15) a **miesto podhodnotil** (bežne 4,7 MB namiesto 3,5; veľa 24 MB namiesto 11).
- Ďalej rátam so **zmesou 50 % málo, 40 % bežne, 10 % veľa**: 13 požiadaviek Workera, 17 požiadaviek objektov, 39 zapísaných a 1 400 prečítaných riadkov, 4,8 MB za rok na človeka. „Človek“ = ten, kto aplikáciu v daný deň použije. Ak ju denne otvorí len polovica zaregistrovaných, unesie server dvakrát toľko zaregistrovaných.
- Čas behu objektov: miestne 60 ms na človeka a deň; v prevádzke rátam 2 s (odhad, 20 ms na udalosť). Limitom nie je ani pri 100 000 ľuďoch.
- Opravený výpočet: (pracovná kópia).

## 3. Odpoveď A: kapacita

### Bezplatný plán – čo dôjde prvé

| Limit | Koľko ľudí denne unesie (zmes) | Poznámka |
| --- | --- | --- |
| **vlastný strop v kóde `UCTY_MAX` = 300 účtov** | **100 – 150 ľudí** | dôjde ako úplne prvé; je to premenná, dá sa zvýšiť v paneli |
| **miesto 5 GB (strop v kóde 4,5 GB)** | **1 000 po prvom roku, 340 po treťom** | bez zhutňovania rastie navždy; kvóty priestorov ho zastavia najneskôr na 15 MB na človeka |
| zapísané riadky 100 000 (strop v kóde 80 000) | 2 000 | pri dni dvakrát horšom než priemer (Vianoce) a polovici limitu pre druhý projekt len **500** |
| prečítané riadky 5 mil. (strop 4 mil.) | 2 900 | to isté: 700 |
| požiadavky objektov 100 000 | 6 000 | 1 500 |
| požiadavky Workera 100 000 | 7 700 | 1 900; útočník ich vie minúť sám (adresa `workers.dev` nemá ochranu) |
| čas behu 13 000 GB-s | nad 50 000 | nie je limitom |

Špička počas dňa (všetci večer) nevadí: limity sú denné, nie za minútu, a dokumentácia žiadny minútový limit Workera neuvádza. Spoločný objekt `brana` dostane od človeka menej než jedno volanie denne (zmerané: 2 – 3 volania na rodinu a deň), pri 100 000 ľuďoch je to rádovo desať volaní za sekundu v špičke proti mäkkému limitu 1 000. **Úzkym miestom nie je.**

### Tabuľka

Cena je odhad mesačnej faktúry (zmes; v zátvorke rozpätie od „všetci málo“ po „všetci veľa“). Dnešný kód, bez úsporného odosielania a bez zhutňovania.

| Ľudí denne | Stačí zadarmo? | Platený plán po 1. roku | po 3. roku | Úzke miesto |
| --- | --- | --- | --- | --- |
| 100 | áno | 5 USD | 5 USD | nič; strop 300 účtov práve stačí |
| 300 | áno, po zvýšení `UCTY_MAX` na asi 1 000; po treťom roku je miesto na hrane (4,4 z 4,5 GB) | 5 USD | 5 USD (5 – 8) | strop účtov, neskôr miesto |
| 1 000 | **nie spoľahlivo**: miesto sa minie do roka, v silný deň dôjdu zapísané riadky | 5 USD (5 – 9) | 7 USD (5 – 19) | miesto, zapísané riadky |
| 3 000 | nie | 7 USD (5 – 19) | 13 USD (6 – 48) | miesto |
| 10 000 | nie | 14 USD (6 – 62) | 34 USD (11 – 160) | miesto |
| 30 000 | nie | 36 USD (12 – 290) | 94 USD (25 – 580) | miesto, potom zapísané riadky |
| 100 000 | nie | 190 USD (31 – 1 100) | 380 USD (75 – 2 050) | miesto a zapísané riadky |

- **Odkedy sa platí navyše:** základných 5 USD pokryje asi 1 000 ľudí denne v prvom roku. Prvá položka nad rámec je **miesto** (5 GB v cene, potom 0,20 USD za GB a mesiac), druhá zapísané riadky (50 mil. mesačne v cene = asi 40 000 ľudí, potom 1 USD za milión), tretia požiadavky objektov (1 mil. v cene = 2 000 ľudí, ale len 0,15 USD za milión). Požiadavky Workera sú v cene do 25 000 ľudí.
- **Hrubé pravidlo:** nad 1 000 ľudí pribudne 1 USD mesačne na každých 1 000 ľudí v prvom roku a asi 3 USD v treťom, lebo dáta sa nikdy nemažú.
- **Strop nákladov na miesto** dávajú kvóty priestorov (5 MB súkromný + 10 MB na účet v rodine): najviac 15 MB na človeka, teda 3 USD mesačne na 1 000 ľudí. Vyššie to bez zmeny kvót nepôjde.
- **Technická hranica** v dohľade nie je: platený plán nemá denné limity, objekt je na priestor, `brana` má rezervu dva rády. Hranica je **cenová**: pri 10 000 ľuďoch 15 – 35 USD mesačne, pri 100 000 ľuďoch 200 – 400 USD mesačne z vlastného vrecka. So zhutňovaním a úsporným odosielaním odhadujem tretinu (nezmerané).
- **Pri prekročení:** zadarmo požiadavky a zápisy zlyhajú do polnoci UTC, nič sa neúčtuje, aplikácia beží offline (klient to zvláda, test V18). Na platenom pláne sa **nič nezastaví, len sa účtuje** – preto treba strop výdavkov (nižšie).

**Veta pre laika:** Zadarmo to bezpečne unesie asi 300 ľudí (s rezervou pre druhý projekt a najviac dva až tri roky, potom dôjde miesto), za 5 USD mesačne asi 1 000 ľudí, potom rátaj 1 až 3 USD mesačne za každých ďalších 1 000 ľudí; technický strop nehrozí, pri 100 000 ľuďoch by to stálo rádovo 200 až 400 USD mesačne.

### Čo ešte zváženie ukázalo

- **Rodina s veľa zariadeniami:** 12 členov × 3 zariadenia = 36 spojení, strop objektu je 100 prihlásených. Rozposielanie ostatným je zadarmo (odoslané správy sa neúčtujú). Každé zariadenie si každú obálku prečíta raz, čítanie rastie s počtom zariadení, limitom nie je.
- **Útok alebo pokazený klient na platenom pláne stojí peniaze, nie výpadok.** 100 miliónov požiadaviek = asi 30 USD za Worker a 15 USD za objekty; účtuje sa aj odmietnutá požiadavka. Strop spojení na serveri (30 za hodinu na zariadenie) je len v pamäti objektu a po 10 s ticha sa stratí – v praxi chráni len klientov strop. Ochrana: strop výdavkov v Cloudflare a vlastná doména s pravidlom na počet požiadaviek.
- **Denné zápisy, ktoré nie sú obsah:** každé zariadenie zapíše raz denne do každého priestoru riadok „naposledy videné“ (zmerané: 2 riadky pri prvom otvorení dňa). V profile „málo“ je to tretina všetkých zápisov (12 z 36 na rodinu). Zápis raz za týždeň by ušetril asi 3 riadky na človeka a deň bez viditeľnej straty.

### Čo pripraviť v kóde pred prechodom na platený plán

1. **`VELKOST_MAX_MB = 4500` je konštanta v `server/src/schranka.ts`**, nie premenná. Na platenom pláne by pri 4,5 GB zastavila nové účty, hoci miesto je neobmedzené. Urobiť z nej premennú Workera (`VELKOST_MAX_MB`) a pridať do bieleho zoznamu.
2. `UCTY_MAX` 300 → podľa rozpočtu (napr. 3 000), `RIADKY_MAX` 80 000 → napr. 500 000, `CITANIE_MAX` 4 mil. → napr. 100 mil. Stropy **nerušiť**: na platenom pláne sú jedinou brzdou faktúry. Nastaviť ich ako „rozpočet ÷ cena“.
3. **Strop výdavkov a upozornenie e-mailom** v paneli Cloudflare (dokumentácia: strop zastaví všetky Workery účtu, teda aj druhý projekt – rozhodnúť vedome).
4. Počítadlo živých účtov v `brana` (`zivych()`) po každom prebudení prečíta celú tabuľku priestorov. Pri 300 účtoch nič, pri 100 000 je to 100 000 prečítaných riadkov na každé založenie účtu po prebudení. Nahradiť udržiavaným počtom skôr, než bude účtov nad 10 000.
5. Kvóty priestorov (5 MB, 10 MB na účet) ponechať – sú stropom ceny za miesto. Zhutňovanie (0002 §6) je jediná vec, ktorá cenu aj bezplatný strop mení zásadne.
6. Vlastná doména pred plateným plánom (pravidlá na počet požiadaviek); 0004 to už žiada pred vydaním rodine.
7. Text v 0002 §9 „Jeden objekt má v bezplatnom pláne strop 1 GB“: dokumentácia si odporuje (tabuľka 10 GB, otázky a odpovede 1 GB). Kvóty sú hlboko pod oboma.

## 4. Odpoveď B: úsporné odosielanie (návrh 0006)

**Verdikt: smer je správny, zásady 1 – 4 platia. Šetriť sa oplatí pri písaní poznámok, nie pri zoznamoch. Dve podmienky skúšky sa s navrhnutými časmi nedajú splniť a tri veci ohrozujú „zoznam načas“ viac než samotné časy.**

Východisko (zmerané dnes): E1 = 30 obálok, E2 = 30, E3 = 30, E4 = 81, E5 = 82. V bežnom dni tvorí písanie poznámok viac než polovicu zapísaných riadkov, zoznamy asi pätinu.

### Zmeny návrhu podľa dôležitosti

1. **Návrat do aplikácie s mŕtvym spojením (dôležitejšie než všetky časy).** Dnes po návrate z pozadia klient pošle `daj` a na odpoveď čaká 10 s, až potom otvorí nové spojenie (+1 s). Telefón vytiahnutý v obchode tak môže 11 s ukazovať starý zoznam. Návrh: pri odchode do pozadia po odoslaní **spojenie zavrieť** (telefón hneď, počítač po 5 minútach skrytia) a pri návrate otvoriť nové hneď. Cena: návrat do 2 minút stojí 2 požiadavky namiesto 0,15; väčšina návratov je aj tak s mŕtvym spojením. Prínos navyše: prítomnosť na serveri znamená „niekto sa naozaj pozerá“, nie „telefón vo vrecku“.
2. **Strop spojení v klientovi počíta aj pokusy, ktoré na server nedošli.** 30 za hodinu na zariadenie a priestor; každý návrat do popredia a každá udalosť `online` počítadlo pokusov nuluje. V obchode so slabým signálom sa dá strop minúť a telefón ostane hodinu offline. Počítať len spojenia, ktoré dostali výzvu servera, alebo zvýšiť na 60. S tým súvisí: odstup pokusov rastie do 15 minút; kým je aplikácia viditeľná a niečo čaká (alebo je režim v obchode), držať ho najviac na 30 s. Pokus, ktorý nedôjde, nič nestojí.
3. **Prítomnosť musí byť bezpečná pri neistote.** Starší server správu `pritomni` nepošle: klient vtedy musí predpokladať, že niekto pripojený je (rýchle časy). Poslať ju ako **novú správu**, nie nové pole vo `vitaj` – dekodér je prísny a starší klient by `vitaj` s novým poľom odmietol; neznámu správu ignoruje (overené v `spojenie.ts`). Rozposlanie počtu pri pripojení a odpojení nestojí nič (odoslané správy sú zadarmo, objekt je v tej chvíli aj tak hore).
4. **Podmienka E1 („najviac tretina obálok“) sa s 1,5 s / 6 s nesplní a nemá sa plniť.** Položky písané 8 s od seba pôjdu každá zvlášť (30 obálok ako dnes). Spojiť by ich vedel len odklad nad 8 – 10 s, a to je presne okno „napísal poslednú položku a zaklapol počítač“. Úspora by bola asi 20 riadkov na nákup, teda 2 – 3 riadky na človeka a deň z 40. **Nechať zoznamy rýchle (1,5 s / 6 s) a podmienku E1 vypustiť**; E1 nahradiť podmienkou „zoznam je na serveri do 3 s od poslednej položky“.
5. **E2 (nákup sám) s 10 s / 20 s neušetrí nič**: odškrtnutia sú 50 s od seba, každé pôjde zvlášť (30 obálok). Ak sa má šetriť, tak pri „nikto iný nie je pripojený“ **60 s / 3 min** (30 odškrtnutí → asi 9 obálok). Bezpečné je to len s bodmi 1 a 3: len čo sa pripojí druhý, server to ohlási a čakajúce ide hneď. Ak body 1 a 3 nebudú, nešetriť tu vôbec.
6. **Dve triedy namiesto troch.** Trieda „čoskoro“ je zbytočná: spoločná poznámka, ktorú niekto práve číta, ide podľa prítomnosti 5 s / 20 s; ktorú nikto nečíta, môže ísť ako „pokojne“. Ostane: **hneď** (zoznamy, zdieľanie, správa rodiny, zmazanie) a **pokojne** (všetko ostatné), plus pravidlo prítomnosti. Menej kombinácií na skúšanie.
7. **Prítomnosť vlastného druhého zariadenia nemá zrýchľovať vlastné poznámky.** Podľa návrhu by otvorený počítač a telefón toho istého človeka skrátili „pokojne“ na 5 s / 20 s a úspora E4 by zmizla (81 → asi 60 obálok). V súkromnom priestore pri prítomnosti len vlastných zariadení stačí 15 s / 60 s; 5 s / 20 s len keď je pripojený iný člen rodiny alebo je dokument otvorený inde.
8. **„Pokojne“ 45 s / 3 min: súhlasím, s doplnením.** E4 vyjde na 7 – 8 obálok z 81 (výpočet, nie meranie). Cena: zaklapnutý počítač uprostred písania nechá na serveri text starý až 3 minúty (dnes 15 s); nič sa nestratí, len príde, keď sa počítač zobudí. Doplniť do zásady 3 **stratu zamerania okna** (`blur`) na počítači – používateľ, ktorý prepne inam, je najčastejší predzvesť odchodu.
9. **Odchod do pozadia na telefóne – čo naozaj stihne odísť.** iPhone dá stránke po skrytí rádovo sekundy a nezaručene; `predPozadim` robí zápis do IndexedDB, export, šifrovanie, podpis a až potom `send`, teda niekoľko asynchrónnych krokov. Pri triede „hneď“ (1,5 s) býva v tej chvíli už všetko preč; pri „pokojne“ (45 s) **treba počítať s tým, že na iPhone posledných až 45 s písania odíde až pri ďalšom otvorení**. Nič sa nestratí (zmena je uložená v zariadení pred odoslaním). Návrh bod 4 („aplikácia povie: Zoznam ešte neodišiel“) sa na telefóne pri odchode nedá ukázať; treba **stály malý stav pri zozname** (odoslané / čaká), nie hlásenie pri zatváraní. Na počítači sa dá pri neodoslanom zozname použiť `beforeunload`. Spoľahlivé odoslanie pri skrytí by chcelo prijímať dávku aj cez HTTP (`fetch` s `keepalive`); to je práca na serveri navyše, **až neskôr**, ak skúška na iPhone ukáže, že to treba.
10. **Dvaja v obchode (E3):** 1,5 s + cesta sieťou dá druhému zmenu do 2 s, podmienka 3 s je splniteľná, ak sú obaja pripojení (bod 1). Úspora žiadna a nemá byť.
11. **Náhly pád a nákup bez signálu:** zmena je v zariadení trvalo skôr, než sa pošle, po štarte ide znova (dnešné správanie, testy S2). Bez signálu zoznam funguje, čerstvosť treba ukazovať podľa posledného **potvrdeného** dočítania radu, nie podľa otvoreného spojenia. Bod 5 návrhu (najviac 2 s čakania) je v poriadku, ak sa medzitým ukáže „overujem“.
12. **Starší klient:** posiela s 2 s / 15 s ako dnes, nič sa nepokazí; správu `pritomni` ignoruje.

### Čo návrh ušetrí a čo nevidí

- **Najväčší prínos návrhu je miesto, nie riadky.** Malá obálka nesie asi 150 bajtov šifrovania a podpisu a ďalších 100 – 200 bajtov réžie; 81 obálok za 20 minút písania je 26 kB na 4 000 znakov. Osem obálok bude odhadom 6 – 8 kB. Keďže miesto je úzke miesto bezplatného aj plateného plánu, **písanie v dávkach je najlacnejšia náhrada zhutňovania** a treba to do zdôvodnenia návrhu napísať.
- Odhad účinku na človeka a deň (nezmerané, kód ešte nie je): zapísané riadky bežne 40 → asi 22, veľa 184 → asi 60; miesto bežne 4,7 → asi 2,5 MB za rok. Bezplatný strop podľa zápisov by stúpol z 2 000 na asi 3 500 ľudí, podľa miesta po roku z 1 000 na asi 2 000.
- **Stojí za to teraz:** body 1 – 8 a zápis „naposledy videné“ raz za týždeň namiesto denne (časť 3).
- **Až neskôr:** zhutňovanie (0002 §6, leto 2027 – jediné, čo rieši miesto natrvalo); odoslanie cez HTTP pri skrytí (bod 9); vynechanie `daj`, keď `vitaj` ukáže, že nič nepribudlo (ušetrí 2 – 3 z 5 správ pri otvorení, teda 7 % požiadaviek objektov – málo).
- **Nestojí za to:** jedno spojenie pre súkromný priestor aj rodinu. Ušetrilo by polovicu požiadaviek, ale tie nie sú úzke miesto, a Worker by musel spojenie sám držať a prepájať na dva objekty.

## 5. Čo som nekontroloval

- Nič nebežalo v skutočnom Cloudflare: čas behu objektu, čas procesora Workera (10 ms zadarmo), jurisdikcia `eu` a to, čo panel naozaj naúčtuje, treba overiť skúšobným serverom (0004). Ceny a limity sú z uložených kópií stránok dokumentácie z 21. – 22. 12. 2026.
- Správanie ľudí (počet otvorení, minút písania) je odhad; skutočné čísla dá panel po prvých týždňoch.
- Správanie iPhonu a Androidu pri odchode do pozadia a životnosť spojení v pozadí som neskúšal na zariadení; vychádza zo všeobecne známeho správania prehliadačov.
- Návrh 0006 nie je v kóde, jeho účinok je výpočet. Profil „veľa“ bol zmeraný jeden deň, ostatné tri dni.
- Prílohy (R2), upozornenia (Web Push), trvalé zmazanie budíkom a obnova zdola v meraní nie sú.
- Vetvu `praca/jadro` som nečítal.
