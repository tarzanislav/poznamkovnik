# Povinné testy jadra (Z36)

Stav: **prijaté 22. 12. 2026 po nezávislej kontrole** (dve kolá; P1–P9 sú pravidlá z druhého kola) · Súvisí: rozhodnutia 0001, 0002, 0003

Tieto testy chránia dáta. Všetko ostatné (rýchlosti, pokrytie, snímky obrazoviek) sú ciele, nie brány.

## Stav testov a pravidlo zlučovania (B4 kontroly pred štartom)

Každý test má stav: `caka` (ešte nie je napísaný alebo jeho časť jadra neexistuje) alebo `hotovy` (je v kóde a prechádza). Stav sa mení v tomto súbore v tej istej žiadosti, ktorá test pridá.

- **Názov testu** sa začína číslom z tohto súboru (`S19 …`). Test, ktorý overuje len serverovú časť riadku, má za číslom `(server)` a na stav `hotovy` sám nestačí. Test, ktorý overuje len tú časť riadku, ktorá v prvej verzii existuje (bez receptov, rozpočtu, zdravia, pripomienok a príloh na serveri), má za číslom `(časť)`; riadok ostáva `caka`, kým nepribudne zvyšok.
- **Zlúčenie do `main`:** všetky testy v stave `hotovy` musia prejsť a **žiadny sa nesmie vrátiť z `hotovy` na `caka`**. Kontrola v CI porovná tento súbor s cieľovou vetvou a spustí testy podľa čísla v ich názve (`K1`, `S21`…); `hotovy` test, ktorý v kóde chýba, je chyba.
- **Brána:** všetky testy danej brány sú `hotovy`.
- **Vydanie:** všetky testy sú `hotovy` okrem výslovne odložených: V4, S28, S32 a druhá časť V5 (zapnutie), kým sú prílohy na serveri vypnuté.

### Poradie podľa brán

| Brána | Testy |
| --- | --- |
| **B** (synchronizácia medzi dvoma skutočnými zariadeniami) | K1–K5, K7; S1–S6, S10, S11, S24; U1–U4, U8; P1–P5, P10; V1, V2 |
| **C** (aktualizácia a začiatok skúšky v rodine) | A1–A9; K6, K8–K10; S7, S12–S16, S21, S22, S25–S27, S29, S30, S35, S38; U5, U7, U9, U11; P6–P9, P11–P13, P17, P18; R1–R6, R8, R9, R20, R21, R23–R25; V3, V6, V7, V9–V12, V14–V22 |
| **D** (pred odovzdaním rodine) | O1–O7; S8, S9, S17–S20, S23, S31, S33, S34; U6, U10; P14–P16; R7, R10–R19, R22; V5 (vypnuté prílohy), V8, V13 |
| neskôr | V4, S28, S32, V5 (zapnutie) – so zapnutím príloh |

## Ako testy bežia

Vitest; klient s `fake-indexeddb` a náhradou `navigator.locks`, server je skutočný Worker v miestnom workerd cez Miniflare (`spustiSkusobnyServer()` z `@poznamkovnik/server/skusobny`; balík `@cloudflare/vitest-pool-workers` nepodporuje vitest 5). Miestny workerd nepozná jurisdikcie, preto ju overuje až skúšobný program v Cloudflare. „Zariadenie“ je jedna inštancia jadra s vlastnou databázou a úschovou v pamäti. Testovacia sieť vie správy **zdržať, zahodiť, zdvojiť, preusporiadať, pozmeniť a prerušiť spojenie**; „útočník na serveri“ je testovací server, ktorý navyše posiela ľubovoľné správy. Náhoda má pevné semienko, ktoré sa pri zlyhaní vypíše.

**S2** beží v troch režimoch: *pôvodné časovanie* (rýchlosť úložiska závisí od stroja), *riadené plánovanie* (celý priebeh vrátane rýchlosti úložiska určuje semienko, zlyhanie sa dá presne zopakovať; `test/pomocky/plan.ts`) a *zlyhávajúce úložisko* (to isté, ale 2 % zápisov zlyhá pri potvrdení). Bežné spustenie berie prvé dve semienka. Celok sa spúšťa po každej zmene synchronizácie alebo dokumentov a pred každým vydaním: `SEMIENOK=50 pnpm exec vitest run packages/jadro/test/zbiehanie.test.ts` (jedno semienko: `SEMIENKO=17 SEMIENOK=1`, jeden režim: `PLAN=povodny`, `riadeny` alebo `zlyhania`).

`stav(Z)` = kanonický JSON všetkých dokumentov zariadenia a jeho SHA-256.

Stĺpec **Nález** hovorí, ktorý blokujúci nález kontroly test zachytáva.

## K – Šifrovanie

| # | Vstup | Očakávaný výsledok | Nález | Stav |
| --- | --- | --- | --- | --- |
| K1 | Známe vektory: XChaCha20-Poly1305 (draft-irtf-cfrg-xchacha, A.3.1), Ed25519 (RFC 8032, 7.1 TEST 1–3), X25519 (RFC 7748, 6.1), HKDF-SHA-256 (RFC 5869, A.1), HMAC-SHA-256 (RFC 4231, prípad 1). Ed25519 a SHA-256 aj cez WebCrypto na serveri. | Zhoda bajt po bajte; podpis z klienta overí server. | | hotovy |
| K2 | Obálka: 1 000 náhodných textov dĺžky 0 až 4 MB, všetky druhy (1, 3, 4). | `otvor(zabal(x)) = x`. | | hotovy |
| K3 | V platnej obálke zmeň postupne každé pole hlavičky, príznaky, jeden bit šifrotextu a nonce; otvor v inom priestore. | Každý pokus skončí chybou overenia. | | hotovy |
| K4 | Z jedného `koren` odvoď identitu, `ucet_kx`, kľúč a semienko súkromného priestoru, Id priestoru, Id člena a Id dokumentov `ucet`, `pripomienky`, `jedalnicek` 2027, `zdravie` vydanie 0 a 1 – na „dvoch zariadeniach“. Z pevného QR kódu a prvých správ odvoď číslice a kľúče párovania. | Rovnaké hodnoty; pevný vektor (koreň samé nuly) je v teste. | B5 | hotovy |
| K5 | `zapecat`: správny kľúč; iný kľúč; zmenené `aad`; zmenené `E`. | Prvé vráti text, ostatné chybu. | | hotovy |
| K6 | Záchranný kód: 10 000 kódov; v každom jeden zmenený znak; dva vymenené susedné. **Ten istý kód malými písmenami, bez pomlčiek, s medzerami, s `O` namiesto `0` a `l` namiesto `1`.** | Pôvodné prejdú; aspoň 99,5 % pozmenených neprejde. Všetky zápisy toho istého kódu dajú **rovnaké** `zachrana_id` a `zachrana_kluc`. | O15 | hotovy |
| K7 | Karta a osvedčenie: platné; jeden bajt zmenený; iná identita. | Platné prejde, ostatné nie. | | hotovy |
| K8 | **Kanárik:** poznámka, zošit, zoznam, položka, pripomienka, meno člena, názov rodiny, alergén a príloha s textom `KANARIK-<druh>`. Synchronizuj. Prehľadaj tabuľky oboch tried objektov, R2, zachytené rámce a logy. | `KANARIK` sa nenájde nikde, ani v base64 a hex. | | caka |
| K9 | 100 000 nonce a 10 000 Id. | Žiadna zhoda; kód nevolá `Math.random`. | | hotovy |
| K10 | **Zámena účelu podpisu:** každý podpis zo zoznamu v 0003 §2.1 podstrč na miesto každého iného; záznam reťaze a balík kľúča z rodiny A do rodiny B toho istého zakladateľa. | Všetko odmietnuté. | B2 | hotovy |
| K11 | **Vlastné kľúče pri štarte:** verejné kľúče spočíta prehliadač (WebCrypto). Prehliadač krivky pozná; nepozná; vráti cudzí kľúč; podpis neoverí. Záznam v úschove s vymeneným koreňom, kľúčom, kartou, osvedčením alebo podpisom. | Vo všetkých štyroch prehliadačoch ten istý účet ako z knižnice; každý poškodený záznam skončí chybou skôr, než sa jadro otvorí. | 0003 §2 | hotovy |

## S – Synchronizácia a zbiehanie

| # | Vstup | Očakávaný výsledok | Nález | Stav |
| --- | --- | --- | --- | --- |
| S1 | Dve zariadenia jedného účtu online. A vytvorí poznámku a zoznam s 3 položkami. | Do 20 s simulovaného času má B rovnaký `stav`. Počet riadkov na serveri = počet odoslaných obálok. | | hotovy |
| S2 | **Náhodné zbiehanie:** 2 a 4 zariadenia (dva účty v rodine), každé 500 náhodných operácií nad všetkými druhmi záznamov z 0001 §5 vrátane množín, vnorených máp, presunov v zoznamoch, mazania a obnovy, pridelenia. Náhodne offline; sieť zdržiava, zdvojuje, preusporiadava. 50 semienok. | Rovnaký `stav` všade, žiadna výnimka; nikto netvrdí, že niečo ešte chýba. Každý prvok, ktorý niekto pridal a nikto neodobral, existuje. Pre druhy záznamov prvej verzie (poznámky, zošity, štítky, nákupné zoznamy, pamäť zoznamov) splnené 23. 12. 2026: 616 behov bez zlyhania; zvyšok pribudne s modulmi. | B4 | caka |
| S3 | A zmení `nazov` položky, B jej množstvo; A odškrtne, B presunie. | Položka má oboje, je odškrtnutá a presunutá. | | hotovy |
| S4 | A zmaže položku, B ju súčasne odškrtne. | Položka neexistuje; `vrat()` na A ju vráti aj s odškrtnutím. | | hotovy |
| S5 | Súbežný presun tej istej položky na dve miesta; súbežný presun dvoch rôznych. | Rovnaké poradie, nič dvakrát, nič nechýba. | | hotovy |
| S6 | **Dlho offline:** B urobí 3 000 zmien v 40 dokumentoch, A 200 zmien offline. | Rovnaký `stav`, zmeny A sú na B. | | hotovy |
| S7 | **Dve verzie:** predošlá vydaná verzia jadra a aktuálna. Aktuálna pridá neznáme pole, kolekciu a hodnotu výčtu; stará zmení iné pole. | Neznáme ostalo nezmenené; stará verzia nespadla. Skúša sa nad vzorkou dát každej vydanej verzie (`packages/jadro/test/zlate`): zariadenia, server, export aj záchranný kód; premenované pole alebo obchod test zhodí. | | hotovy |
| S8 | Dokument s vyšším `meta.citatel_min`. | Čítanie funguje, zápis → `len_na_citanie`. | | hotovy |
| S9 | Obálka s neznámou `verzia` alebo `druh`. | Je v `odlozene` s dôvodom `verzia`, kurzor posunutý, `nezobrazitelneZmeny = true`. Po „aktualizácii“ (jadro, ktoré ju pozná) sa použije. | B7 | hotovy |
| S10 | **Opakovanie:** spojenie spadne pred `prijate` v 30 náhodných bodoch. | Správny `stav`; duplicitný riadok je povolený. | | hotovy |
| S11 | `nove` s `por` 5, 7, 8 (6 zahodené). | Kurzor ostane 5, klient vyžiada `daj`, potom kurzor 8. | | hotovy |
| S12 | **Veľká zmena:** A vloží do poznámky 600 kB textu, potom dopíše slovo. B je online; C sa pripojí neskôr; B aj C po tom reštartujú. | B aj C majú celý text (600 kB + slovo) aj po reštarte. Zápis zmeny nad 4 MB skončí `plne` a dokument sa nezmení. | B6 | hotovy |
| S13 | **Nové zariadenie bez snapshotov:** priestor s 5 000 obálkami v 60 dokumentoch; spáruj nové zariadenie. | Rovnaký `stav`; server neposlal žiadnu správu druhu snapshot; test vypíše čas načítania. | B6 | hotovy |
| S14 | **Strata servera:** zmaž úložisko objektov. A sa pripojí, potom B. | Priestory založené znova, reťaz členstva a kľúče nahrané, dokumenty nahrané. Tretie nové zariadenie má úplný `stav`. | | hotovy |
| S15 | **Server vrátený v čase:** (a) `por_max` klesne pod kurzor A; (b) `por_max` klesne zo 200 na 100, iní zapíšu 150 obálok (teraz 250), potom sa pripojí A s kurzorom 200. | V oboch prípadoch A dostane `chyba generacia` (v (b) vďaka stope), urobí obnovu zdola; všetky zariadenia majú rovnaký `stav` a zmeny 101–200 z A nechýbajú. | O4 | hotovy |
| S16 | **Denný limit:** server vracia `preplnene { skus_po }`. 50 zmien, reštart, limit pominie. | Stav `pozastavene`; klient sa neskúša pripojiť pred `skus_po`; potom všetkých 50 zmien dorazí. | | hotovy |
| S17 | **Náhrobok:** A zmaže poznámku. Hodiny servera +31 dní. (a) B online; (b) C bolo 40 dní offline a má k poznámke **akúkoľvek neodoslanú zmenu** (aj staršiu než zmazanie, aj s hodinami posunutými o rok dozadu); (c) D bolo 40 dní offline **bez úprav**; (d) poznámku zmazali dvaja naraz; (e) B ju offline obnovilo, ale pripojilo sa až po lehote; (f) **útočník na serveri** zaradí znova starý náhrobok už obnovenej poznámky a pridá jej vyprázdnený riadok, alebo ju natrvalo odmieta kódom `zmazany`; (g) útočník vyprázdni vec, ktorá je v koši minútu; (h) zariadenie, ktoré zmazanie ani obnovenie nevidelo, dostane len starý náhrobok; (i) poznámka bola v koši, vrátila sa a o 35 dní ju zmažú znova, útočník zopakuje prvý náhrobok; (j) poznámku v koši na 20. deň vrátia a hneď znova zmažú; (k) hodiny dvoch zariadení sa líšia o 5 dní, server je poctivý. | Server: obálky poznámky majú prázdny obsah, náhrobok ostal. B, C aj D poznámku nemajú. C má novú kópiu so svojimi úpravami a udalosť `obnovene_po_zmazani`. D ju má v miestnom koši podľa náhrobku, ktorý dostalo v rade; po ďalších 30 dňoch zmizne. (d) zmizne všade bez podozrenia. (e) obsah ostane v novej kópii. (f) nič sa nezmaže, `podozrivy_server` nastane raz, náhrobok sa zruší a obsah sa serveru vráti; odmietaná poznámka pokračuje na oboch zariadeniach pod tým istým novým Id a ostatné chodia ďalej. (g) ostane v koši, dá sa vrátiť, zmizne po 30 dňoch. (h) po 30 dňoch je v miestnom koši; ďalšia zmena ju vráti. (i) ostane v koši 30 dní od druhého zmazania. (j) aj server ráta od druhého zmazania. (k) po 30 dňoch zmizne všade bez podozrenia. | B11, kontrola kódu 1, spoločná kontrola K1, K2 | hotovy |
| S18 | Zmaž a do 29 dní obnov poznámku na inom zariadení. | Poznámka existuje všade; záznam v `nahrobky` je zrušený. | B11 | hotovy |
| S19 | **Odmietnutá obálka neblokuje:** klient pošle naraz 10 obálok, dokument jednej má trvalý náhrobok. | `prijate` nesie 9 × `por` a 1 × `zmazany`; 9 dokumentov je na serveri; ďalšie odoslania prechádzajú. | B11 | hotovy |
| S20 | **Dieťa a náhrobok:** dieťa (upravený klient) pošle náhrobok okruhu `vsetci` s Id dokumentu z okruhu `dospeli`; a náhrobok s príznakom `hned` v okruhu `vsetci`. | Dokument dospelých je nedotknutý (náhrobok pôsobí len vo vlastnom okruhu). `hned` v okruhu `vsetci` server odmietne. | B11, O5 | hotovy |
| S21 | **Súbežné vnorené údaje:** dve zariadenia offline: (a) každé zapíše iné jedlo do toho istého týždňa; (b) každé pridá dieťaťu iný **alergén**; (c) každé pridá fotku do tej istej poznámky; (d) každé upraví inú surovinu toho istého receptu a jedno pridá novú; (e) každé zapíše inú položku do `nakup.pamat` a `kuchyna.recepty`. | (a) obe jedlá; (b) **oba alergény**; (c) obe fotky; (d) každá surovina raz, s oboma úpravami a novou surovinou; (e) oba záznamy. Lint zlyhá, ak kód volá `setContainer` alebo `getOrCreateContainer`. | B4 | caka |
| S22 | **Jediný dokument na okruh:** telefón a počítač offline založia každý prvú pripomienku; manželia offline zapíšu 1. 1. 2027 každý prvý výdavok; jedlo na týždeň od 28. 12. 2026 a od 4. 1. 2027. | Po spojení sú obe pripomienky v jednom dokumente a obe zariadenia ich ukazujú; oba výdavky sú v prehľade januára; týždeň od 28. 12. je v dokumente roku 2026. | B5 | caka |
| S23 | Oprava dátumu výdavku z 31. 12. 2026 na 1. 1. 2027. | Výdavok je v prehľade januára 2027 a nie je v decembri; `id` sa nezmenilo. | O14 | caka |
| S24 | **Ukončenie do 2 s:** A pridá položku a hneď (bez `zatvor`, bez spojenia) sa zahodí. Nová inštancia sa pripojí. | Položka dorazí na B. | B8 | hotovy |
| S25 | **Neposielam cudzie:** B prijme 500 zmien od A, potom zmení jedno pole. | Obálka B má menej ako 1 kB. | B8 | hotovy |
| S26 | **Otvorená poznámka:** A píše 150 zmien bez prestávky (`oznamPisanie`), prejde miestny snapshot; B pošle 5 zmien; A sa **násilne ukončí** a spustí. | Pred ukončením `cakajuceZmeny = 5`. Po štarte má A všetkých 5 zmien B aj svojich 150; rovnaký `stav` ako B. | B7 | hotovy |
| S27 | **Okruh je pevný:** dieťa (upravený klient) pošle obálku okruhu `vsetci` s Id dokumentu, ktorý dospelí majú v okruhu `dospeli`. | Klienti dospelých obálku zahodia; dokument a jeho okruh sa nezmenili. | O1 | hotovy |
| S28 | Presun poznámky s fotkou zo súkromného priestoru do rodiny; server prílohy prijíma. | Fotka sa dá otvoriť na zariadení iného člena; pôvodný dokument dostal náhrobok až po nahratí. | O13 | caka |
| S29 | **Server vracia starú epochu:** po odobratí C platí epocha 1. Útočník na serveri ohlási A vo `vitaj` epochu 0 a prijíma obálky epochy 0. A zapíše poznámku. Druhý prípad: po strate servera sa prvé pripojí zariadenie, ktoré nie je hlavný účet. | A neodošle nič (žiadna obálka epochy 0 v zachytenej sieti), stav `chyba`, udalosť `podozrivy_server`. V druhom prípade člen do rodinných okruhov neposiela, kým hlavný účet nenahrá reťaz a kľúče; potom všetko dorazí. | P1 | hotovy |
| S30 | **Stará epocha v rade:** v rade okruhu sú obálky epochy 1; útočník na serveri za ne vloží platnú obálku a náhrobok `hned` odobratého člena zašifrované epochou 0. | Klienti, ktorí epochu 1 videli, ich nepoužijú (`odlozene`, `poskodena`); dokument sa nezmenil ani nezmazal. | P1 | hotovy |
| S31 | **Náhrobok po páde a poradie:** (a) `zmazVsetko` pri zdravotných údajoch a hneď zahodenie inštancie bez spojenia; (b) zmazanie poznámky a zahodenie do 1 s; (c) C offline zmaže zoznam, A ho zmaže, B obnoví, potom príde C-ho náhrobok ako posledný; hodiny servera +31 dní. | (a) po štarte klient náhrobok `hned` pošle, server obálky vyprázdni, ostatné zariadenia dokument zmažú; (b) náhrobok odíde po štarte; (c) niektorý klient po dočítaní radu pošle druh 4, lebo dokument je podľa Loro živý; zoznam po 31 dňoch existuje všade aj na serveri. | P3 | caka |
| S32 | **Prílohy a vyprázdnené riadky:** poznámka s 2 fotkami zmazaná, hodiny servera +31 dní. Potom sa spáruje nové zariadenie. | V R2 nie je ani jedna z fotiek; kvóta príloh klesla. Nové zariadenie prečíta celý rad, vyprázdnené riadky dostane ako obálky nulovej dĺžky, jeho kurzor = `por_max`, `stav` rovnaký ako u ostatných. | P4 | caka |
| S33 | **Zmazaný kľúč sa nevráti:** obed 28. 12. s poznámkou, „kto varí: Peter“, hotovo. Odstráň ho a zadaj na ten istý deň iný recept. To isté: `zdravie.zmazClena` a nové obmedzenia toho istého člena; záznam `kuchyna.recepty`. | Nový obed nemá poznámku, pridelenie ani hotovo; nové obmedzenia neobsahujú žiadny starý alergén; platí aj po spojení s druhým zariadením. | P5 | caka |
| S34 | **`hned` proti neodoslanej zmene:** mama zavolá `zmazVsetko`; otcov telefón má offline neodoslanú zmenu v `zdravie` a pripojí sa. | Otcov telefón dokument zmaže, **nevytvorí kópiu**, zmenu zahodí; reťazec zo starých údajov nie je v žiadnej IndexedDB. Ďalší zápis ide do vydania 1. | P6 | caka |
| S35 | **Poškodená obálka:** dieťa (upravený klient) pošle obálku s platným podpisom a náhodným šifrotextom; druhú, ktorú kľúč otvorí, ale Loro odmietne. Za nimi platné obálky. | Všetci členovia majú obe v `odlozene` (`poskodena`), kurzor za nimi, platné obálky použité; pri ďalšom spojení sa nič neopakuje. | P8 | hotovy |
| S36 | **Spojenie skončí počas ukladania dávky:** B dočítava rad, zápis do úložiska trvá 10 až 13 s (31 časovaní), spojenie medzitým vyprší a otvorí sa nové; A vtedy pridá poznámku. Sieť nič nestráca. | B nikdy nehlási `synchronizovane`, kým nemá aj druhú poznámku. | S2 | hotovy |
| S37 | **Stratené posledné oznámenie:** (a) na otvorenom spojení sa stratí jediné `nove` a nič ďalšie nepríde; (b) polozavreté spojenie: odpoveď na staršie `daj` ešte čaká na úložisko, potom už od servera nepríde nič a človek vráti aplikáciu do popredia. | (a) B rozdiel zistí samo do 15 minút, bez nového spojenia; (b) B nehlási `synchronizovane`, kým server neodpovie na novú otázku. | S2 | hotovy |
| S38 | **Druhy záznamov z novšej verzie:** v rodine má jeden novšiu aplikáciu a založí pripomienky, recept a druh, ktorý dnes nikto nepozná; druhý má staršiu, píše, reštartuje sa, exportuje a pripojí ďalšie zariadenie; recept sa zmaže. | Staršia verzia nič neznáme neukáže ani nenájde, nespadne, neohlási podozrenie na server a všetko prenesie bez zmeny aj novému zariadeniu. | – | hotovy |

## U – Miestne úložisko

| # | Vstup | Očakávaný výsledok | Nález | Stav |
| --- | --- | --- | --- | --- |
| U1 | **Násilné ukončenie:** 1 000-krát zahoď inštanciu v náhodnom bode zápisu. | Každý zápis so splneným `Promise` je po štarte prítomný a **označený na odoslanie**. | B8 | hotovy |
| U2 | 300 zmien jedného dokumentu, zatvor, otvor. | Rovnaký `stav`; v `zmeny` menej ako 100 riadkov dokumentu. | | hotovy |
| U3 | Preruš transakciu medzi zápisom obálok, `odlozene` a kurzora. | Po štarte je buď všetko, alebo nič. | B7 | hotovy |
| U4 | 20 špinavých dokumentov, reštart offline, potom online. | Všetky zmeny dorazia. | B8 | hotovy |
| U5 | Zmaž projekciu a index. | Postavia sa znova; `hladaj("ziarovka")` nájde „žiarovky“. | | hotovy |
| U6 | Export a import všetkých druhov záznamov; `exportuj()` bez voľby, s `zdravie: true`; `automatickaZaloha()`. | Počty a texty sa zhodujú; v ZIP-e nie sú kľúče. Zdravotné údaje sú len v exporte so `zdravie: true`; v automatickej zálohe nikdy. Druhý import nič nepridá. | | caka |
| U7 | `QuotaExceededError`. | Chyba `plne`, dáta neporušené. | | hotovy |
| U8 | **Dve inštancie:** otvor druhé jadro nad tou istou databázou; potom prvé zahoď a otvor znova. | Druhé dostane `uz_otvorene` a nič nezapíše. Po uvoľnení zámku sa jadro otvorí. | B9 | hotovy |
| U9 | **PeerID:** otvor ten istý dokument 100-krát (reštart), zakaždým zapíš. | Loro neohlási duplicitné Id operácie; v kóde mimo testov nie je `setPeerId` (lint). | B9 | hotovy |
| U10 | **Denná záloha:** zapíš zdravotné údaje, zavolaj `automatickaZaloha()`, potom `zmazVsetko`. | V žiadnom súbore zálohy nie je reťazec zo zdravotných údajov. | O12 | caka |
| U11 | `nacitane()`: sleduj prázdnu kolekciu nového účtu. | Príjemca je zavolaný dvakrát: s `[]` pri `nacitane() = false` a znova s `[]`, keď `nacitane() = true`; `pripravene()` sa splní. | – | hotovy |
| U12 | **Zatvorenie editora:** zápis textu zlyhá až pri potvrdení (prvý, druhý, oba, všetky) alebo aplikácia spadne; poznámka sa zatvorí 0 až 5 ms po napísaní. | Keď `zatvor()` uspeje, text je po páde a štarte v úložisku; inak skončí chybou. | S2 | hotovy |
| U13 | Zápis poznámky zlyhá a 0 až 24 ms potom ju niekto otvorí, píše a zatvorí. | Text je uložený. | S2 | hotovy |
| U14 | **Zmena odišla na server, ale jej miestny zápis zlyhal** (40 časovaní počas prípravy dávky). | Obe zariadenia majú rovnaký `stav`; odosielateľ si zmenu prečíta späť. | S2 | hotovy |
| U15 | **Odpojené úložisko:** systém bežiacej aplikácii odpojí databázu (iPhone, WebKit 277615), hodinu prichádzajú zmeny z iného zariadenia. | Zápis skončí kódom `ulozisko_odpojene`; nikde sa netvrdí „synchronizované“ ani že došlo miesto; najviac 25 spojení za hodinu; po novom načítaní je všetko v zariadení. | odkaz Safari | hotovy |
| U16 | **Úprava poznámky, ktorej vznik sa neuložil**, presne vo chvíli, keď sa číta znova a zároveň sa odosiela. | Úprava skončí `nenajdene`; na server neodíde nič a na žiadnom zariadení nie je prázdna poznámka bez názvu. To isté pre záznam kolekcie (štítok, zošit). | S2, semienko 2039; R33, semienko 117 | hotovy |
| U17 | 150 náhodných zmien poznámok a zoznamov z dvoch zariadení; po každej sa zoznam porovná s úplným prepočtom. | Rovnaký obsah aj poradie; nezmenené záznamy sú tie isté objekty. | brzdy, PRISTUPNOST | hotovy |
| U18 | Text napísaný tesne pred zatvorením sa do zariadenia nezmestí, človek už nič nerobí a miesto sa uvoľní. | Uloží sa sám do minúty, prežije pád a na druhom zariadení zmizne kód 5. | S2, semienko 2068 | hotovy |
| U19 | **Prijatá poznámka sa neuložila, úprava na nej postavená áno**, zariadenie potom ostane bez siete a reštartuje sa. | Kým sa základ nestiahne znova, otvorenie aj úprava skončia `offline` (nie prázdna poznámka); potom je na oboch zariadeniach pôvodný text aj úprava. | S2, semienko 2102 | hotovy |
| U20 | **Úprava počas príjmu a pád:** kým sa prijatá dávka pripravuje (druhá poznámka sa z úložiska číta pomaly), človek upraví prvú; aplikácia spadne skôr, než sa dávka uloží, a potom nie je signál. | Poznámka je celá v stave pred príjmom aj s úpravou, dá sa otvoriť a meniť; po pripojení je na oboch zariadeniach všetko. | S2, semienka 2008, 2019, 2045 | hotovy |
| U21 | **Pád pri prvom spustení:** účet vzniká bez čakania na knižnicu dokumentov; aplikácia spadne pred každým zápisom a po každom zápise (úschova aj databáza), potom sa otvorí znova. | Zariadenie je buď čisté, alebo má celý účet: dá sa písať, odosiela a záchranný kód ho vráti na inom zariadení. Nikdy účet, ktorého kód nemá na serveri zálohu. | 0003 §5.1 | hotovy |
| U22 | **Knižnica sa nestiahla:** účet založený dvoma ťuknutiami za sebou, výpadok pri sťahovaní, rozpísaný text, pád, nové otvorenie bez knižnice a potom s ňou. | Jeden účet, text prežije, po výpadku sa pokračuje v tom istom účte a sťahovanie nič nezatvorí. | 0003 §5.1 | hotovy |
| U23 | V úschove ostal kód z prvého spustenia, ktoré padlo pred uložením účtu; zariadenie potom dostane iný účet bez kódu a spadne pred prvým dokumentom. | Cudzí kód sa do účtu nezapíše ani neukáže; po spojení má účet svoj pôvodný. | U21 | hotovy |
| U24 | **Uložené texty na hľadanie:** (a) reštart po príprave; (b) 25 kôl náhodných úprav poznámok a položiek z dvoch zariadení, bez siete aj s ňou, s pádmi, a do zariadenia sa medzitým vracajú texty zo skoršej chvíle ako po návrate na staršiu verziu; (c) trvalé zmazanie, odchod z priestoru, poškodené a novšie riadky, server potvrdil zmenu, ktorú zariadenie nemá. | (a) Prvé hľadanie neotvorí žiadny dokument a nájde to isté. (b) Výsledky sú po každom kole rovnaké ako bez uložených textov. (c) Text zmazanej poznámky nie je v žiadnom obchode, ani po staršej verzii. | návrhy na zrýchlenie, bod 3 | hotovy |
| U25 | **Záchranný kód bez zálohy:** (a) účet sa pri prvom spustení uložil, ale čítanie späť dvakrát zlyhá, človek ťuká znova; (b) v úschove je cudzí kód (stav po dvoch chybách úložiska v staršej verzii), najprv bez siete, potom sa nedá nahrať záloha, potom áno; (c) obnova kódom účtu, ktorého dokument na serveri nie je. | (a) Pokračuje sa s tým istým účtom a kódom. (b) Cudzí kód sa neukáže nikdy, bez siete skončí `offline`; po spojení účet dostane nový, až keď je jeho záloha na serveri, a ten účet vráti. (c) Zadaný kód ostane. | kontrola 5, N1 | hotovy |
| U26 | **Prvý zápis a zdieľaný text:** text z prvého otvorenia čaká, presun medzi rozpísané zlyhá pri prvom alebo druhom zápise; v skúšobni (časť u) sa aplikácia s náhradou obalu pre Android otvorí zdieľaným textom a ďalší príde do otvoreného okna. | Presun sa dokončí skôr, než sa ukáže okno Rýchly zápis; neúspech otvoreniu nebráni, text ostane a nezdvojí sa. V okne sú všetky texty, aj po novom otvorení. | kontrola 5, N2 | hotovy |
| U27 | **Hľadanie vidí len to, čo človek:** (a) dospelý znížený na dieťa a späť, s uloženými textami, aj po reštarte; (b) 150 poznámok po spojení účtov, originály ostali v zariadení, limit 200. | (a) Poznámka okruhu dospelých sa nenájde, po vrátení roly áno. (b) Nájde sa všetkých 150 kópií a žiadny originál. | kontrola 5, N3 | hotovy |
| U28 | Človek vymaže zariadenie, kým beží príprava hľadania a jej texty čakajú na zápis. | Po vymazaní sa do zariadenia nezapíše nič. | kontrola 5, e) | hotovy |

## P – Párovanie a záchrana

| # | Vstup | Očakávaný výsledok | Nález | Stav |
| --- | --- | --- | --- | --- |
| P1 | Nové zariadenie sníma QR starého; a naopak. Staré opíše číslice z nového a potom nové číslice zo starého. | V oboch smeroch má nové zariadenie rovnaký `stav`; staré dostane `nove_zariadenie`. | | hotovy |
| P2 | **Útočník na serveri – schránka:** zmeň bajt v každej správe; zahoď; zdvoj; pripoj tretieho; pošli správu z iného párovania. | `zlyhalo` alebo správny výsledok. `koren` nie je v žiadnej správe čitateľný **ani so znalosťou `T`** (test má `T` a celý záznam komunikácie): správy po čísliciach sa ním neotvoria a tajomstvá sú aj vnútri kanála zapečatené. Útočník s `T` a serverom, ktorý vymení prvú správu snímajúceho po tom, čo videl `r_u`: záväzok nesedí, `zlyhalo`. | B1, P2 | hotovy |
| P3 | QR starší ako 5 minút (server platnosť ignoruje); QR použitý druhý raz. | `vyprsane` na strane, ktorá kód ukazuje; druhý pokus odmietnutý. | B1 | hotovy |
| P4 | **Bez potvrdenia nič:** druhá strana sa predstaví, odovzdávajúca strana (a) nepotvrdí; (b) potvrdí bez kódu; (c) trikrát zlý kód. Platí aj keď odovzdávajúca strana **snímala** a keď druhá strana súhlas pošle skôr, než mala číslice odkiaľ opísať. | V žiadnom prípade neodíde `koren` ani kľúč rodiny; (c) párovanie zruší. | B1 | hotovy |
| P5 | **Iný účel:** obrazovka čaká `clen`, QR má `ucel = zariadenie`; a naopak. | `neplatne`, nič sa neodoslalo. | B1 | hotovy |
| P6 | **Odfotený QR „Pridať člena“:** útočník sa pripojí prvý ako „Peter“; hlavný účet opíše kód z pravého Petrovho telefónu. | Kód nesedí, útočník nedostane nič. | B1 | hotovy |
| P7 | **Záchranný kód:** účet s 2 zariadeniami a rodinou; `obnovZKodu` na čistom zariadení. | Úplný `stav` súkromného priestoru aj rodiny; ostatné dostanú `nove_zariadenie`. | | hotovy |
| P8 | Nesprávny kód (iný platný; s preklepom). Server vráti cudziu, zmenenú alebo žiadnu zálohu. | `neplatne` alebo chyba; nikdy cudzí účet; v zariadení nevznikne účet. | | hotovy |
| P9 | `novyZachrannyKod`; prepis zálohy bez podpisu identity. | Starý kód neobnoví, nový áno; nepodpísaný prepis server odmietne. | | hotovy |
| P10 | Prvé spustenie offline, 10 zmien, potom online. | Účet vznikne bez siete; po pripojení všetko odíde. | | hotovy |
| P11 | **Zablokovanie s dôkazom:** A zablokuje B. B sa pripojí. | B overí výrok, zmaže databázu aj úschovu, udalosť `zablokovane`. | B3 | hotovy |
| P12 | **Zablokovanie bez dôkazu:** útočník na serveri pošle všetkým `zablokovane` (a) bez výroku; (b) s výrokom podpísaným inou identitou; (c) s platným výrokom pre **iné** zariadenie. To isté `zmazany` pre každý dokument a `zmazany_priestor` bez platného výroku. | Žiadne zariadenie nič nezmaže; `stav` sa nezmenil; úschova je neporušená; stav synchronizácie `chyba`; udalosť `podozrivy_server`. | B3 | hotovy |
| P13 | Klient s inou identitou skúsi `zaloz` súkromného priestoru s cudzím Id. | Server odmietne. | | hotovy |
| P14 | **Zariadenie s existujúcim účtom:** počítač má účet s 5 poznámkami (nie je v rodine) a nasníma QR telefónu ako „moje“. Druhý prípad: účet je v rodine. | Prvý: po spárovaní je 5 poznámok v cieľovom účte na oboch zariadeniach; udalosť `ucet_zmeneny`; starý `koren` je v úschove ako `stary_ucet`. Druhý: `bez_prava`, nič sa nezmenilo. | O2 | hotovy |
| P15 | **Zariadenie s účtom ako prijímajúca strana:** počítač s 5 poznámkami nasníma cudzí QR na obrazovke „Pripojiť toto zariadenie“ a (a) potvrdí bez opísania, aj s `bezZlucenia`; (b) opíše zle; (c) opíše správne a zvolí `bezZlucenia`; (d) opíše správne druhých 6 číslic. Ďalej: obe strany ohlásia rolu „odovzdáva“ aj obe „prijíma“. | (a), (b): žiadna poznámka neopustila zariadenie (overené v zachytenej sieti a v cieľovom účte). (c): pripojí sa bez kopírovania, starý `koren` je v úschove. (d): ako P14. Rovnaké roly: `neplatne`. | P2 | hotovy |
| P16 | **Zlúčenie účtov s odvodenými dokumentmi:** oba účty majú pripomienky, predvolené aj vlastné zošity, predvolený nákupný zoznam s položkami a nastavenia; jeden má rozhranie po slovensky, druhý po česky. | V cieli je **jeden** dokument `pripomienky` so záznamami oboch; predvolené zošity sú **raz**, vlastné zošity oboch; **jeden** predvolený zoznam s položkami oboch; dokument `ucet` cieľa je nezmenený. | P6 | hotovy |
| P17 | **Podvrhnuté staré zariadenie:** útočník odfotil QR a ovláda server; vydáva sa za staré zariadenie (alebo za hlavný účet rodiny), ukáže správne meno a tajomstvá pošle bez opýtania. Druhý prípad: vedie dve samostatné párovania, jedno s pravým starým a druhé s pravým novým zariadením. | Pravé zariadenie žiadne číslice neukáže a nové bez nich nič neprijme; úschova ostane prázdna, súhlas neodíde. V druhom prípade číslice z jedného párovania v druhom nesedia a po troch pokusoch skončia obe. | kontrola kódu, 2 | hotovy |
| P18 | **Vymenená správa po čísliciach:** útočník odfotil QR a ovláda server. (a) Úvod nechá prejsť, človek opíše číslice oboma smermi a správu s tajomstvami útočník nahradí vlastnou; ďalšie zariadenie, člen aj spoločné zariadenie, QR sníma nová aj stará strana. (b) Vyrobí súhlas, resp. zadrží tajomstvá a vyrobí potvrdenie. (c) Vymení v prvých správach len čerstvé kľúče. (d) Čerstvý kľúč chýba, je krátky alebo nulový. | (a) `neplatne` na novom zariadení, prázdna úschova, staré neukáže „Pripojené“; ďalší pokus bez útočníka prejde. (b) Tajomstvá neodídu, resp. staré neukáže „Pripojené“. (c) Číslice nesedia ani na jednej strane. (d) Koniec skôr, než sa číslice ukážu. | kontrola kódu, 2 | hotovy |

## R – Rodina, roly, kľúče

| # | Vstup | Očakávaný výsledok | Nález | Stav |
| --- | --- | --- | --- | --- |
| R1 | Hlavný účet založí rodinu; dospelý, dieťa a spoločné zariadenie vstúpia QR kódom. | Rovnaký `stav` okruhu `vsetci`; dospelý vidí aj `dospeli`. | | hotovy |
| R2 | Dospelý vytvorí rozpočet a zápis v `zdravie`. | Dieťa a spoločné zariadenie: žiadny dokument, kľúč ani semienko okruhu `dospeli`; sieť im nedoručila žiadnu obálku okruhu 1; `zdravie.obmedzenia` je `undefined`. | | caka |
| R3 | Dieťa (upravený klient) pošle obálku okruhu 1; `daj { okruh: 1 }`; `daj_kluce` pre `dospeli`. | Server všetko odmietne `bez_prava`. | | hotovy |
| R4 | **Vrátenie starej roly:** C bol `dospely`, hlavný účet ho znížil na `dieta`. C (upravený klient, aj s pomocou útočníka na serveri) skúsi: (a) poslať svoj **starý platný** záznam `pridaj … dospely` ako nový záznam reťaze; (b) ponúknuť klientom reťaz skrátenú pred znížením; (c) zapísať si rolu do dokumentu `clenovia`. Potom hlavný účet vymení kľúč. | (a) server aj klienti odmietnu (zlé `n` a odtlačok); (b) klienti, ktorí zníženie videli, odmietnu a nezabalia nič; (c) nemá žiadny účinok. C nedostane kľúč `dospeli`. | B2 | hotovy |
| R5 | **Podvrhnutý člen:** útočník na serveri pridá do reťaze záznam bez platného podpisu a oznámi nového člena. Hlavný účet vymení kľúč. | Záznam klienti odmietnu, udalosť `podozrivy_server`, žiadny balík kľúča pre cudziu identitu. | B2 | hotovy |
| R6 | **Odobratie:** hlavný účet odoberie dospelého C; A zapíše poznámku. | Epocha oboch okruhov +1; C novú obálku neotvorí ani keby ju dostal; C má `odobrali_ma`. | | hotovy |
| R7 | **Člen offline pri výmene:** D urobí 10 zmien offline, medzitým prebehne R6. D sa pripojí. | D vidí novú epochu vo `vitaj`, získa kľúč, obálky vyrobí novým kľúčom; všetkých 10 zmien dorazí. Obálku starej epochy server odmietne `epocha`. | B8 | hotovy |
| R8 | **Dvaja hlavní naraz:** (a) obaja spustia výmenu kľúča; (b) A odoberie B a B súčasne odoberie A; (c) jeden mení rolu C, druhý C odoberá. | Server prijme vždy jeden záznam a jednu epochu. Všetci zostávajúci členovia majú rovnakú reťaz, rovnaký kľúč a nikto „nezmizol“ napoly. | B2 | hotovy |
| R9 | **Podvrhnutý kľúč:** balík (a) nepodpísaný hlavným účtom; (b) s nižšou epochou; (c) podpísaný hlavným účtom, ktorý bol medzitým odobratý, s `n` pred jeho odobratím, doručený členovi, ktorý odobratie už pozná; (d) od platného hlavného účtu, ale s epochou, na ktorú v reťazi nie je dosť odobratí. | Klient všetky odmietne. | B2 | hotovy |
| R10 | **Povýšenie a staré dáta:** člen je omylom pridaný ako `dieta`, dospelí zapíšu rozpočet a po dvoch výmenách kľúča ho hlavný účet zmení na `dospely`. | Člen vidí **celý** rozpočet vrátane zápisov spred povýšenia a zo starších epoch; kľúč okruhu sa pri povýšení nemenil. | B10 | hotovy |
| R11 | Zníženie dospelý → dieťa. | Kľúč `dospeli` sa vymení; bývalý dospelý nové obálky neotvorí. | | hotovy |
| R12 | **Pád uprostred odobratia:** hlavný účet pošle záznam `odober` a jadro sa zahodí pred výmenou kľúča. Spustí sa znova (alebo sa pripojí druhý hlavný účet). | Výmena kľúča sa dokončí sama pri najbližšom spojení. | O5 | hotovy |
| R13 | Jediný hlavný účet skúsi odísť; znížiť si rolu; zmazať rodinu s ďalšími členmi. | `bez_prava` v klientovi; rovnaký záznam poslaný upraveným klientom server odmietne. | O5 | hotovy |
| R14 | `opusti({ kopia: true })`. | Kópie dokumentov okruhu `vsetci` v súkromnom priestore; hlavný účet vymení kľúče. | | hotovy |
| R15 | **Pridelenie:** A pridelí pripomienku B; B zobrazí a označí hotovo; A zmení `komu` na C. | Rovnaké polia všade; po zmene na C je `videne` prázdne; B dostal `pridelene_mne`. | | caka |
| R22 | **Vybavenie termínu:** dve zariadenia offline označia ten istý termín „Vybavené“ (`hotovo()`); `uprav` s poľom `vybavenia` neprejde prekladom (test typov). Tiché hodiny: dva intervaly s rôznymi dňami zmenené na jednom zariadení. | Termín má **obe** vybavenia. Zoznam intervalov sa prenesie celý. | – | caka |
| R16 | Opakovaná pripomienka „každý pondelok 18:00“, `hotovo`; prechod na letný čas 28. 3. 2027. Súbežne: A zmení dátum, B čas toho istého termínu. | Ďalší pondelok 18:00 miestneho času; `vrat()` vráti stav. Pri súbehu platí **celý** termín jedného z nich, nie zmes. | B4 | caka |
| R17 | `presun` poznámky a zoznamu do rodiny a do okruhu `dospeli`. | Nový dokument v cieli; pôvodný má náhrobok; dieťa nevidí ani odkaz `presunute_do` na dokument dospelých. | O1 | hotovy |
| R18 | `zdravie.zmazVsetko()`; potom nový zápis. | Server má pre starý dokument len náhrobok a prázdne obálky; zariadenia (aj to, čo bolo offline) ho zmažú; reťazec sa nenájde v IndexedDB ani v zálohách. Nový zápis ide do dokumentu s vydaním 1 na všetkých zariadeniach. | B5, O12 | caka |
| R19 | **Zmazaný účet a oneskorený tablet:** telefón zavolá `zmazUcet`; tablet toho istého účtu sa pripojí neskôr. | Tablet dostane `zmazany_priestor` s platným výrokom, **nič nenahrá späť**, udalosť `priestor_zmazany`; miestne dáta ostanú, kým používateľ nepotvrdí. | O3 | hotovy |
| R20 | **Člen bez kľúča:** (a) hlavný účet zapíše `pridaj` a jadro sa zahodí pred odovzdaním kľúčov; (b) B vymení kľúč tesne pred tým, ako A (s epochou o 1 nižšou) pridá D; (c) útočník na serveri uvedie v `chybaju_kluce` identitu, ktorá podľa reťaze na okruh právo nemá. | (a), (b): pri najbližšom spojení hlavného účtu dostane člen kľúče všetkých epoch a dočíta rady; (c) hlavný účet jej nič nezabalí. | P7 | hotovy |
| R21 | **Otvorené spojenie po odobratí:** C má otvorené spojenie; hlavný účet ho odoberie (a v druhom prípade zníži na `dieta`); A hneď zapíše do oboch okruhov, ešte pred výmenou kľúča. | Server spojenia C zavrel pri prijatí záznamu; C nedostal žiadnu obálku zapísanú po zázname (pri znížení žiadnu z okruhu `dospeli`). | P9 | hotovy |
| R23 | **Dve výmeny bez prítomnosti člena:** B je offline, hlavný účet odoberie C a potom zníži a odoberie D; medzi výmenami aj po nich zapíše poznámky. Druhý prípad: balík prostrednej epochy na serveri chýba. Tretí: rozdal ho hlavný účet, ktorý medzitým sám prišiel o členstvo. Štvrtý: aplikácia spadne v ľubovoľnom okamihu po príchode kľúča, alebo jeden zo zápisov zlyhá a aplikácia beží ďalej. | B má kľúče všetkých epoch a vidí všetky poznámky, bez `podozrivy_server`. Kým mu kľúč chýba, pýta `daj_kluce` znova s rastúcim odstupom (3 až 6 žiadostí za hodinu). V treťom prípade server hlási kľúč ako chýbajúci a zostávajúci hlavný účet ho doplní. V štvrtom sa obálka, ktorá na kľúč čakala, otvorí po štarte, resp. po ďalšom prihlásení. | kontrola kódu, 4 | hotovy |
| R24 | **Vek kľúča:** (a) dieťa povýšené na dospelého dostane kľúč spred odobratia iného dospelého a server mu nový zatají; (b) hlavný účet tesne pred vlastným odobratím dá členovi vlastný kľúč ďalšej epochy, server odobratie istý čas tají a potom prestane; (c) to isté s najvyššou epochou, akú reťaz dovolí, dostane ho aj druhý hlavný účet; kľúč epochy 99 sa odmietne hneď; (d) hlavný účet niekoho odoberie a spadne pred výmenou, B zatiaľ píše bez internetu, s internetom aj cez reštart. | (a) kým D nemá nový kľúč, do okruhu nič nepošle, `cakaNaKluc`; potom poznámka dorazí. (b) C prejde na platný kľúč a poznámky, ktoré poslal podstrčeným, vidí aj hlavný účet. (c) Výmena prejde, nikto neostane zablokovaný. (d) Nič neodíde starým kľúčom a po návrate hlavného účtu dorazí všetko, čo B napísal. | kontrola kódu, 3 | hotovy |
| R25 | **Podstrčený kľúč a čítanie:** hlavný účet B pripravil pre C kľúč vyššej epochy, potom ho odobrali; server mu pomáha a do radu vloží jeho obálku tej epochy. (a) Epocha, ktorá podľa reťaze nevznikla. (b) Epocha, ktorú reťaz dovolí, a server C odobratie istý čas tají; potom tú istú obálku vloží znova. (c) Pád v ľubovoľnom okamihu výmeny. (d) Druhé zariadenie účtu C. (e) Poctivý prípad: C dlho bez siete, dva hlavné účty odoberajú naraz, server vrátený v čase. | (a) C obálku neotvorí a všetko ďalšie od rodiny vidí, aj po reštarte; jedna udalosť `podozrivy_server`, nečaká sa na kľúč. (b)–(d) Po odhalení odobratia sa kľúč vyhodí aj z dokumentu účtu, C uvidí všetko, čo jeho pomocou zatienil, nič vložené za novú epochu neprejde a zariadenia majú rovnaký `stav`. (e) C má kľúče všetkých epoch a vidí všetko, bez varovania. | kontrola kódu, 3 | hotovy |
| R26 | **Úkon, ktorý potrebuje server, keď spojenie práve nie je:** pridanie člena hneď po založení rodiny pri pomalom serveri (prihlásenie trvá 2 s); po hodine v pozadí; pri odstupe po dlhom výpadku; bez siete; server, ktorý mlčí; rola, ktorú účtu medzitým odobrali. | Úkon si spojenie vyžiada a počká naň; bez siete `offline` hneď, pri mlčiacom serveri do 8 s a nič nevisí; rola sa overí znova po čakaní (`bez_prava`). | hlásenie zo skúšobne | hotovy |

## V – Server

| # | Vstup | Očakávaný výsledok | Nález | Stav |
| --- | --- | --- | --- | --- |
| V1 | `ahoj` s osvedčením nečlena; cudzí podpis výzvy; výzva z iného spojenia. | Odmietnuté, žiadne dáta. | | hotovy |
| V2 | Obálka s podpisom iného zariadenia; s Id iného priestoru. | Server odmietne prvé; druhé neotvorí žiadny klient. | | hotovy |
| V3 | Kvóty: obálka 4,1 MB; 121. obálka za minútu; príloha 1,1 MB; 13. člen; priestor nad kvótu zmien; 301. účet. **Pri plnej kvóte pošli náhrobok.** | Každé odmietnuté správnym kódom; náhrobok prijatý. | O6 | hotovy |
| V4 | Príloha (server ju prijíma): nahraj, stiahni z iného zariadenia; nesediace `id`; účet mimo priestoru. | Obsah sa zhoduje; ostatné odmietnuté. | | caka |
| V5 | **Prílohy vypnuté na serveri:** A pridá fotku do poznámky. Potom server prílohy zapne. | A: fotka viditeľná, `nahrate = false`, `originalTu = true`, žiadny pokus o `PUT`. B: náhľad, `originalTu = false`, `obsah()` vráti `undefined`. Po zapnutí A fotku nahrá sám a B ju otvorí. | | caka |
| V6 | Hibernácia: po novom vytvorení triedy objektu príde obálka od A. | B ju dostane; rola a zariadenie sú z prílohy spojenia. | | hotovy |
| V7 | **Počet zápisov:** scenár „deň účtu“ z 0002 §10; počítadlo `rowsWritten`. | Najviac 1,5-násobok odhadu; **jedna obálka = jeden zapísaný riadok**; test vypíše čísla. | O7 | hotovy |
| V8 | `zmaz_priestor` s platným a s neplatným výrokom. | Platný: objekt má len výrok, R2 žiadne prílohy; záchranná záloha je po samostatnom podpísanom zápise preč. Neplatný: nič sa nezmazalo. | O3 | hotovy |
| V9 | Tiché spojenie: 10 minút len `ping` každých 60 s. | Objekt sa neprebudil (žiadna požiadavka objektu); bez `pong` klient do 10 s otvorí nové spojenie. | O8 | hotovy |
| V10 | Nemenné hodnoty: nastavenie Tauri, manifest webovej aplikácie, `wrangler.jsonc`, mená databáz a zámku v kóde, `allowBackup` proti `docs/nemenne-hodnoty.md`; väzba na R2 sa nevolá `PRILOHY`. | Zhodujú sa; zmena test zhodí. | O10, O11 | hotovy |
| V11 | Limit za minútu: klient pošle 300 obálok naraz (zlúčenie účtu). | Server vráti `pomalsie { skus_po }`; klient počká a všetkých 300 dorazí bez zásahu. | – | hotovy |
| V13 | **Denný rozpočet riadkov:** `brana` má hranicu nastavenú na 1 000; priestory zapíšu 1 500 obálok. | Po prekročení hranice (s presnosťou 200 riadkov na priestor) `posli` vracia `preplnene { skus_po }` s polnocou UTC; náhrobok server prijme; po zmene dňa `posli` prechádza. | – | hotovy |
| V12 | Súbeh na serveri: 200 obálok starej epochy a správa `epocha` naraz. | Žiadna obálka starej epochy nemá `por` vyššie než prvá obálka novej epochy. | P1 | hotovy |
| V14 | **Rezervy a denný podiel:** (a) pri plnej kvóte rodiny posielaj najväčšie náhrobky, potom odober člena a vymeň kľúč; (b) po zastavení služby posielaj náhrobky a zmeny rolí; (c) priestor, ktorý dnes zapísal skoro celý svoj podiel, pošle ďalšie zmeny; (d) ten istý balík kľúča 50-krát, viac balíkov, než je epoch alebo členov, a 130 správ za minútu. | (a) náhrobky prejdú, rad prekročí kvótu len o rezervu, odobratie aj nový kľúč prejdú; (b) najviac 200 riadkov náhrobkov a 200 ďalších správy rodiny, potom `preplnene` s polnocou UTC a po nej ide všetko; (c) `preplnene`, iný účet píše ďalej, nový deň má nový podiel; (d) žiadny riadok navyše, `nespravne`, `pomalsie`. | kontrola kódu, 5 | hotovy |
| V15 | **Cudzie spojenia:** 100 spojení, ktoré sa neprihlásia, a potom člen. | Člen sa prihlási a píše, prihlásení ostávajú; vytlačené spojenie sa už neprihlási. | kontrola kódu, 6 | hotovy |
| V16 | **Strop účtov:** priestory bez zápisu, priestory so zápismi, zmazaný účet, 100 dní ticha (strop 5). | Prázdne uvoľnia miesto po dvoch dňoch, píšuce ho držia, zmazaný ho uvoľní hneď, opustené po 90 dňoch; ich obálky na serveri ostanú. | kontrola kódu, 7 | hotovy |
| V17 | **Zbytočné čítanie:** rad 2 × 5 000 obálok a 300 náhrobkov; 50 náhrobkov, 20 okamžitých zmazaní, opakované prihlásenie, budík na 351 vecí; tri veci zmazané v jeden deň. | Náhrobky a prihlásenie neprechádzajú rad ani náhrobky, zmazanie prečíta rad raz pre všetky veci; veci z jedného dňa majú jeden budík najviac o deň po lehote. Test vypíše čísla. | kontrola kódu, čítanie | hotovy |
| V18 | **Denný podiel čítania:** (a) plná rodina, 6 ľudí a 16 zariadení, dve úplné stiahnutia a bežný deň; plný súkromný rad na 4 nových zariadeniach; (b) zariadenie sťahuje rad dookola cez uspávanie aj nové spojenia; (c) vyčerpaný podiel: okamžité zmazanie, členstvo, kľúče; (d) `CITANIE_MAX` 30 000 a dva účty; (e) skutočné jadro: nové zariadenie po vyčerpaní podielu. | (a) nič sa neodmietne; (b) `preplnene` s polnocou UTC, zápis a krátky koniec radu idú ďalej, iný účet nič nezistí, po polnoci prejde všetko; (c) odložené, členstvo a kľúče až po rezerve; (d) veľké sťahovanie sa zastaví obom, zápis nie; (e) stav `pozastavene`, písať sa dá, po polnoci majú obe zariadenia rovnaký `stav`. | kontrola kódu, čítanie | hotovy |
| V19 | **Rozpočet neminie zopár účtov:** (a) osem čerstvých účtov píše, koľko im server dovolí, pri rozpočte 4 000; potom starší účet; (b) podiel na šiesty a siedmy deň; (c) starší účty s rôznym dnešným počtom, keď je z rozpočtu preč 10, 51, 76 a 101 %; (d) čerstvé účty sťahujú rad dookola. | (a) Čerstvé skončia pri svojej štvrtine (s presnosťou 200 riadkov na účet), starší zapíše všetkých 800; mazať môže každý a po polnoci sa píše ďalej. (b) 1 000, od siedmeho dňa 5 000. (c) Zastaví sa ten, kto píše viac. (d) Starší účet sťahuje ďalej. | kontrola kódu, 5 | hotovy |
| V20 | **Obnova rezervy náhrobkov:** plný priestor s minutou rezervou; náhrobok, zrušenie existujúceho a neexistujúceho náhrobku; to isté o deň. | V ten deň prejde len zrušenie existujúceho; na druhý deň stovky náhrobkov, nie neobmedzene. | kontrola kódu, 5 | hotovy |
| V21 | **Naposledy videné:** zariadenie sa pripája osem dní po sebe; iné je pripojené desať dní bez prestávky. | Jediný zápis za týždeň, pri dlhom spojení aj na jeho konci; kto je pripojený, má vo `vitaj` čas presný. | | hotovy |
| V22 | **Udržiavaný počet živých účtov a strop miesta:** založenie, zápis, zmazanie; pokazené číslo v bráne; `VELKOST_MAX_MB` pod a nad obsadeným miestom. | Počet sedí bez prechodu tabuľky, pokazený sa na druhý deň opraví; nový účet sa odmietne, len kým je plno. | | hotovy |

## A – Aktualizácia

Pravidlá vlastníka: nikdy nezmazať dáta, nikdy neprerušiť činnosť (`docs/prevadzka/vydanie.md`). Celok v skutočnom prehliadači skúšajú `skusky/skusky.py` (j až j10) a `skusky/webkit.py verzia`.

| # | Test | Prejde, keď | Nález | Stav |
| --- | --- | --- | --- | --- |
| A1 | Preruš prechod úložiska pred každým jeho úkonom, chybou aj zrušením. | Úložisko je do posledného bajtu rovnaké ako predtým a stará verzia v ňom ukáže všetko. | – | hotovy |
| A2 | Úspešný prechod. | Všetky staré riadky ostali, pribudlo len nové. | – | hotovy |
| A3 | Vydaný krok schémy proti jej opisu. | Zhodujú sa; zmena kroku test zhodí. | – | hotovy |
| A4 | Stará verzia nad úložiskom, ktoré používala novšia: vyššia schéma, nový obchod, neznáme polia, iný výťah. | Otvorí sa, dá sa v ňom písať a synchronizovať, neznáme ostane; nová verzia potom vidí aj zmeny starej. | – | hotovy |
| A5 | Úložisko, ktoré stará verzia nevie čítať. | Chyba `novsie_ulozisko`, úložisko nezmenené. | – | hotovy |
| A6 | „Zmazať všetko“ v starej verzii nad novším úložiskom. | Neostane nič, ani v obchodoch novšej verzie. | – | hotovy |
| A7 | Plné miesto pri prechode, potom nový pokus. | Najprv chyba bez zmeny, potom úplný prechod. | – | hotovy |
| A8 | Kód aktualizácie. | Nikde nevolá mazanie úložiska ani úschovy. | – | hotovy |
| A9 | Dnešný server nad tabuľkami, ktoré rozšírila novšia verzia. | Prijíma, posiela, mení rodinu aj blokuje zariadenie. | – | hotovy |

## E – Úsporné odosielanie (0006) a predzvesť (0008)

| # | Vstup | Očakávaný výsledok | Nález | Stav |
| --- | --- | --- | --- | --- |
| E1 | 30 položiek za 4 minúty s našepkávačom, 3 s po poslednej sa počítač vypne. | Zoznam je na serveri celý; najviac 36 obálok. | – | hotovy |
| E2 | Nákup sám v režime v obchode, 30 odškrtnutí za 25 minút; potom sa pripojí druhé zariadenie. | Najviac 12 obálok; druhé zariadenie má všetko hneď a ďalšie odškrtnutie do 3 s. | – | hotovy |
| E3 | Dvaja v obchode, signál s oneskorením 200 ms. | Druhý vidí odškrtnutie do 3 s aspoň 29-krát z 30. | – | hotovy |
| E4 | Vlastná poznámka písaná 20 minút, zatvorenie a vypnutie. | Najviac 10 obálok; text je na druhom zariadení celý. | – | hotovy |
| E5 | Spoločná poznámka písaná 20 minút, druhý je pripojený. | Text vidí do 20 s, najviac 62 obálok. | – | hotovy |
| E6 | Odchod do pozadia s čakajúcou zmenou, 20 minút v pozadí, návrat. | Zmena odišla, spojenie sa zavrelo a samo neotvára; po návrate sú novinky do 0,3 s. Počítač drží spojenie 5 minút. | – | hotovy |
| E7 | **Pomalá sieť:** (a) 1 kB/s a poznámka so 60 kB; (b) 3 kB/s a účet so 400 kB, ktorý sa sťahuje. | (a) Server o zmenách vie do 1 s, druhé zariadenie ich ukáže po 10 s, obsah príde a výstraha zmizne; ďalší raz s kódom 1. (b) Stiahne sa celý. | 0008 | hotovy |
| E8 | **Zariadenie zmizlo s neodoslanými zmenami:** uprostred dávky; počas zbierania dávky; pripojilo sa znova skôr, než si server všimol koniec; vrátilo sa a nemá čo poslať. Aj proti skutočnému serveru. | O hodinu má druhé zariadenie kód 2, meno a čas. Po návrate a odoslaní (alebo ohlásenej nule) výstraha zmizne a na serveri neostane riadok; zápis sa ráta do podielu priestoru. | P8, D2 | hotovy |
| E9 | (a) Desať minút písania, desať položiek a poznámka s 300 kB na dobrej sieti, s predzvesťami a bez nich. (b) Telefón zmrazený 50 ms až 5 s po odškrtnutí. (c) Osem minút striedavých úprav dvoch poznámok bez prestávky, potom zariadenie zmizne. | Nikde sa nič neukáže; obálok nie je o viac než 2 % viac; server, ktorý predzvesti nepozná, správu nedostane. (c) Výstraha sa ukáže až po zmiznutí a hovorí o tom, čo naozaj neprišlo. | P6, P7, D3 | hotovy |
| E10 | Predzvesť okruhu dospelých pri dieťati a spoločnom zariadení; odobratý člen, znížená rola, odpojené zariadenie; plný server, odmietnuté zmeny, plné zariadenie; 15 a 31 dní ticha. | Dieťa a spoločné zariadenie správu ani nedostanú. Po odobratí nikto nestraší. Kódy 3, 7 a 5; po odpojení plného servera 2. Po 14 dňoch tichá, po 30 zabudnutá. | P7, P9 | hotovy |
| E11 | „Ísť nakupovať“ bez signálu, po reštarte, na polozavretom spojení. | Do 2 s odpoveď; `aktualne` len po overení, inak čas posledného. | – | hotovy |
| E12 | Dve hodiny bez signálu s čakajúcou položkou. | Pokusy sa do stropu nerátajú a do 40 s od návratu signálu položka odíde; živé spojenia strop majú. | – | hotovy |
| E13 | Trieda podľa druhu a účelu; čas odoslania poznámky pri prítomnosti iného člena, vlastného zariadenia a nikoho; server bez správy `pritomni`. | 5, 15 a 45 s; bez správy 5 s. Neznámy druh je „hneď“. | – | hotovy |
| E14 | Server: prihlásenie a odchod členov, zariadenie s mŕtvym spojením. | Každý dostane správny počet, zariadenie sa ráta raz, nič sa nezapisuje. | – | hotovy |
| E15 | **Obchod:** spojenie ticho umrie trikrát za sebou, po 5 minútach pokoja a hneď po pomalej epizóde s veľkou dávkou, zakaždým s odškrtnutím; potom trikrát pri návrate do aplikácie, keď niet čo poslať. | Druhý má položku vždy do 13 s, novinky prídu do 13 s; zariadenie netvrdí „pomalé pripojenie“. E7 (sieť 1 a 3 kB/s) platí ďalej. | D1 | hotovy |

## O – Odkazy autorovi (0005)

| # | Vstup | Očakávaný výsledok | Nález | Stav |
| --- | --- | --- | --- | --- |
| O1 | Tri rôzne dlhé odkazy s textom `KANARIK`; zachytené požiadavky, uložené riadky servera, kľúč iného účtu, balík presunutý k inému odkazu. | Otvorí ho len kľúč autora. V požiadavke ani na serveri nie je text, číslo účtu, priestoru, zariadenia, karta ani tajomstvo; krátke odkazy majú rovnakú veľkosť. | – | hotovy |
| O2 | Výber, odpoveď a zmazanie s cudzím podpisom, so zmeneným bajtom, s výzvou, ktorú server nevydal, po dvoch minútach a zopakovaná platná požiadavka. | Všetko odmietnuté, uložené sa nezmenilo. | – | hotovy |
| O3 | Autor odpovie; pýta sa odosielateľ, iný človek a niekto, kto pozná len Id; server podvrhne vlastnú odpoveď; aplikácia sa otvára stále znova. | Odpoveď uvidí len odosielateľ, server ju zmaže až po potvrdení, podvrh sa neukáže, otázka ide najviac raz za deň a po vybavení prestane. | – | hotovy |
| O4 | Odoslanie bez internetu a násilné ukončenie; stratené potvrdenie a ukončenie; autor odkaz medzitým zmazal; plná schránka a reštart. | Každý odkaz príde práve raz, žiadny sa nestratí a plný server sa nezahlcuje. | – | hotovy |
| O5 | 21. odkaz z jednej adresy, minutý denný podiel, 501. odkaz, plných 5 MB; popri tom synchronizácia, nový účet a záchranná záloha. | Každé odmietnuté správnym stavom, `brana` nedotknutá, synchronizácia aj autor pracujú ďalej. | – | hotovy |
| O6 | Údaje o zariadení pri účte, v ktorom je `KANARIK` v poznámke, mene, názve rodiny, zariadenia aj v texte chyby; porovnanie poslaného s tým, čo bolo na obrazovke. | Len šesť vymenovaných riadkov, bez `KANARIK`, Id a modelu telefónu; odíde presne to isté. | – | hotovy |
| O7 | Prázdny kľúč v `odkazy.json`. | Aplikácia časť neponúkne a nič nepošle, server na `/o/` odpovie 404 a objektu sa nedotkne. | – | hotovy |

## Ručné skúšky na skutočných zariadeniach (pred 28. 12.)

| # | Skúška | Zariadenia |
| --- | --- | --- |
| Z-1 | Aplikácia sa spustí, Loro sa načíta, „O aplikácii“ ukáže výsledok K1, `ensureMergeableMap`, `navigator.locks` a `storage.persist()`. | Windows 10 a 11, najstarší a najnovší Android, iPhone na ploche |
| Z-2 | Napíš poznámku, hneď násilne ukonči aplikáciu, otvor; pridaj položku a do 2 s zavri – objaví sa na druhom zariadení. | všetky |
| Z-3 | Spáruj telefón s počítačom QR kódom v oboch smeroch vrátane opísania kódu. | Android + Windows, iPhone + Windows |
| Z-4 | Spoločný zoznam: dva telefóny odškrtávajú naraz, jeden 10 minút v režime Lietadlo. | Android + iPhone |
| Z-5 | iPhone: v Safari účet nevznikne; na ploche vznikne; reštart telefónu; 3 dni neotvorené. | iPhone |
| Z-6 | Obnova záchranným kódom po odinštalovaní; kód zadaný malými písmenami. | Android, iPhone |
| Z-7 | Aktualizácia z verzie na verziu so zachovaním dát a spárovania. | všetky tri platformy |
| Z-8 | Hlavné okno a lístok na ploche súčasne; dve záložky webovej verzie. | Windows, prehliadač |
| Z-9 | Android: nový telefón obnovený zo zálohy Google nemá dáta ani kľúče Poznámkovníka. | Android |
| Z-10 | Školská sieť s kontrolou šifrovaného prenosu: WebSocket prejde. | školský počítač (po 8. 1.) |
