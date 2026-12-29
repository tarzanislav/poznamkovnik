# 0002 – Synchronizácia a server

- Stav: **prijaté 22. 12. 2026 po nezávislej kontrole** (dve kolá)
- Súvisí: 0001 (dátový model), 0003 (šifrovanie), **0004 (prevádzka: adresy, účet, nasadenie – pri rozpore platí 0004)**, `docs/nemenne-hodnoty.md`, `docs/testy-jadra.md`
- Zmeny z posudku: Z8, Z10–Z14, Z20, Z35, Z60; nálezy kontroly B3, B6–B11, O1, O3, O4, O6–O10, O16

## 1. Zhrnutie

- Klient je jedno jadro v TypeScripte: dokumenty Loro v pamäti, trvalo v IndexedDB, zmeny odchádzajú ako zašifrované **obálky**.
- Server je Cloudflare Worker s dvoma triedami Durable Objects so SQLite, jurisdikcia `eu`. Obálky **radí, ukladá a rozposiela**. Nič nedešifruje a nič nespája.
- Každý okruh priestoru má vlastný rad obálok s poradím `por`. Jedna obálka = jeden dokument = jeden riadok.
- **Vo vlne 1 server nemá snapshoty a nič nezhutňuje.** Úplný obsah dávajú samotné obálky; nové zariadenie ich stiahne od začiatku (kontrola namerala import 3 000 zmien za 0,1–0,2 s).
- **Server nikdy sám nespôsobí zmazanie miestnych dát** (0003 §1).

## 2. Knižnice (verzie z registra npm 22. 12. 2026)

| Knižnica | Verzia | Kde | Poznámka |
| --- | --- | --- | --- |
| `loro-crdt` | 1.21.1 | klient | WASM 2,46 MB, gzip 1,02 MB (merané) |
| `loro-prosemirror` | 0.4.4 | klient (M2) | žiada `loro-crdt ^1.10.2`; väzba overená v prehliadači 22. 12. (0001 §5 M2) |
| `@noble/ciphers`, `curves`, `hashes` | 2.5.0, 2.5.0, 2.5.0 | **len klient** | 0003 §2 |
| WebCrypto (`crypto.subtle`) | – | **server** | SHA-256 a Ed25519; šetrí 10 ms procesora na požiadavku v bezplatnom pláne (O16) |
| `idb` | 8.0.4 | klient | dá sa nahradiť vlastným kódom |
| `wrangler`, `miniflare`, `esbuild`, `vitest`, `fake-indexeddb` | 4.173.1, 5.20261208.1, 0.28.2, 5.1.2, 6.2.9 | vývoj | `miniflare` a `esbuild` sú súčasťou wranglera; testy servera bežia priamo v nich, lebo `@cloudflare/vitest-pool-workers` nepodporuje vitest 5 |

Verzie sa pripnú presne aj s odtlačkom v súbore so zámkom; nové verzie sa prijímajú s oneskorením 7 dní.

**Formát správ:** binárny rámec `typ (1 bajt) | dĺžka hlavičky (4 bajty, big-endian) | hlavička JSON | binárne telo`. Bez knižnice. Záväzný popis všetkých správ, obálok a limitov je kód `packages/protokol/` (spoločný pre klienta aj server); telo je zoznam položiek, pred každou je jej 4-bajtová dĺžka. Dekodér je prísny: neznáme pole hlavičky je chyba, nové pole preto príde len s novým číslom protokolu (§7).

## 3. Obálka

| Pole | Bajty | Význam |
| --- | --- | --- |
| `verzia` | 1 | teraz 1 |
| `druh` | 1 | 1 zmena, 2 vyhradené (snapshot), **3 náhrobok, 4 zrušenie náhrobku** |
| `dok` | 16 | Id dokumentu |
| `okruh` | 1 | 0 `vsetci`, 1 `dospeli` |
| `epocha` | 4 | číslo kľúča okruhu |
| `zariadenie` | 16 | Id zariadenia odosielateľa |
| `priznaky` | 1 | bit 0: `hned` (len pri druhu 3 v okruhu 1) |
| `nonce` | 24 | náhodné |
| `dlzka` + `sifrotext` | 4 + n | XChaCha20-Poly1305 |
| `podpis` | 64 | Ed25519 zariadenia nad `"pn1-obalka" | priestor | všetko predošlé` |

- Otvorený text pri druhu 1: export Loro `update`. Pri druhu 3: `{ zmazane: čas, prilohy: [Id] }`. Pri druhu 4: prázdny.
- AAD šifry: `"pn1-obalka" | priestor | verzia | druh | dok | okruh | epocha | zariadenie | priznaky`.
- Server overí podpis kľúčom zariadenia z prihlásenia, okruh proti role a epochu proti aktuálnej. Klienti podpis vo vlne 1 neoverujú; je v obálke aj s účelom a priestorom už teraz, aby jeho neskoršie overovanie nebolo zmenou formátu (N2).
- **Jedna obálka nesie jeden dokument a najviac 4 MB** (4 000 000 bajtov aj s hlavičkou a podpisom). Väčšiu zmenu jadro odmietne pri zápise kódom `plne`. Náhrobok a jeho zrušenie majú najviac 8 kB (s najväčším počtom príloh má náhrobok 7,2 kB, bežne pod 200 B), lebo ich server do malej rezervy prijíma aj pri plnej kvóte (§9).

## 4. Protokol

### 4.1 Spojenie

`wss://<doména synchronizácie>/s/<priestor>`, jedno spojenie na priestor.

1. Server: `vyzva { nonce, generacia, cas_servera, protokol_min, protokol_max, aplikacia_min }`. `generacia = null` znamená, že priestor na serveri nie je; klient vtedy namiesto `ahoj` pošle `zaloz` (nový priestor alebo obnova zdola, §11), ktoré spojenie zároveň prihlási.
2. Klient: `ahoj { protokol, aplikacia, osvedcenie, podpis }`; podpis zariadenia nad `"pn1-ahoj" | priestor | nonce`.
3. Server overí, že identita z osvedčenia je podľa reťaze členstva členom, zariadenie nie je zablokované a podpis sedí. Odpovie
   `vitaj { generacia, rola, clenstvo_n, okruhy: [{ okruh, por_max, epocha }], prilohy: áno/nie, kvoty, zariadenia }`.
   Súkromný priestor reťaz členstva nemá: jeho členom je len identita, z ktorej je odvodené jeho Id, a `clenstvo_n` je `null`.

Chyby (`chyba { kod, … }`): `neznamy_clen`, `zablokovane` (nesie podpísaný výrok, 0003 §7.3), `zmazany_priestor` (nesie podpísaný výrok, 0003 §7.5; príde hneď namiesto výzvy), `existuje` (`zaloz` priestoru, ktorý medzitým založil niekto iný; klient sa pripojí znova), `stary_protokol`, `stara_aplikacia`, `plny`, `preplnene { skus_po }`, `pomalsie { skus_po }` (limit obálok za minútu; klient počká a pokračuje), `generacia`, `epocha { aktualna }`, `clenstvo { n }`, `bez_prava`, `nespravne`.

Vo `vitaj` dostane hlavný účet navyše `chybaju_kluce: [{ clen, okruh }]` – členovia, ktorým podľa reťaze patrí okruh, ale na serveri nemajú balík niektorej epochy (P7; 0003 §7.1).

Keď `neznamy_clen` príde na `ahoj` do **vlastného súkromného** priestoru, niekto ho obsadil podvrhnutou rodinou skôr, než ho majiteľ stihol založiť (Id sa počíta z verejnej identity). Klient vtedy raz pošle `zaloz` druhu `sukromny`; server dá vlastníkovi prednosť.

**Bez platného dôkazu klient pri žiadnej chybe nič nemaže** (B3): stav synchronizácie je `chyba` a zariadenie sa správa ako offline.

Keď sa pripojí zariadenie s novým Id, server pošle ostatným spojeniam tej istej identity `nove_zariadenie { zariadenie }`. Zariadenia, ktoré boli offline, ho spoznajú z poľa `vitaj.zariadenia`: je to zoznam všetkých zariadení účtu s dňom posledného spojenia a klient ho porovná so svojím.

**Udržiavanie spojenia** (O8): klient v popredí pošle raz za 60 s textový rámec `ping`; server odpovie cez `setWebSocketAutoResponse`, čo objekt neprebúdza a nepočíta sa ako požiadavka objektu. Bez `pong` do 10 s klient spojenie otvorí nanovo.

### 4.2 Odoslanie (B8)

Fronta balíkov neexistuje. O tom, čo treba poslať, rozhodujú dve polia pri dokumente v IndexedDB:

- `spinavy` – nastaví sa v tej istej transakcii ako zápis zmeny;
- `odoslane` – verzia Loro, ktorú server potvrdil. Po importe zmien zo servera sa do nej pridá aj prijatá verzia, inak by klient posielal späť cudzie zmeny.

Postup: po spojení a potom po uplynutí zberného času jadro pre každý špinavý dokument vyrobí obálku z `export({ mode: "update", from: odoslane })` a pošle `posli { cislo, okruh, prilohy? } + obálky` (spolu do 4 MB). Pri obálke druhu 3 nesie hlavička `prilohy: { dok: [Id príloh] }`; server si ich uloží k náhrobku, lebo do šifrovaného textu nevidí (P4).

**Ktorým kľúčom (P1):** klient šifruje **vždy najvyššou epochou okruhu, ku ktorej má overený balík kľúča**, a len vtedy, keď ten kľúč vznikol po poslednom odobratí v okruhu; inak čaká na nový (0003 §7.1). Ak server vo `vitaj` hlási nižšiu epochu, klient do okruhu **nič neodošle**, stav je `chyba` a udalosť `podozrivy_server`; zariadenie hlavného účtu chýbajúce záznamy reťaze a balíky epoch nahrá znova. Ak server hlási vyššiu, klient si vyžiada kľúč a dovtedy neposiela.

Okrem zmien posiela klient aj náhrobky odvodené zo stavu dokumentu (0001 §8, P3); netreba na ne frontu. Server každej obálke pridelí `por`, uloží ju ako jeden riadok a odpovie

`prijate { cislo, okruh, vysledky: [{ dok, por }  alebo  { dok, kod }], stopa }`.

Platné obálky sa uložia vždy; odmietnutá je len konkrétna obálka (`zmazany`, `epocha`, `bez_prava`, `plny`, `preplnene`, `nespravne`). Po `epocha` a `preplnene` príde hneď za `prijate` aj `chyba` s podrobnosťou. Jedna správa má najviac 100 obálok; ak by prekročila limit za minútu, server ju odmietne celú (`pomalsie`) a klient ju pošle znova bez zmeny. Po `prijate` jadro uloží `odoslane` = verzia v čase exportu a zruší `spinavy`, ak medzitým nič nepribudlo. Ostatným spojeniam s právom na okruh server pošle `nove { okruh, od, stopa } + obálky`.

**Kedy zmena odíde** určuje 0006: zoznamy a správa rodiny do 1,5 s, poznámky po 5 až 45 s podľa toho, kto je práve pripojený; pri zatvorení, odchode do pozadia a návrate siete ide všetko. Počet pripojených posiela server správou `pritomni { moje, ini }` po prihlásení a pri každej zmene; nič pritom nezapisuje. Klient, ktorý ju nepozná, ju ignoruje; klient, ktorý ju nedostal, predpokladá, že niekto pripojený je.

Opakovanie je bezpečné bez evidencie na serveri: tá istá zmena prijatá dvakrát stojí riadok navyše, Loro ju druhý raz ignoruje. Bez `prijate` do 10 s (a pri veľkej dávke o 1 s dlhšie na každých 20 kB; na pomalej sieti viac, 0008) klient spojenie zavrie a po novom spojení pošle znova, čo je stále špinavé. Zmeny dokumentu, ktoré sa nezmestia do jednej obálky (napr. pri obnove zdola), klient rozdelí na viac obálok v príčinnom poradí.

### 4.3 Príjem (B7, B10, O4)

- Klient má pre **každý okruh** vlastný `kurzor` a `stopa` (prvých 8 bajtov SHA-256 obálky na pozícii kurzora; server ju má uloženú pri riadku).
- `daj { okruh, od, stopa, najviac? }` → `zmeny { okruh, od, do, koniec, stopa } + obálky` po dávkach do 1 MB. V `daj` je `od` kurzor klienta; v `zmeny` a `nove` je `od` poradie prvej obálky, teda pri `zmeny` kurzor + 1. Na jedno `daj` príde jedna dávka; kým `koniec` nie je `true`, klient žiada ďalšiu. Ak `stopa` nesedí s riadkom `od` alebo je `od` vyššie ako `por_max`, server vráti `chyba generacia` a klient urobí obnovu zdola (§11).
- Správu `nove` s `od` vyšším ako `kurzor + 1` klient použije, ale kurzor posunie až po doplnení medzery.
- Kurzor, stopa a prijaté obálky sa zapisujú v **jednej transakcii**.
- **Obálka, ktorú klient nevie hneď použiť**, ide v tej istej transakcii do obchodu `odlozene` s dôvodom: `kluc` (chýba kľúč epochy), `verzia` (neznáma verzia obálky), `pisanie` (dokument je otvorený v editore a používateľ píše), `zavislost` (Loro pri importe ohlásil čakajúce zmeny), `poskodena` (nedá sa otvoriť alebo importovať, alebo má nižšiu epochu než predošlá v rade; už sa neskúša). Ostatné sa skúšajú znova po príchode kľúča, po aktualizácii, po 3 s bez písania a po každom ďalšom importe do toho dokumentu.
- Nové zariadenie alebo novo získaný okruh začína s kurzorom 0 a pri prvom načítaní používa `importBatch`.
- Okruh dokumentu je pevný; obálku známeho dokumentu z iného okruhu klient zahodí (O1).
- **Epocha v rade okruhu nikdy neklesá** (P1): obálku s nižšou epochou, než mala niektorá predošlá obálka v tom istom rade, klient nepoužije (ide do `odlozene` s dôvodom `poskodena`). Odobratý člen spojený so serverom tak nevloží obsah ani náhrobok klientom, ktorí novšiu epochu videli.
  - Hranica platí už od správy `nova_epocha`, ktorú klient dostal na dočítanom rade, hneď ako má overený kľúč novej epochy; nečaká sa na prvú obálku novej epochy. Samotné tvrdenie servera bez kľúča nič nemení. Začiatok každej epochy sa pamätá zvlášť aj so značkou kľúča, ktorým sa zistil; keď sa kľúč ukáže ako podstrčený, zabudne sa len ten jeho (0003 §7.1).
  - Výnimka: obálka staršej epochy, ktorá neobsahuje **nič, čo klient ešte nemá** (opakovanie po strate servera, §11), sa ticho použije.
  - Odložené obálky (`kluc`) sa posudzujú podľa svojho miesta v rade, nie podľa času, keď prišiel kľúč.
  - Správy `nove`, ktoré prídu skôr, než klient okruh dočíta, sa ignorujú; to isté príde v odpovedi na `daj`.
- **Poškodená obálka rad nezastaví** (P8): obálku, ktorú známy kľúč neotvorí alebo ktorú Loro odmietne, klient uloží do `odlozene` s dôvodom `poskodena`, kurzor posunie a číta ďalej. Znova ju neskúša.
- **Vyprázdnený riadok** (po trvalom zmazaní) si ponechá hlavičku obálky (po pole `priznaky`) a server ho posiela ako obálku, ktorá má len týchto 40 bajtov hlavičky (bez nonce, šifrotextu aj podpisu), takže `por = od + poradie` platí vždy a klient vie, ktorého dokumentu sa týka (P4). Je to znamenie, že zmazanie dokumentu je **trvalé** (0001 §8).

### 4.4 Miestne úložisko (IndexedDB, databáza `poznamkovnik`)

**Jadro beží v zariadení len raz** (B9). Drží zámok `navigator.locks.request("poznamkovnik-jadro")`; ďalšie okno alebo záložka dostane stav `uz_otvorene`. Lístky na ploche Windows jadro neotvárajú; údaje im posiela a zápisy od nich prijíma hlavné okno cez udalosti Tauri.

`PeerID` si Loro volí náhodne pri každom otvorení dokumentu. Jadro ho **nikdy neukladá, neodvodzuje a nevolá `setPeerId`** (mimo testov).

| Obchod | Kľúč | Hodnota |
| --- | --- | --- |
| `dokumenty` | `priestor, dok` | `okruh`, `druh`, `hlavicka` (kópia na zoznamy), `odoslane`, `spinavy`, `nahrobok` (posledný druh 3 alebo 4 v rade), `vyprazdnene`, `zmazaneTrvalo`, `hned_caka`; po štarte je celý obchod v pamäti |
| `snimky` | `priestor, dok` | miestny snapshot Loro; oddelený, aby sa pri každej zmene neprepisoval |
| `zmeny` | `n` (prideľuje databáza, `autoIncrement`, zápis cez `add`) + index `priestor, dok` | miestna alebo prijatá zmena od posledného miestneho snapshotu |
| `odlozene` | `priestor, okruh, por` | obálka a dôvod (`kluc`, `verzia`, `pisanie`, `zavislost`, `poskodena`) |
| `priestory` | `priestor` | generácia; pre každý okruh kurzor, stopa, epocha; rola |
| `clenstvo` | `priestor, n` | záznamy reťaze členstva (0003 §4) |
| `prilohy` | `id` | originály čakajúce na nahratie, stiahnuté prílohy |
| `miestne` | text | nastavenia zariadenia |
| `kluce` | text | 0003 §8 |

- Zmena používateľa sa zapíše do `zmeny` (trvanlivosť `strict`) a nastaví `spinavy` skôr, než sa splní `Promise` zápisu.
- **Miestny snapshot** (po 100 zmenách dokumentu alebo pri jeho zatvorení, ak ich má aspoň 10): jadro exportuje dokument a v jednej transakcii zmaže **len tie riadky `zmeny`, ktoré exportovaný dokument naozaj obsahuje** (podľa zoznamu ich `n`). Riadky, ktoré sú ešte v `odlozene` alebo pri ktorých import ohlásil čakajúce zmeny, ostávajú.
- Zoznamy číta rozhranie z projekcie v pamäti, ktorá sa pri štarte postaví z poľa `hlavicka`.
- Pri štarte jadro volá `navigator.storage.persist()`; výsledok je vidieť v „O aplikácii“ (O10; vo WebView2 vracia `false`, pozri 0015; správanie vo WebView Androidu neoverené).
- Na Windows a Androide obal raz denne zapíše zálohu (export bez dokumentu `zdravie`) do miestneho priečinka aplikácie (`%LOCALAPPDATA%`, nie cestovný profil); drží posledných 7 (O12).

### 4.5 Riadiace správy

| Správa | Kto smie | Čo urobí server |
| --- | --- | --- |
| `clenstvo { n, zaznam }` | podľa pravidiel reťaze (0003 §4) | overí podpis a pravidlá; prijme len `n` = posledné + 1, inak `chyba clenstvo`. **Po zázname, ktorý odoberá člena alebo mu mení rolu, zavrie všetky spojenia tej identity** (P9); rola v prílohe spojenia sa tak neprežije. Záznam im pošle ešte pred zatvorením. Odobratému členovi, ktorý sa pripojí neskôr, pošle reťaz po záznam, ktorý ho odobral (nič novšie), a až potom `neznamy_clen`; je to jeho dôkaz, že odobratie si nevymyslel server. |
| `daj_clenstvo { od }` | člen | vráti záznamy reťaze |
| `epocha { okruh, nova, n, baliky[] }` | `hlavny` | prijme len `nova` = aktuálna + 1 a len ak `n` je hlava reťaze; uloží balíky kľúčov |
| `odovzdaj_okruh { okruh, pre, baliky[] }` | `hlavny` | uloží balíky **všetkých epoch** okruhu pre člena, ktorý okruh práve získal (B10) |
| `daj_kluce { okruh }` | člen s právom na okruh | vráti všetky balíky určené jeho identite |
| `zablokuj { vyrok }` | účet, ktorému zariadenie patrí (výrok podpísala identita spojenia) | uloží výrok pod dvojicou účet a zariadenie, zavrie spojenia zariadenia |
| `zmaz_prilohu { id }` | člen | zmaže po 30 dňoch |
| `zmaz_priestor { vyrok }` | vlastník; v rodine jediný zostávajúci člen | 0003 §7.5 |
| `budiky { zoznamy, upozornenia }` | účet v súkromnom priestore, len pre vlastné neodpojené zariadenia | uloží hotové šifrované upozornenia a v ich čase ich odovzdá službe prehliadača (0009 B2); všetkým zariadeniam účtu pošle `budiky_mam` |
| `caka { okruh, doky, pocet, vek, este, kod }` | člen s právom na okruh | len informácia pre ostatných, že zmeny ešte neprišli (0008); nezapisuje sa a nemá odpoveď |

- **Obálky starej epochy server odmieta hneď** (`chyba epocha`). Obálka vzniká až pri odoslaní, takže klientovi stačí získať kľúč a odoslať znova. Ktorou epochou klient šifruje, určuje jeho najvyšší overený balík, nie server (§4.2, P1).
- Kontrola epochy, pridelenie `por` a zápis obálky prebehnú na serveri v jednom `transactionSync`.
- Mazanie dokumentov nie je riadiaca správa, ale obálka druhu 3 a 4 (0001 §8, B11). Server si pri druhu 3 zapíše `nahrobky(okruh, dok, zmazat_po)`; pri druhu 4 záznam zruší, ak trvalé zmazanie ešte neprebehlo. Náhrobok pôsobí len na obálky **toho istého okruhu**.

## 5. Offline a opakovanie

- Aplikácia nikdy nečaká na server.
- Pokusy o spojenie: 1, 2, 5, 15, 30, 60 s, potom 2, 5 a **15 minút** (±20 %); okamžite pri udalosti `online` a pri návrate do popredia (najviac raz za 10 s). Pri `preplnene { skus_po }` klient čaká do `skus_po` plus náhodných 0–30 minút (O8).
- Návrat do popredia a udalosť `online` overia aj **otvorené** spojenie: klient pošle `daj` od svojho kurzora (najviac raz za 10 s, server nič nezapíše). Mŕtve spojenie sa tak pozná do 10 s, nie až po ďalšom `ping`.
- **Pozadie (0006):** po odchode do pozadia a odoslaní klient spojenie zavrie, telefón hneď, počítač po 5 minútach. Návrat alebo nová zmena otvorí nové bez čakania.
- **Strop spojení** (§9) počíta len spojenia, na ktorých server odpovedal. Kým sa človek na aplikáciu pozerá, niečo čaká a server neodpovedá, odstup pokusov je najviac 30 s.
- **Čerstvosť** (`synchronizacia.cerstvost`): „aktuálne“ platí, len kým trvá spojenie a rad je overene celý prečítaný. Čas posledného takého stavu sa ukladá v riadku priestoru, aby sa bez signálu dalo povedať, z kedy zoznam je.
- **Úkon, na ktorý človek čaká a ktorý potrebuje server** (pridanie člena, zmena roly, odchod, zmazanie, odpojenie zariadenia), si spojenie vyžiada sám: zobudí ho, zruší čakanie na ďalší pokus a počká na prihlásenie a záznamy členstva, najviac 8 s. `offline` hlási hneď, len keď zariadenie nemá sieť. Rola a členstvo sa overia aj po čakaní.
- **`synchronizovane` smie zariadenie hlásiť len po odpovedi na najnovšiu otázku** `daj`, ktorú poslalo na tomto spojení. Úloha predošlého spojenia, ktorá ešte čaká na úložisko, stav nového spojenia nemení. Spojenie, na ktorom 15 minút nik nežiadal overenie, sa overí samo jedným `daj`.
- **Jeden odmietnutý dokument nezastaví ostatné.** Dokument, ktorý server odmieta kódom `zmazany` bez dôkazu, sa na tom spojení neposiela, stav je `chyba` a ostatné idú ďalej; skúsi sa znova pri ďalšom overení radu.
- **`preplnene` na `daj`, `daj_kluce` alebo `daj_clenstvo`** znamená, že podiel čítania minul len tento priestor. Klient odloží len čítanie (do `skus_po` a náhodných 0 až 30 minút), spojenie nechá, ďalej posiela a použije aj nové `nove`; kurzor počká na doplnenie medzery. Stav je `pozastavene`. Ostatných priestorov sa to netýka.
- Vlastné obálky kurzor preskočí, len ak je ich obsah v zariadení naozaj uložený; inak si ich zariadenie prečíta späť.
- Počítadlo pokusov sa vynuluje až vtedy, keď spojenie naozaj niečo prinieslo (prečítaná dávka alebo pokoj). Pri trvalej chybe spracovania (napr. plné úložisko) sa preto odstupy predlžujú, hoci sa spojenie zakaždým podarí.
- Čakanie do `skus_po` pri `preplnene` sa pamätá aj po reštarte a platí pre všetky priestory. Strop spojení z §9 sa počíta pre každý priestor zvlášť.
- Zatvorenie spojenia serverom sa spracuje až po všetkých správach, ktoré prišli pred ním (napr. záznam o odobratí alebo potvrdenie vlastného odchodu).
- V pozadí sa nesynchronizuje. Pred odchodom do pozadia jadro pošle špinavé dokumenty hneď.
- Zariadenie offline ľubovoľne dlho: po pripojení pošle špinavé dokumenty a dočíta rady. Server nič nemaže, takže spojenie zmien sa podarí vždy; zmazané dokumenty rieši náhrobok.

## 6. Snapshoty (B6)

Vo vlne 1 server snapshoty nemá. Hodnota 2 v poli `druh`, správy `snimka`, `daj_snimky` a tabuľka `snimky` sú vyhradené pre zhutňovanie do leta 2027 (N3); pribudnú len na serveri a v klientovi, formát obálok a dokumentov sa nezmení.

## 7. Dve verzie aplikácie naraz (Z11)

- Server podporuje aktuálny a predošlý `protokol`.
- Neznámy typ správy sa ignoruje (`chyba nespravne` bez zatvorenia).
- Obálka s neznámou `verzia` alebo `druh` ide do `odlozene` (`verzia`), kurzor sa posunie, rozhranie ukáže „Aktualizujte aplikáciu“.
- `aplikacia_min` je núdzová brzda; klient pod ňou funguje offline, nič nemaže a ponúkne „Skontrolovať novú verziu“.
- Webová aplikácia sa v dvoch oknách s rôznou verziou nebije: úložisko otvára len okno so zámkom `poznamkovnik-jadro`, takže schému zmení, až keď staré okno skončí. Návrat na predošlú verziu a zmenu schémy opisuje 0001 §7.

## 8. Server na Cloudflare (Z60)

### 8.1 Časti

| Časť | Čo robí |
| --- | --- |
| Worker `poznamkovnik-sync` (adresa synchronizácie, 0004) | `/s/<priestor>` → `Priestor`; `/k/<id>` → `Schranka`; `/p/<priestor>/<id>` → prílohy; `/o/<úkon>` → odkazy autorovi (0005); `/verzia` → commit, z ktorého sa server zostavil (nič iné; overuje ním nasadenie, 0004). Väzby: `PRIESTOR`, `SCHRANKA`; voliteľne R2 pod menom **`SUBORY`** (nie `PRILOHY` – to je premenná prepínača). Chybnú požiadavku odmietne skôr, než sa dotkne objektu. |
| Durable Object `Priestor` | jeden na priestor: rady obálok, reťaz členstva, kľúče, náhrobky; spojenia cez Hibernation API |
| Durable Object `Schranka` | jeden na párovanie alebo záchrannú zálohu (`/k/z:<id>`, HTTP `GET` a `PUT`); objekt s menom `brana` drží počítadlá, objekt `odkazy` odkazy autorovi (0005) |
| R2 `poznamkovnik-prilohy` (`eu`) | zašifrované prílohy; **voliteľné** (§8.4); bucket sa zakladá ručne vopred |
| Worker `poznamkovnik-app` (adresa webovej aplikácie) | len statické súbory aplikácie; na tomto pôvode nie je nič iné |
| Worker `poznamkovnik` (stránka s odkazmi) | stránka s odkazmi a zásady súkromia; len statické súbory |
| Worker `poznamkovnik-sync-skuska` | skúšobný server bez údajov ľudí, vlastný priestor mien tých istých tried |

Tabuľky objektu `Priestor` (všetky s kľúčom, ktorý nie je celé číslo, sú `WITHOUT ROWID`, aby vklad bol jeden zapísaný riadok – O7):

- `zmeny_0(por INTEGER PRIMARY KEY, dok, druh, stopa, data)` a `zmeny_1(…)` – bez `AUTOINCREMENT`, bez ďalších indexov
- `clenstvo(n INTEGER PRIMARY KEY, data)`
- `kluce(okruh, epocha, pre, data, PRIMARY KEY(okruh, epocha, pre))`
- `nahrobky(okruh, dok, zmazat_po, hotovo, prilohy, PRIMARY KEY(okruh, dok))`
- `zablokovane(clen, zariadenie, vyrok, PRIMARY KEY(clen, zariadenie))` – člen rodiny tak nemôže zablokovať cudzie zariadenie
- `zariadenia(clen, zariadenie, naposledy, PRIMARY KEY(clen, zariadenie))` – najviac jeden zápis na zariadenie a týždeň (denný bol v tichom dni tretinou všetkých zápisov). Kto je pripojený, má vo `vitaj` čas presný; inak `naposledy` mešká najviac o týždeň a aplikácia preto píše „aktívne v poslednom týždni“ alebo „v týždni od 3. 12.“, nie hodinu
- `meta(k PRIMARY KEY, v)`

Veľkosť radov sa číta z `ctx.storage.sql.databaseSize`, nezapisuje sa pri každej obálke. Roly server počíta z reťaze pri prebudení a drží v pamäti.

### 8.2 Hibernácia a alarmy

- `ctx.acceptWebSocket()`; k spojeniu príloha (do 16 kB): Id zariadenia, identita, rola, verejný kľúč zariadenia.
- Jeden alarm na objekt `Priestor`: najbližšie trvalé zmazanie alebo upozornenie (§8.3), čo je skôr. Obsluha nikdy neskončí chybou a ďalší alarm nastaví skôr, než niečo pošle. Párovacia schránka do úložiska nezapisuje nič (stav drží príloha spojení), preto nestojí zapísané riadky a nemá čo mazať; po 5 minútach nič neprijme ani neprepošle.
- Budík zvoní o polnoci UTC po uplynutí lehoty, teda najviac o deň neskôr. Všetko, čo sa zmazalo v jeden deň, sa zmaže naraz: `UPDATE zmeny_x SET data = <hlavička obálky> WHERE dok IN (…) AND druh = 1` prečíta celý rad, nech je vecí koľkokoľvek (§9). Riadky ostanú (kvôli `por`, `stopa` a hlavičke), náhrobky ostanú celé. Prílohy z `nahrobky.prilohy` sa zmažú z R2.

### 8.3 Upozornenia do zavretej aplikácie (Z35)

Podrobne 0009 B. Správy `budiky` (klient, 14) a `budiky_mam` (server, 77). Celý stav účtu je jeden riadok v `meta` (kľúč `budiky`) jeho súkromného priestoru, zapisuje sa len pri zmene zoznamu a pri doručení (O7). Server pozná čas a adresu, balík neotvorí. Nastavenie servera `UPOZORNENIA` je predvolene `vypnute`; vypnutý server správu `budiky` odmietne a `budiky_mam` nepošle.

### 8.4 Prílohy a prepínač

- Nastavenie servera `PRILOHY` (premenná Workera): `zapnute` alebo `vypnute`. Klient ho dostane vo `vitaj`. Pri prvom vydaní je `vypnute` (0004).
- **Vypnuté** (server nemá R2): `PUT` vracia `bez_prava`, klient originál nechá v zariadení (`nahrate = nie`) a nič neskúša. Aplikácia funguje celá; väčšia fotka je len tam, kde vznikla, inde je čitateľná zmenšená (0017). Tá ide bežným radom ako dokument druhu `fotka`, nie cez `/p/`. Väzba na R2 vo `wrangler.jsonc` vtedy nie je.
- **Zapnuté:** `PUT /p/<priestor>/<id>` s hlavičkou podpisu zariadenia nad `"pn1-priloha" | priestor | id | dĺžka | čas`. Worker overí členstvo a kvótu dotazom na `Priestor`, veľkosť ≤ 1 MB a že `id` sedí so SHA-256 tela (`crypto.subtle`). `GET` rovnako. Po zapnutí klienti čakajúce prílohy nahrajú sami.
- R2 vyžaduje uložený spôsob platby aj v bezplatnom pásme (zistenie kontroly); nad 10 GB sa účtuje samo, preto celkový strop v §9.

## 9. Kvóty a ochrana pred zneužitím

Strop: **300 účtov** (ľudí). Jednotka všetkých kvót je účet.

| Limit | Hodnota | Najhorší prípad | Kde sa vynucuje |
| --- | --- | --- | --- |
| zmeny, súkromný priestor | 5 MB | 300 × 5 MB = 1,5 GB | `Priestor` |
| zmeny, rodina | 10 MB × počet účtov v rodine | 300 × 10 MB = 3 GB | `Priestor` |
| **zmeny spolu** | **4,5 GB** z 5 GB (premenná `VELKOST_MAX_MB`) | po dosiahnutí: žiadne nové účty; existujúce píšu, kým majú vlastnú kvótu | `brana` |
| prílohy, súkromný priestor | 10 MB | | `Priestor` |
| prílohy, rodina | 20 MB × počet účtov v rodine | | `Priestor` |
| **prílohy spolu** | **9 GB** z 10 GB (30 MB na účet) | po dosiahnutí: žiadne nové prílohy nikomu | `brana` |
| jedna príloha | 1 MB | | Worker |
| jedna obálka | 4 MB | | `Priestor` |
| obálky za minútu na zariadenie | 120 | | `Priestor`, v pamäti |
| správy hlavného účtu (členstvo, epocha, odovzdanie kľúčov) za minútu na zariadenie | 120 | potom `pomalsie` | `Priestor`, v pamäti |
| **zapísané riadky jedného priestoru za deň** | súkromný 5 000, rodina 10 000; **nový priestor prvých 7 dní 1 000** (premenná `CERSTVE_DNI`) | jeden účet s jednou rodinou minie najviac pätinu denného rozpočtu; potom `preplnene` do polnoci UTC | `Priestor`, v `meta` |
| **prečítané riadky jedného priestoru za deň** | súkromný 300 000, rodina 1 000 000; nový priestor 30 000 | niekoľko úplných stiahnutí plného radu; potom sa sťahovanie odloží (`preplnene`) do polnoci UTC, krátky koniec radu a kľúče majú rezervu 20 000 | `Priestor`, v prílohe spojenia a v `meta` |
| **prečítané riadky za deň** | 4 000 000 z 5 000 000 (premenná `CITANIE_MAX`) | po dosiahnutí server do polnoci UTC odkladá veľké sťahovanie všetkým; zápisy idú ďalej | `brana` + `Priestor` (nižšie) |
| náhrobky nad plnou kvótou | 500 kB na priestor, každý deň sa z minutého vráti 50 kB | tisíce zmazaných vecí naraz, potom stovky denne, inak `plny`. Zrušenie náhrobku (obnovenie z koša) prejde vždy, ak je čo zrušiť. | `Priestor` |
| balíky kľúčov | členovia × epochy | platný balík sa druhý raz nezapisuje | `Priestor` |
| neprihlásené spojenia jedného priestoru | 32 | nové vytlačí najstaršie čakajúce; prihlásených (najviac 100) sa to netýka | `Priestor` |
| nové spojenia jedného zariadenia | 30 za hodinu a 200 za deň; potom klient do ďalšej hodiny alebo dňa pracuje offline | 300 účtov × 2 zariadenia × 200 = 120 000 by limit prekročilo, bežne je ich 40 na účet (§10); strop chráni pred jedným pokazeným zariadením, nie pred všetkými naraz | klient (počítadlo v `miestne`); `Priestor` pri prekročení vráti `pomalsie { skus_po }` |
| členovia rodiny | 12 | | `Priestor` |
| živé účty | 300; rovnaký strop platí zvlášť pre rodiny (premenná `UCTY_MAX`). Ráta sa priestor, ktorý za posledných 90 dní ohlásil zápisy, a čerstvo založený dva dni. | Účet vzniká pri prvom spustení na každom zariadení, aj keď sa hneď potom spáruje s iným; 300 účtov je preto asi 100 až 150 ľudí. | `brana` |
| nové priestory z jednej adresy | 20 za deň (IPv6 podľa predpony /64; premenná `PRIESTORY_ADRESA_MAX`) | Pôvodných 5 by zastavilo rodinu, ktorá si aplikáciu nastaví v jeden večer: štyria ľudia s telefónom a počítačom založia 8 účtov a rodinu. Adresa sa neukladá, len jej odtlačok so soľou, ktorá sa denne mení. | `brana` |
| odkazy autorovi (0005) | 20 za deň z jednej adresy, 500 uložených, 5 MB, 2 000 zapísaných riadkov za deň | vlastný objekt a vlastný podiel; zmestí sa do rezervy nad `RIADKY_MAX` | objekt `odkazy` |
| požiadavky z jednej adresy | približne 300 za minútu | nepresné, počíta sa v každom mieste zvlášť; chráni zapísané riadky, nie počet požiadaviek | väzba Rate Limiting vo Workeri, ak je v bezplatnom pláne; inak počítadlo v pamäti Workera |
| **zapísané riadky za deň** | 80 000 zo 100 000; nové priestory spolu štvrtina | od polovice sa podiel každého priestoru zmenší (nižšie), po dosiahnutí server do polnoci UTC odmieta zmeny kódom `preplnene`; náhrobky a správa rodiny majú malú rezervu | `brana` + `Priestor` (nižšie) |

- `Priestor` hlási objektu `brana` zmenu veľkosti po každom celom 1 MB. Spoločné zariadenie sa ako účet nepočíta.
- **Denný počet zapísaných riadkov (O2):** počítadlo len v pamäti nestačí, lebo objekt sa po 10 sekundách ticha uspí a pri bežnom písaní by k hláseniu nikdy nedošlo (overené v miestnom workerd). `Priestor` preto počet neohlásených riadkov odvodí z `por` (najvyššie poradia oboch radov) a z počítadla ostatných riadkov `ine` v `meta`, ktoré zapíše pri každom náhrobku a zmene v rodine; v pamäti ostávajú len riadky z prihlásenia a hlásení. Keď počet dosiahne 200, a pri zatvorení posledného spojenia už od 50, zavolá `brana.pripocitaj(n)`. `brana` drží jeden riadok `(deň UTC, súčet)` a v odpovedi vráti, koľko smie priestor za dnešok ešte mať, `{ zapis, citanie, do }`; od 80 000 je to 0. `Priestor` si obmedzenie zapíše do `meta` (jeden riadok, len keď sa sprísnilo) a do času `do` na zmeny nad ním odpovedá `preplnene { skus_po: do }`. Od zastavenia prijme ešte najviac 200 riadkov náhrobkov a ďalších 200 riadkov správy rodiny (členstvo, kľúče), potom odmieta aj tie. Druhá rezerva je oddelená, aby odobratie člena nezablokoval ten, kto prvú minul. Nový priestor má obe rezervy polovičné. Zablokovanie strateného zariadenia a zmazanie účtu prejdú vždy. Jedno hlásenie stojí dva zapísané riadky, teda réžia najviac 4 %.
- **Rozpočet neminie zopár účtov všetkým** (našlo overenie opráv 23. 12. 2026: osem prázdnych rodín z jednej adresy ho minulo do hodiny):
  - *Nové priestory* majú prvý týždeň menší podiel a spolu smú minúť len štvrtinu denného rozpočtu zápisov aj čítania; keď je z nej polovica preč, každý z nich dostane najviac 300 zápisov. Zvyšok patrí tým, ktoré existujú dlhšie. Bežnému novému človeku to stačí: založenie účtu a rodiny je asi sto riadkov, poznámka jeden až dva. Kto si v prvý deň prenesie viac než tisíc poznámok, zvyšok mu odíde po polnoci.
  - *Všetky priestory*: od polovice minutého rozpočtu má každý najviac 1 500 zápisov za deň, od troch štvrtín 500; pri čítaní 150 000 a 50 000. Zastaví sa teda ten, kto píše najviac, a nie ten, kto prišiel neskôr. Kto je v tej chvíli už nad hranicou, má ešte rezervu na mazanie a správu rodiny.
  - Na minutie celého rozpočtu tak treba rádovo šesťdesiat starších účtov namiesto ôsmich nových. **Čo ostáva:** kto si trpezlivo zakladá desiatky účtov týždeň dopredu, vie službu na deň spomaliť stále; miestne dáta tým ohrozené nie sú. Počet priestorov z jednej adresy sme neznížili: učitelia v jednej zborovni majú spoločnú adresu.
  - Po strate servera (§11) sú nové všetky priestory naraz; vtedy sa `CERSTVE_DNI` nastaví na `0`.
- Počet je **zámerne približný**: hlásenie mešká najviac o 199 obálok na priestor a ostatné riadky sa pri uspaní stratia, preto je hranica 80 000 a nie 100 000. Hranica je premenná `RIADKY_MAX`; platí rovnako v bezplatnom aj platenom pláne. Poslednou poistkou je denný limit bezplatného plánu, po ktorom požiadavky zlyhajú a nič sa neúčtuje (0004). **Počet požiadaviek tento rozpočet nechráni**: požiadavka sa počíta, aj keď ju Worker odmietne, a na adrese `workers.dev` ju pred Workerom nezastaví nič.
- **Koľko riadkov prečíta ktorá správa** (merané 23. 12. 2026 v miestnom workerd cez `rowsRead`; rodina so 6 členmi, rad 20 000 obálok v každom okruhu, 300 náhrobkov). Rozdiel v pravom stĺpci je oprava prechodov celej tabuľky:

  | Správa | Pred opravou | Teraz |
  | --- | --- | --- |
  | `ping` | 0 | 0 |
  | prebudenie uspaného objektu | 16 | 16 |
  | `ahoj` | 313 | 13; prvé prihlásenie zariadenia za týždeň navyše raz všetky náhrobky |
  | `zaloz` súkromného priestoru | 16 | 16 |
  | `daj` na konci radu | 5 | 5 |
  | `daj`, plná dávka | 2 003 | 2 003 |
  | `posli`, 1 zmena / 100 zmien | 9 / 108 | 9 / 108 |
  | `posli`, 50 náhrobkov | 16 385 | 60 (po uspatí objektu o jeden riadok viac) |
  | `posli`, 20 okamžitých zmazaní | 400 238 | 20 069 |
  | `daj_kluce` / `epocha` | 2 / 4 | 2 / 4 |
  | budík trvalého zmazania | 2 015 773 na 100 vecí | 21 601 na 350 vecí |

  Najväčší spotrebiteľ teda nebolo sťahovanie, ale trvalé zmazanie: každá vec prečítala celý rad. Index na `dok` by stál zapísaný riadok pri každej obálke, preto sa rad prečíta raz pre všetky veci naraz a budík zvoní raz za deň (§8.2).
- **Denný podiel čítania:** plný rad má najviac asi 21 000 riadkov na 5 MB (najmenšia nameraná obálka je 239 B), v rodine šiestich ľudí teda 250 000. Skúška V18 s takouto rodinou, 16 zariadeniami a dvoma úplnými stiahnutiami v jeden deň minula 536 000 z 1 000 000 riadkov. Kto má v rade všetko, dostane odpoveď vždy; komu chýba najviac 500 riadkov, ten čerpá aj z rezervy. Slučka jedného zariadenia tak nezastaví ostatných v rodine, len ďalšie veľké sťahovanie. Nad podielom sa odloží aj okamžité zmazanie (`hned`), lebo číta celý rad.
- **Počítadlo čítania takmer nezapisuje.** Po každej správe prejde do prílohy spojenia, ktorá uspatie prežije a nestojí zápis; do `meta` sa zapíše po 2 000 riadkoch, pri zatvorení spojenia už od 200. Bráne sa hlási po 10 000 uložených (spolu s hlásením zápisov už od 1 000). Úplné stiahnutie 250 000 riadkov tak stojí asi 150 zapísaných v priestore (merané) a do 50 v bráne (výpočet). Stratiť sa môže najviac to, čo prečíta krátke spojenie pod 200 riadkov a pokusy neprihlásených. Aj toto počítadlo je zámerne približné: o zastavení celej služby sa priestor dozvie až pri svojom ďalšom hlásení.
- **Odhad bežného dňa** (výpočet z tabuľky, nie meranie v prevádzke): 40 otvorení po 35 riadkov a 60 odoslaní po 25 je asi 3 000 riadkov na účet, pri 300 účtoch okolo milióna, teda pätina limitu. Rodina s plným radom, ktorej všetky zariadenia prečítajú rad odznova v ten istý deň (server vrátený v čase, §11), podiel prekročí a dočíta ho v ďalších dňoch.
- **Fotky (0017)** smú z kvóty radu zabrať najviac polovicu a posledných 20 % neberú vôbec; stráži to jadro, server o druhu dokumentu nevie. Fotka je jeden zapísaný riadok.
- Prílohy v koši sa do kvóty počítajú. **Pri plnej kvóte server ďalej prijíma náhrobky** do rezervy 500 kB, z ktorej sa každý deň vráti 50 kB (bez toho by sa plný priestor po jej minutí nedal upratovať už nikdy); veľkosť radu tak kvótu prekročí najviac o rezervu a 50 kB denne. Reťaz členstva a kľúče plná kvóta nezastaví: po odobratí člena kvóta klesne a práve vtedy treba nový kľúč. Miesto príloh sa po trvalom zmazaní uvoľní. **Miesto v rade zmien sa zmazaním malých dokumentov neuvoľní** (kontrola namerala: po vyprázdnení obálok do 4 kB sa veľkosť databázy nezmenila); pri plnej kvóte zmien preto aplikácia neradí mazať poznámky, ale ukáže „Napíšte autorovi“. Skutočné riešenie je zhutňovanie (§6).
- **Strop účtov (`UCTY_MAX`):** `brana` drží zoznam priestorov s dňom posledného hlásenia. Počet živých si udržiava ako číslo; celý zoznam prejde raz za deň, pričom vyradí prázdne a opraví prípadnú odchýlku. Priestor, do ktorého nikto nič nezapísal, prestane miesto zaberať po dvoch dňoch, opustený po 90 dňoch; jeho údaje sa **nemažú** a po návrate funguje ďalej (aj cez záchranný kód). Strop je preto mäkký: ak sa vráti veľa ľudí naraz, živých účtov môže byť viac než 300. Čo robiť, keď je plno, je v `docs/prevadzka/plny-server.md`.
- Limit obálok za minútu vracia `pomalsie { skus_po }`; klient počká a pokračuje (zlúčenie účtu s 300 poznámkami potrvá niekoľko minút).
- Jeden objekt má v bezplatnom pláne strop 1 GB; kvóty sú hlboko pod ním.
- Úplná ochrana pred zahltením na bezplatnom pláne nie je: kto pošle 100 000 požiadaviek, vypne synchronizáciu do polnoci UTC. Aplikácia vtedy beží offline (O9).
- Denné limity platia na **účet Cloudflare**, nie na Worker. Skúšobný server a iný projekt vlastníka čerpajú z toho istého, preto sú záťažové skúšky len miestne a hranice v tejto tabuľke sa dajú znížiť bez vydania.

## 10. Čo unesie bezplatný plán

> Poznámkovník beží na bezplatnom účte, ktorý používa aj iný projekt vlastníka (0004). Návrh sa musí zmestiť do jeho limitov s rezervou a server si denný rozpočet zapísaných riadkov stráži sám (§9), aby predišiel zastaveniu služby.

Limity (dokumentácia Cloudflare, potvrdené kontrolou): 100 000 požiadaviek denne (správy WebSocket 20 : 1), **100 000 zapísaných riadkov denne (počítajú sa aj mazania a indexy)**, 5 miliónov prečítaných, 5 GB spolu, 1 GB na objekt.

Odhad **jedného aktívneho účtu za deň** (2 zariadenia, 10 otvorení každé, 2 priestory):

| Položka | Výpočet | Spolu |
| --- | --- | --- |
| otvorenia spojení | 2 × 10 × 2 | 40 požiadaviek |
| správy | (60 odoslaní + 40 × 3 riadiace) ÷ 20 | 9 požiadaviek |
| **požiadavky** | | **asi 50** |
| zapísané riadky | 60 obálok (jedna na zmenený dokument) + 5 ostatných | **asi 65** |

300 účtov × 65 = asi 20 000 riadkov a 15 000 požiadaviek denne, teda **pätina limitu**; kontrola považuje 65 za nízky odhad (pri veľkom nákupe a písaní 100 až 200, čo je pri 300 účtoch do 60 000). Rezerva je na také dni a na skúšobný server. Kritické sú zapísané riadky; preto jeden riadok na obálku, žiadne indexy, žiadna evidencia duplicít, zberný čas 15 s pri poznámke.

**Rast úložiska.** Kontrola namerala 239–406 B na malú obálku; pri 60 obálkach denne je to 5–9 MB na účet ročne, pri 300 účtoch 1,5–2,7 GB ročne. Kvóty v §9 to držia pod 4,5 GB, ale **zhutňovanie treba mať do leta 2027** (N3). Dovtedy klient pri 80 % kvóty priestoru ukáže upozornenie.

**Pri prekročení denného limitu** operácie zlyhávajú do polnoci UTC; Worker vráti `preplnene { skus_po }`, klient je v stave `pozastavene`, nič sa nestratí. Nefunguje vtedy párovanie ani vstup do rodiny. Trvalé riešenie je platený plán (5 USD mesačne, potvrdené kontrolou) bez zmeny kódu.

## 11. Strata alebo návrat dát servera (Z14, O3, O4)

- Objekt `Priestor` má náhodnú `generacia`; klient si ju pamätá spolu s kurzorom a stopou každého okruhu.
- Klient urobí **obnovu zdola**, keď: generácia je iná; alebo `daj` vráti `chyba generacia` (kurzor nad `por_max` alebo nesediaca stopa – to odhalí aj server vrátený v čase, do ktorého medzitým zapísali iní).
- **Po strate servera je epocha okruhu neurčená, kým ju nenastaví hlavný účet** (P1): ostatní členovia do rodinných okruhov neposielajú, kým zariadenie hlavného účtu nenahrá reťaz a balíky všetkých epoch.
- Obnova zdola: (1) ak je priestor prázdny, založí ho a nahrá celú reťaz členstva, ktorú má uloženú, a (hlavný účet) balíky kľúčov všetkých epoch; (2) pre každý svoj dokument pošle obálku s úplným exportom `update` od prázdnej verzie; (3) nahrá náhrobky, ktoré pozná; (4) kurzory nastaví na 0 a dočíta rady.
- **Pred obnovou zdola sa klient opýta, či priestor nebol zmazaný:** server po `zmaz_priestor` drží trvalý podpísaný výrok a vracia `zmazany_priestor` (0003 §7.5). Ak je výrok platný, klient nič nenahráva (O3).
- Zariadenie s rolou `dieta` a `zariadenie` priestor znova nezakladá; nahrá len svoje dokumenty, keď priestor existuje.
- Obnova k bodu v čase od Cloudflare (30 dní) je pomoc, nie záloha. Zálohou sú zariadenia a denný súbor.

## 12. Čo vidí server

Zhrnutie v 0003 §9. Oproti prvej verzii návrhu vidí navyše Id dokumentu pri každom riadku (potrebuje ho na mazanie) a celú reťaz členstva (karty, roly, poradie zmien).

## 13. Nasadenie a veci, ktoré sa nesmú zmeniť (O10)

- `wrangler.jsonc`: `durable_objects` (`Priestor`, `Schranka`), `migrations` s `new_sqlite_classes`, voliteľne `r2_buckets` (väzba `SUBORY`) s `jurisdiction: "eu"`, `workers_dev: false`, `preview_urls: false`, `send_metrics: false`. V kóde `env.PRIESTOR.jurisdiction("eu").idFromName(priestor)`. Či je jurisdikcia dostupná v bezplatnom pláne, **overiť pri prvom nasadení** (`server/skuska/`); miestny workerd ju nepozná, takže testy ju len napodobňujú.
- Worker povolí len pôvody z `docs/nemenne-hodnoty.md`: adresu webovej aplikácie (z `adresy.json`) a pôvod WebView Tauri.
- **Nemenné hodnoty** (adresy, `identifier`, `useHttpsScheme`, `androidTauriProtocolHostname`, mená databáz) sú v pripnutom súbore `docs/nemenne-hodnoty.md`. Zmena ktorejkoľvek po prvej inštalácii vymaže miestne dáta (IndexedDB je viazaná na pôvod). Test V10 porovná nastavenie projektu s týmto súborom.
- Android: `android:allowBackup="false"` a `dataExtractionRules`, ktoré vylúčia všetko zo zálohy do cloudu aj z prenosu medzi telefónmi (0003 §8).
- **Nasadenie určuje 0004:** len z vetvy `main`, jednou úlohou, po schválení vlastníkom v prostredí `release`; poradie skúšobný server → server → web → stránka s odkazmi. Tajomstvá Workera: žiadne (kľúč VAPID až s upozorneniami).

## 14. Čo treba overiť skúškou

1. Loro (WASM, `BigInt`, `ensureMergeable*`) vo WebView najstaršieho testovacieho Androidu a v Safari na iPhone ako aplikácia na ploche.
2. CSP `script-src 'self' 'wasm-unsafe-eval'` a načítanie `.wasm` cez protokol Tauri.
3. IndexedDB s trvanlivosťou `strict` a `navigator.locks` vo WebView2, WebView Androidu a Safari.
4. WebSocket z WebView Tauri na Worker.
5. `setWebSocketAutoResponse` a po koľkých sekundách ticha Cloudflare spojenie zatvára.
6. Skutočná spotreba riadkov a požiadaviek v paneli Cloudflare 26.–28. 12. oproti §10.
