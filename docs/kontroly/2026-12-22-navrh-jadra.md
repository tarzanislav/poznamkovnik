# Nezávislá kontrola návrhu jadra

- Dátum: 22. 12. 2026
- Kontrolované: `0001-datovy-model.md`, `0002-synchronizacia-a-server.md`, `0003-sifrovanie-a-parovanie.md`, `rozhranie.ts`, `testy-jadra.md`
- Recenzent návrh nepísal ani neupravoval. Skúšky bežali mimo projektu (`/tmp/recenzia.Q6L5`).

## 1. Záver

**Programovať sa dá začať po opravách.** Základ je dobrý: Loro, jeden objekt na priestor, šifrovanie obálok a kľúče okruhov obstáli. Dvanásť nálezov však mení formát dát, protokol, miestne úložisko alebo rozhranie, a tie treba zapracovať pred prvým riadkom kódu. Väčšina opráv návrh zjednodušuje.

Tri najvážnejšie:

1. **Jedno nasnímanie cudzieho QR kódu odovzdá celý účet** (B1).
2. **Server vie jednou nepodpísanou správou vymazať dáta aj kľúče na všetkých zariadeniach** (B3).
3. **Člen preradený na dieťa si vie vrátiť starú podpísanú rolu** a pri ďalšej výmene kľúča dostane okruh `dospeli` (B2).

| Závažnosť | Počet | Nálezy |
| --- | --- | --- |
| Blokuje programovanie | 12 | B1–B12 |
| Opraviť do 28. 12. | 17 | O1–O17 |
| Neskôr | 5 | N1–N5 |

Kto čo potrebuje pred začatím:

- **šifrovanie a párovanie:** B1, B2, B3, B10
- **synchronizácia a server:** B3, B6, B7, B8, B9, B10, B11
- **dátový model:** B4, B5
- **moduly:** B12

Bez čakania sa dá robiť kostra aplikácie v Tauri a na webe a obsah (recepty, meniny). Po oprave B12 aj `nahrada.ts` a všetky moduly.

## 2. Blokuje programovanie

### B1. Cudzí QR kód odovzdá celý účet

**Miesto:** 0003 §5.2, §5.3 krok 3, §5.5 krok 3; `Ucet.prijmiQr`, `Parovanie.potvrd`.

**Scenár A (netreba server ani sieť).** Útočník si v upravenej aplikácii vytvorí „nové zariadenie“ a jeho QR kód pošle kolegyni s textom „naskenujte a pridáte sa do nášho zoznamu receptov“. Kolegyňa ho nasníma v aplikácii. Podľa §5.3 kroku 3 je „potvrdením samotné nasnímanie“, takže jej telefón hneď pošle `koren`. Útočník má všetky poznámky, rodinu aj právo účet zmazať. Rovnaký postup [použili útočníci proti Signalu](https://cloud.google.com/blog/topics/threat-intelligence/russia-targeting-signal-messenger).

Rozhranie to uľahčuje: `prijmiQr(text)` vezme účel z QR kódu. Kto chce vstúpiť do rodiny, a nasníma kód s `ucel = zariadenie`, odovzdá účet.

**Scenár B (opačný smer).** Čisté zariadenie nasníma útočníkov kód a pripojí sa k jeho účtu. Obeť potom píše poznámky útočníkovi.

**Scenár C (pohľad cez plece).** Útočník odfotí QR „Pridať člena“, pripojí sa prvý a pošle meno „Peter“. Hlavný účet vidí „Peter sa chce pridať“ a potvrdí. Meno si zvolil útočník, takže potvrdenie nič neoveruje.

**Oprava.** V 0003 §5.2 doplniť a v §5.3 krok 3 nahradiť:

> Potvrdenie je povinné vždy, bez ohľadu na to, kto snímal. Po výmene prvých správ obe strany vypočítajú kontrolný kód: 6 číslic z `HKDF(T, soľ = SHA-256(prvá správa snímajúceho | prvá správa ukazujúceho), "pn1-par-kod")`. Strana, ktorá prijíma, kód ukáže. Strana, ktorá odovzdáva `koren` alebo kľúče rodiny, ho **musí opísať**. Obrazovka pri zariadení hovorí: „Toto zariadenie uvidí všetky vaše poznámky a bude môcť spravovať účet.“ Nové zariadenie pred prijatím ukáže meno účtu, ku ktorému sa pripája.
>
> Očakávaný účel určuje obrazovka, nie QR kód. Ak sa líšia, párovanie skončí `neplatne`. Text `PN1:` prijíma len fotoaparát v aplikácii, nikdy odkaz ani systémový fotoaparát.
>
> `koren` sa neposiela priamo, ale ako `zapecat(zar_kx_pk nového zariadenia, koren | osvedčenie, aad = "pn1-koren" | schranka | zar_podpis_pk)`. Kľúče rodiny ako `zapecat(ucet_kx_pk z karty, …, aad = "pn1-vstup" | schranka | identita_pk)`.
>
> Platnosť 5 minút stráži aj strana, ktorá QR ukazuje; server ju môže ignorovať.

V rozhraní: `prijmiQr(text, ocakavanyUcel, kto?)`; stav `caka_na_potvrdenie` nesie `kontrolnyKod?: string` a `trebaOpisat: boolean`; `potvrd({ kod?, rola? })`.

**Zvyškové riziko:** falošná stránka vie kód ukázať naživo. Preto je dôležitý aj text varovania.

### B2. Starý podpísaný záznam člena sa dá vrátiť

**Miesto:** 0001 §2.3, 0003 §4 a §7.1, test R4.

**Scenár A (netreba server).** Cyril bol `dospely`, hlavný účet ho zmenil na `dieta`. Dokument `clenovia` smie meniť každý v okruhu `vsetci`. Cyrilova upravená aplikácia zapíše späť svoj **starý** záznam aj so starým podpisom. Podpis je pravý, takže klienti ho prijmú. Pri najbližšej výmene kľúča mu hlavný účet zabalí okruh `dospeli`, teda rozpočet a zdravotné údaje.

*Overené:* v skúške s Loro a Ed25519 hlavný účet po synchronizácii videl rolu `dospely` a platný podpis.

**Scenár B (so serverom).** Odobratý člen má starý kľúč. Server ovládaný útočníkom doručí jeho obálku starej epochy, ktorá zruší `odobrany`. Ďalší kľúč dostane aj on.

**Scenár C (dva hlavné účty).** Anna odoberie Borisa a Boris súčasne odoberie Annu, alebo jeden mení rolu a druhý odoberá. Loro spája po poliach. *Overené:* vznikol záznam s rolou od jedného a podpisom od druhého, teda neplatný. Člen by zmizol obom. Návrh navyše nehovorí, či po odobratí Borisa platia členovia, ktorých pridal.

**Scenár D (dve rodiny).** V podpise chýba Id priestoru. Záznam `hlavny` z bývalej rodiny sa dá vložiť do novej rodiny toho istého zakladateľa.

**Oprava.** Roly, karty a odobratie vyňať z dokumentu `clenovia`; ostane v ňom len `meno` a `farba`. Nový text do 0003 §4:

> **Reťaz členstva.** Zoznam záznamov číslovaných od 0. Záznam `n` = `"pn1-clenstvo" | priestor | n | SHA-256(záznam n−1) | úkon (pridaj, zmen_rolu, odober) | id člena | rola | karta | identita podpisujúceho` + podpis identity. Záznam 0 podpisuje zakladateľ o sebe.
>
> Záznam platí, len ak podpisujúci bol `hlavny` v stave po zázname `n−1`. Výnimka: `odober` seba samého smie každý člen. Čo hlavný účet podpísal, kým ním bol, platí aj po jeho odobratí.
>
> Server ukladá reťaz v tabuľke `clenstvo(n PK, data)` a prijme len `n = posledné + 1`, inak `chyba clenstvo`. Klient si reťaz ukladá a nikdy neprijme kratšiu ani inú na už známom mieste. Pri rozpore ukáže varovanie a **nezabalí nikomu žiadny kľúč**.
>
> Balík kľúča podpisuje identita nad `"pn1-epocha" | priestor | okruh | epocha | n | SHA-256(záznam n) | SHA-256(kľúč) | príjemca`. Platí, len ak podpisujúci je `hlavny` v stave `n` a po `n` neprišlo odobratie ani zníženie roly.
>
> Nový člen dostane pri párovaní kartu zakladateľa a hlavu reťaze (`n`, SHA-256).

Správy `clen_pridaj`, `clen_zmen` a `clen_odober` nahradí jedna: `clenstvo { n, zaznam }`. Server z nej číta roly, ktoré vidí aj dnes. Do R4 pridať „so starým platným podpisom hlavného účtu“.

**Pravidlo pre všetky podpisy (nový §2.1 v 0003):** každý podpísaný text začína vlastným reťazcom účelu a obsahuje priestor, ak sa ho týka: `pn1-ahoj`, `pn1-zaloz`, `pn1-obalka`, `pn1-karta`, `pn1-osvedcenie`, `pn1-clenstvo`, `pn1-epocha`, `pn1-zablokuj`, `pn1-zmaz-priestor`, `pn1-priloha`, `pn1-zachrana-prepis`. Polia majú pevnú dĺžku alebo dĺžku pred sebou. Dnes karta, osvedčenie, obálka a záznam člena účel nemajú a pri `zaloz` a riadiacich správach nie je určené, čo sa podpisuje.

### B3. Server vie vymazať dáta na všetkých zariadeniach

**Miesto:** 0002 §4.1 (`zablokovane`: „klient zmaže miestne dáta priestoru a kľúče“), 0001 §8 (`zmazany`: „klient si dokument zmaže miestne“), 0003 §7.3.

**Scenár.** Útočník na serveri, alebo len chyba v jednom nasadení, odpovie všetkým zariadeniam `zablokovane`. Každé zmaže dokumenty, `koren` aj záchranný kód. Podľa 0002 §11 sú pritom zariadenia skutočnou zálohou. Všetci používatelia prídu o všetko a nič sa nedá obnoviť. Rovnako `zmazany` pre každý dokument.

**Oprava.** Do 0003 §1 pridať zásadu a zmeniť obe miesta:

> **Server nikdy nespôsobí vymazanie miestnych dát sám.** Klient maže len na dôkaz, ktorý server nevie vyrobiť:
> - `zablokovane` nesie výrok `"pn1-zablokuj" | zariadenie | čas` podpísaný identitou účtu. Klient overí podpis vlastnou identitou a svoje Id.
> - `zmazany` nesie náhrobok zašifrovaný kľúčom okruhu (B11).
> - zmazanie priestoru nesie výrok podpísaný identitou vlastníka alebo hlavného účtu (O3).
>
> Bez platného dôkazu ide o chybu servera: dáta ostanú, stav je `chyba`, zariadenie sa ďalej správa ako offline.

Testy doplniť: `zablokovane` a `zmazany` bez dôkazu a s cudzím dôkazom nič nezmažú.

### B4. Súbežné založenie vnorenej mapy a zoznamy uložené ako hodnota strácajú dáta

**Miesto:** 0001 §3 zásada 2, §5 (M2, M9, M13, M14), §9, §10.

**Scenár A.** Manželia v nedeľu večer offline plánujú týždeň od 28. 12. Ona zadá pondelkovú kapustnicu, on utorkový guláš. Obaja založili `tyzdne["2026-12-28"]`. *Overené:* po spojení ostal len guláš, celý plán druhého zmizol. To isté hrozí všade, kde kľúč nie je náhodné Id: `jedalnicek.tyzdne`, `kuchyna.recepty`, `nakup.pamat`, `zdravie.obmedzenia`, `ludia.plany.osoby`.

**Scenár B (zdravie).** Dieťa má pole `alergeny` ako zoznam. Mama offline pridá arašidy, otec mlieko. Vyhrá jeden zápis a **druhý alergén zmizne**. Plánovač ponúkne jedlo, ktoré dieťa nesmie.

**Scenár C.** Dve zariadenia pridajú do tej istej poznámky po jednej fotke. *Overené:* zo zoznamu `prilohy` ostala len jedna.

**Scenár D.** `Recepty.uprav` „nahradí celé zoznamy“. Dvaja upravia ten istý recept. *Overené:* recept má každú surovinu dvakrát (`muka 500, vajcia 3, mlieko, muka 600, vajcia 2, mlieko`).

**Prečo to blokuje.** Loro má riešenie `ensureMergeableMap`, ale [na existujúcom obyčajnom kontajneri zlyhá](https://loro.dev/blog/mergeable-containers). *Overené:* „the key already holds a non-mergeable value“. Neskoršia oprava by bola migrácia.

**Oprava.** Do 0001 §3 nová zásada 7:

> **Ako sa ukladá zložený údaj:**
> 1. Vnorený kontajner pod kľúčom sa zakladá **výhradne** cez `ensureMergeable*`. `setContainer` a `getOrCreateContainer` zakáže lint.
> 2. **Množina** je mapa `prvok → true`; odobratie zapíše `false`. Platí pre `stitky`, `prilohy`, `alergeny`, `diety`, `predvolby`, `zakazane`, `uvarene`, `roky`, `pre`, `jedla_dna`, `meniny_rucne`.
> 3. **Zoznam s poradím** je `LoroMovableList` máp s `id`; mení sa po prvkoch, nikdy sa nenahrádza celý.
> 4. `vybavenia` je mapa `Id → { kedy, kto }`.
> 5. **Nedeliteľná hodnota** je jeden kľúč s celou hodnotou: `termin` (dátum, čas, pásmo), suma s menou, množstvo s jednotkou, `tiche_hodiny`, `predstihy`, `kroky_dni`, `poradie_kategorii`. Inak sa spojí dátum od jedného a čas od druhého.

Rozhranie môže ďalej vracať polia; prevod robí jadro. Úprava typu receptu je v B12.

### B5. „Jeden na priestor“ vznikne dvakrát

**Miesto:** 0001 §3 (tabuľka, zásada 6).

**Scenár A.** Telefón aj počítač sú spárované. Offline na oboch používateľ prvýkrát založí pripomienku. Dokument má náhodné Id, takže vzniknú dva dokumenty `pripomienky`. Návrh nehovorí, ktorý platí. Ak jadro otvorí prvý nájdený, časť pripomienok sa neukáže a nezazvoní.

**Scenár B (štyri dni po vydaní).** 1. 1. 2027 si manželia offline zapíšu prvý výdavok. Vzniknú dva ročné dokumenty a `roky["2027"]` dostane dve súbežné hodnoty. Ostane jedna, výdavky druhého nikto nenájde. `jedalnicek` navyše nemá „základný dokument“, v ktorom by kolekcia `roky` bola.

**Oprava.** Nahradiť zásadu 6 a doplniť §3:

> Dokumenty, ktoré majú byť v priestore jediné, majú **odvodené Id**: prvých 16 bajtov `HMAC-SHA-256(semienko[okruh], "pn1-dok" | druh | rozlíšenie | vydanie)`. Rozlíšenie je prázdne, rok, alebo Id rozpočtu a rok. Obe zariadenia tak založia ten istý dokument a Loro ho spojí. Kolekcia `roky` odpadá.
>
> `semienko` súkromného priestoru = `HKDF(koren, "pn1-semienko")`. V rodine je náhodné, **osobitné pre každý okruh**, vznikne pri založení, odovzdáva sa s kľúčom okruhu a leží v kľúčenke. Nemení sa pri výmene kľúča.
>
> `vydanie` je 0 a zvýši sa o 1, keď má dokument trvalý náhrobok (`zdravie` po `zmazVsetko`).
>
> Rok jedálnička je rok **pondelka** týždňa. (Týždeň od 28. 12. 2026 zasahuje do roku 2027.)

Poznámky, zoznamy, vlastné recepty a rozpočty majú ďalej náhodné Id.

### B6. Veľká zmena sa k ostatným nedostane a chybný snapshot sa nedá spoznať

**Miesto:** 0002 §4.2 („väčšia zmena ide ako snapshot“), §6, testy S12, S13.

**Scenár A.** Anna vloží do poznámky dlhý text nad 512 kB. Odíde ako `snimka`, ktorá nedostane `por` a nikomu sa neoznámi. Boris je pripojený a nedozvie sa nič. Anna potom dopíše slovo. *Overené:* Loro u Borisa zmenu odloží ako čakajúcu, dokument má 9 znakov namiesto 600 022, a po miestnom snapshote a reštarte je odložená zmena preč.

**Scenár B.** Zariadenie s chybou nahrá snapshot s `pokryva`, ktorý sľubuje viac, než obsahuje (napríklad kým má otvorenú poznámku s čakajúcimi zmenami). Nové zariadenie začne od `pokryva` a chýbajúcu zmenu nikdy nedostane.

**Scenár C.** Test S13 žiada, aby klient odhalil platne zabalený prázdny dokument. Pravidlo „dá sa dešifrovať a importovať“ to nedokáže. *Overené:* prázdny snapshot sa importuje bez chyby.

**Oprava: snapshoty na serveri vo vlne 1 úplne vynechať.** Server aj tak nič nemaže, takže úplný obsah dávajú samotné balíky. *Zmerané:* 3 000 zmien sa importuje za 0,1–0,2 s v Node. Nahradiť §6:

> Vo vlne 1 server snapshoty nemá. Nové zariadenie stiahne balíky od 0 a použije `importBatch`. Hodnota 2 v poli `druh`, tabuľka `snimky` a správy `snimka`, `daj_snimky`, `daj_snimku` sú vyhradené.
>
> Balík má najviac 512 kB. Obálka jedného dokumentu, ktorá je väčšia, ide sama v balíku do 4 MB. Väčšiu zmenu klient odmietne pri zápise kódom `plne`.
>
> Obnova servera (§11) posiela úplný export `update` od prázdnej verzie ako bežnú obálku.

Limity to dovoľujú: [riadok do 8 MB, prijatá správa WebSocket do 32 MiB](https://developers.cloudflare.com/durable-objects/platform/limits/). Testy S12 a S13 vypustiť a nahradiť „vloženie 600 kB textu príde na druhé zariadenie“.

### B7. Prijaté zmeny, ktoré sa nedajú hneď použiť, sa stratia

**Miesto:** 0002 §4.3, §4.4 („uloží nový miestny snapshot a zmaže jeho riadky v `zmeny`“), §7, 0003 §7.1 krok 4.

**Scenár A (otvorená poznámka).** Anna dlho píše bez trojsekundovej prestávky. Borisove zmeny sú uložené v `zmeny`, ale nie sú v dokumente. Po 100 zmenách jadro uloží snapshot dokumentu a zmaže **všetky** jeho riadky, aj Borisove. Kurzor je už za nimi. Annin telefón ich nikdy nedostane.

**Scenár B (chýba kľúč).** Po výmene kľúča príde obálka epochy 1 skôr než kľúč. Návrh nehovorí, čo s ňou. Ak klient posunie kurzor, zmena je preč; ak nie, synchronizácia stojí.

**Scenár C (neznáma verzia).** „Obálku si ponechá“, ale v tabuľke §4.4 na ňu nie je miesto.

**Oprava.** Do §4.4 nový obchod a pravidlá:

> `odlozene` | `priestor, okruh, por, poradie` | obálka, ktorú klient zatiaľ nevie použiť, a dôvod (`kluc`, `verzia`, `pisanie`).
>
> Obálka sa zapíše do `odlozene` v tej istej transakcii ako kurzor. Skúša sa znova po príchode kľúča, po aktualizácii a po prestávke v písaní.
>
> Miestny snapshot zmaže len riadky `zmeny`, ktoré sú v exportovanom dokumente naozaj použité, a to podľa zoznamu kľúčov. Riadok, pri ktorom `import()` vrátil neprázdne `pending`, ostáva.

Doplniť test: 5 vzdialených zmien počas 150 miestnych bez prestávky, potom násilné ukončenie.

### B8. Zmena, ktorá nestihla odísť pred ukončením, neodíde nikdy

**Miesto:** 0002 §4.2, §4.4 (obchod `fronta`).

**Scenár.** Žena pridá „mlieko“ a do 2 sekúnd zavrie aplikáciu. Zmena je v `zmeny`, ale balík ešte nevznikol. Po štarte ju nič nehľadá, lebo sa nikde neukladá, čo už odišlo. Mlieko vidí len ona. Test U4 to nezachytí, lebo začína s hotovou frontou.

**Oprava.** Obchod `fronta` zrušiť a nahradiť dvoma poľami v `dokumenty`:

> `odoslane` – verzia Loro, ktorú server potvrdil. `spinavy` – nastaví sa v tej istej transakcii ako zápis do `zmeny`.
>
> Pri spojení a potom po uplynutí zberného času jadro pre každý špinavý dokument vyrobí obálku `export({ mode: "update", from: odoslane })`. Po `prijate` uloží `odoslane` = verzia v čase exportu a zruší `spinavy`, ak medzitým nič nepribudlo.
>
> Po importe zo servera sa do `odoslane` pridá prijatá verzia.

Posledná veta je dôležitá: bez nej klient posiela späť aj cudzie zmeny. *Zmerané:* jedna malá zmena mala 5 163 B namiesto asi 100 B.

Zároveň odpadá prešifrovanie fronty pri zmene epochy, lebo obálka vzniká až pri odoslaní.

### B9. Dve okná nad jednou databázou si prepíšu dáta

**Miesto:** 0002 §4.4; `OtvorJadro`; lístky na ploche (0001 §6).

**Scenár.** Na Windows je otvorené hlavné okno a lístok, alebo na webe dve záložky. Každé má vlastnú kópiu dokumentu a vlastné počítadlo `n`. *Overené v simulácii podľa pravidiel §4.4:* po jednom zápise z každého okna ostal v `zmeny` jeden riadok a po reštarte zmena druhého okna neexistovala, hoci jej `Promise` sa splnil.

**Oprava.** Do §4.4:

> Jadro beží v zariadení **len raz**. Drží zámok `navigator.locks.request("poznamkovnik-jadro")`. Ďalšie okno dostane stav `uz_otvorene`. Lístky na Windows jadro neotvárajú; údaje im posiela hlavné okno cez udalosti Tauri.
>
> `n` prideľuje databáza (`autoIncrement`), zapisuje sa cez `add`, nie `put`.
>
> `PeerID` si Loro volí náhodne pri každom otvorení dokumentu. Jadro ho **nikdy neukladá, neodvodzuje od zariadenia a nevolá `setPeerId`** (mimo testov).

K `PeerID`: [dokumentácia Loro](https://loro.dev/docs/concepts/peerid_management) opakované použitie zakazuje. *Overené:* dve kópie s rovnakým PeerID sa už nikdy nespoja (`Every op id should be unique`). Predvolené správanie je bezpečné, po obnove zo snapshotu dostal dokument iné PeerID.

### B10. Kto dostane okruh neskôr, neuvidí staré dáta

**Miesto:** 0002 §4.3 (kurzor, „balíky cudzieho okruhu sa preskočia“), `epocha`, `daj_kluce`; 0003 §5.5 krok 5.

**Scenár.** Hlavný účet omylom pridá manžela ako `dieta` a o hodinu to opraví na `dospely`. Jeho kurzor je 500 a balíky okruhu `dospeli` pod 500 sa mu kedysi preskočili, takže si ich nevyžiada. Dostane navyše len kľúč novej epochy. Rozpočet uvidí prázdny a nič nehlási chybu. Podobne dopadne nový člen, ktorému pri vstupe pošlú len aktuálnu epochu.

**Oprava.**

> Každý okruh má **vlastný rad zmien a vlastný kurzor**: tabuľky `zmeny_vsetci` a `zmeny_dospeli`, obe `por INTEGER PRIMARY KEY`. Správy `posli`, `prijate`, `nove`, `daj` a `zmeny` nesú okruh. Kurzor nového okruhu je 0.
>
> Kto získa okruh (vstup, zmena roly nahor), dostane kľúče **všetkých** epoch okruhu od 0 a jeho `semienko`. Pri zmene roly nahor sa kľúč nevymieňa; posiela sa `odovzdaj_okruh { okruh, n, baliky[] }`, jeden balík na epochu.
>
> Pri párovaní zariadenia idú aktuálne kľúče rodiny a hlava reťaze priamo v správe párovania, nielen cez kľúčenku.

Dieťa tak zároveň prestane vidieť medzery v poradí, ktoré by dnes vyvolali zbytočné `daj` po každom zápise dospelých. Text pri `zmenRolu` v rozhraní opraviť: kľúč sa vymení len pri zmene **na** `dieta`.

### B11. Zmazanie sa nedoručí a môže zastaviť synchronizáciu

**Miesto:** 0001 §8, 0002 §4.5 (`zmaz_dokument`), §4.1 (`zmazany`).

**Scenár A.** Tablet u starej mamy bol 5 týždňov offline. Medzitým poznámku zmazali a server po 30 dňoch odstránil všetky jej obálky vrátane tej so `zmazane`. Tablet dostane balíky bez zmienky o zmazaní a poznámku bude ukazovať navždy. Test S17 preveruje len online zariadenie a zariadenie s vlastnou úpravou.

**Scenár B.** Telefón pošle balík s desiatimi dokumentmi, jeden má náhrobok. Server „odmietne obálku“, no balík je jeden riadok. Ak odmietne celý, klient ho bude posielať donekonečna a nič ďalšie neodíde.

**Scenár C.** Server má v tabuľke `zmeny` balíky, nie dokumenty. Okruh dokumentu pozná len z hlavičiek vnútri `data`. Dieťa, ktoré pozná Id dokumentu dospelých, pošle `zmaz_dokument` a server nemá ako právo overiť.

**Oprava.**

> Zmazanie je **obálka druhu 3** (`nahrobok`), obnovenie druhu 4. Idú bežným balíkom, majú `por` a server ich nikdy nemaže, takže ich dostane každé zariadenie. Otvorený text je `{ zmazane, prilohy[] }` zašifrovaný kľúčom okruhu; tým je zároveň dôkazom pre B3.
>
> Server pri druhu 3 zapíše `nahrobky(okruh, dok, zmazat_po)`. Náhrobok pôsobí **len na obálky toho istého okruhu**. Trvalé zmazanie prejde balíky okruhu v alarme a prepíše ich bez obálok dokumentu.
>
> `prijate { cislo, okruh, por, odmietnute: [{ dok, kod }] }`: platné obálky sa uložia vždy, odmietne sa len konkrétny dokument.

Zoznam príloh na zmazanie musí server vidieť, preto ide aj v hlavičke správy.

### B12. Rozhranie sa v tejto podobe nedá zmraziť 24. 12.

**Miesto:** `rozhranie.ts`. Všetky zmeny sú vynútené teraz, lebo po 24. 12. sa smie len pridávať.

| # | Scenár | Oprava |
| --- | --- | --- |
| a | Zbierky sa načítavajú až pri sledovaní, no `subscribe` musí hneď vrátiť hodnotu. M5 dostane `[]`, usúdi, že niet zoznamu, a založí predvolený „Nákup“. Pri každom štarte ďalší. | Do `Sledovane<T>` pridať `nacitane(): boolean` a `pripravene(): Promise<T>`. Kým nie je načítané, modul nič nezakladá. |
| b | M5 volá `pridaj({ nazov, triedenie })`. *Overené:* prekladač žiada aj `pocetPoloziek` a `pocetOdskrtnutych`. A naopak dovolí „upraviť“ odvodený `uryvok`. | Vyňať odvodené polia z `Novy` a `Zmena` (kód nižšie). |
| c | `Recepty.uprav` nesmie dostať `id` suroviny, takže jadro nevie, ktorá sa zmenila. Následok je zdvojenie z B4. | `id` nepovinné v `NovyRecept`; jadro porovná podľa `id`. |
| d | Spoločný tablet nemá súkromný priestor, ale `Jadro.sukromny` je povinný. Modul zapíše do neexistujúceho priestoru. | `sukromny: Priestor \| undefined`. |
| e | Rodina vznikne neskôr než prvý nákupný zoznam. Zoznam, recept ani pripomienka sa do nej nedajú presunúť, `presun` má len `Poznamky`. | `presun(id, ciel): Promise<Id>` do `Kolekcia` a `Recepty`. |
| f | Druhé okno a zmena účtu pri párovaní nemajú stav. | `StavZariadenia` doplniť o `{ stav: 'uz_otvorene' }`; `UdalostJadra` o `{ druh: 'ucet_zmeneny' }`, po ktorej sa volá `OtvorJadro` znova. |
| g | Párovanie z B1. | `prijmiQr(text, ocakavanyUcel, kto?)`, kontrolný kód, `potvrd({ kod?, rola? })`. |

```ts
/** Jadro ich počíta, modul ich nikdy neposiela. */
type PoliaOdvodene = 'uryvok' | 'pocetPoloziek' | 'pocetOdskrtnutych';

export type Novy<T extends Zaznam> =
  Omit<T, PoliaZaznamu | PoliaPridelenia | PoliaOdvodene> & { readonly id?: Id };
export type Zmena<T extends Zaznam> = {
  readonly [K in Exclude<keyof T, PoliaZaznamu | PoliaPridelenia | PoliaOdvodene>]?: T[K] | null;
};
export type NovyRecept = Omit<Recept, PoliaZaznamu | 'suroviny' | 'kroky'> & {
  readonly suroviny: readonly (Omit<Surovina, 'id'> & { readonly id?: Id })[];
  readonly kroky: readonly (Omit<KrokReceptu, 'id'> & { readonly id?: Id })[];
};
```

Tieto typy som preložil v prísnom režime: b) aj c) sa tým vyriešia.

**Svelte 5:** zmluva `subscribe` funguje. *Overené* vo verzii 5.63.0 vrátane `$derived(zoznamy.polozky(id))`. Do zásad doplniť: `$` funguje len na premennej v komponente, takže `$jadro.sukromny.zoznamy…` reaktívne nie je. Zbierku treba najprv priradiť do premennej.

**Súbežné programovanie:** moduly nemajú proti čomu bežať, kým jadro nie je hotové. Prvou úlohou 23. 12. má byť `nahrada.ts`: jadro v pamäti s rovnakým rozhraním, bez Loro a siete.

## 3. Opraviť do 28. 12.

### O1. Dokument dospelých sa dá zmeniť obálkou okruhu `vsetci`

**Miesto:** 0002 §3, 0001 §3 zásada 5 (`presunute_do`).

**Scenár.** Mama presunie poznámku o darčeku do okruhu `dospeli`. Pôvodný dokument, ktorý dieťa vidí, dostane `presunute_do` s Id nového. Upravená aplikácia dieťaťa pošle obálku `okruh = 0, dok = nové Id`. Server ju prijme a kľúč aj AAD sedia. *Overené:* bez ďalšieho pravidla sa zmena vloží do dokumentu dospelých. Ak si klient podľa nej zmení okruh dokumentu, začne ho posielať kľúčom okruhu `vsetci`.

**Oprava.** „Okruh dokumentu je pevný od prvého použitia. Obálku s iným okruhom klient zahodí. `presunute_do` sa zapíše len vtedy, keď cieľ vidia všetci, čo vidia zdroj.“

### O2. Pripojenie zariadenia, na ktorom už účet je

**Miesto:** 0003 §5.1 a §5.3.

**Scenár.** Prvé spustenie vytvorí účet bez otázok. Manžel týždeň píše poznámky na počítači a potom nasníma QR telefónu s voľbou „moje“. Nový `koren` prepíše starý. Poznámky z počítača sú v priestore, ku ktorému už nikto nemá kľúč.

**Oprava.** „Ak zariadenie má účet s dátami, jadro ich pred výmenou skopíruje do nového súkromného priestoru. Starý `koren` ostane v kľúčenke 30 dní ako `stary_ucet`. Ak je starý účet v rodine, párovanie sa odmietne s výzvou najprv z nej odísť.“ Tá istá operácia poslúži v januári na výmenu identity (N1).

### O3. Zmazaný účet sa sám obnoví

**Miesto:** 0001 §8 proti 0002 §11.

**Scenár.** Používateľ zmaže účet na telefóne. Tablet sa pripojí neskôr, uvidí prázdny priestor s novou generáciou, vyhodnotí to ako stratu servera a všetko nahrá späť.

**Oprava.** Server po `zmaz_priestor` ponechá trvalý podpísaný výrok `"pn1-zmaz-priestor" | priestor | čas` a každému vráti `zmazany_priestor` s týmto dôkazom. Zariadenie ho overí, prestane synchronizovať a spýta sa, či má zmazať aj miestne dáta. Pri rodine s viac než jedným hlavným účtom platí zmazanie až po 7 dňoch a druhý ho môže zrušiť.

### O4. Server vrátený v čase sa neodhalí

**Miesto:** 0002 §11, test S15.

**Scenár.** Autor obnoví objekt do stavu spred dňa: `por_max` klesne z 200 na 100. Skôr než sa pripojí Anna (kurzor 200), pošlú iní 150 balíkov, takže `por_max` je 250. Anna má kurzor pod maximom a rovnakú generáciu. Nezistí nič, preskočí nové balíky 101–200 a svoje stratené nikdy nenahrá. S15 preveruje len prípad `por_max < kurzor`.

**Oprava.** `prijate`, `nove` a `zmeny` nesú pri poslednom `por` aj `stopa` (prvých 8 bajtov SHA-256 balíka). Klient ju uloží pri kurzore a pošle v `daj { okruh, od, stopa }`. Ak sa líši, server vráti `chyba generacia` a klient urobí obnovu zdola. Stopa sa počíta z uloženého balíka, nestojí zápis navyše.

### O5. Odobratie prerušené v polovici, posledný hlavný účet, okamžité mazanie

**Miesto:** 0003 §7.1, §7.2; 0002 §4.5.

- **Scenár A.** Hlavný účet pošle odobratie a aplikácia spadne pred výmenou kľúča. Nikto ju nedokončí. **Oprava:** „Zariadenie hlavného účtu pri každom spojení porovná poradie posledného odobratia alebo zníženia roly v reťazi s `n` aktuálnej epochy. Ak je novšie, výmenu dokončí.“ To pokryje aj odchod člena.
- **Scenár B.** Jediný hlavný účet odíde z rodiny. Nikto už nemôže pridať ani odobrať člena. **Oprava:** server aj klient odmietnu odchod a zníženie roly posledného hlavného účtu. Pri strate účtu založia dospelí novú rodinu cez `opusti({ kopia: true })`.
- **Scenár C.** Upravená aplikácia dieťaťa pošle `zmaz_dokument` s `hned: true` na spoločné recepty. Zmiznú všetkým bez koša. **Oprava:** `hned` server prijme len v okruhu `dospeli`.

### O6. Kvóty sa nezmestia do bezplatného úložiska

**Miesto:** 0002 §9, §10.

**Scenár.** 300 × 200 MB = 60 GB, zadarmo je 10 GB. Rovnaká chyba je pri zmenách: 50 MB na priestor pri 300 účtoch a ich rodinách prekročí 5 GB. Keď sa 5 GB na účte Cloudflare naplní, [zápisy zlyhajú](https://developers.cloudflare.com/durable-objects/platform/limits/) **všetkým** rodinám naraz. V bezplatnom pláne má navyše jeden objekt strop 1 GB.

Návrh tiež mieša jednotky: §9 hovorí o 300 **účtoch**, §10 o 300 **rodinách** po štyroch ľuďoch, čo je 1 200 účtov.

**Odhad rastu je nízky.** Návrh píše 1–5 MB na rodinu ročne. *Zmerané* veľkosti obálok sú 239–406 B, pri vlastných 150 balíkoch denne to je **13–22 MB ročne**, teda 4–7 GB pri 300 rodinách. Zhutňovanie treba naplánovať na jar 2027.

**Správna kvóta (pri strope 300 účtov):**

| Čo | Kvóta | Najhorší prípad |
| --- | --- | --- |
| prílohy | **30 MB na účet**: 10 MB súkromný priestor + 20 MB rodinnému priestoru za každý účet v rodine (štvorčlenná rodina má 80 MB spoločných) | 300 × 30 MB = 9 GB z 10 GB |
| zmeny, súkromný priestor | 10 MB | spolu ich drží celkový strop |
| zmeny, rodina | 40 MB | spolu ich drží celkový strop |
| **celkový strop** | prílohy 9 GB, zmeny 4,5 GB | po dosiahnutí: žiadne nové prílohy, resp. účty |

Súčty drží objekt `brana`; `Priestor` mu hlási zmenu po každom celom 1 MB. Prílohy v koši sa do kvóty počítajú. Pri plnej kvóte server ďalej prijíma náhrobky, inak by sa miesto nedalo uvoľniť.

### O7. Zapisuje sa viac riadkov, než návrh počíta

**Miesto:** 0002 §8.1, §8.3, §10. *Zmerané* počítadlom `rowsWritten` v miestnom Durable Object.

| Miesto | Skutočnosť | Oprava |
| --- | --- | --- |
| `budiky`, 50 časov nahradených pri každom otvorení | 100 riadkov pri vložení + 50 pri mazaní = **150 na jedno otvorenie**. Pri 10 otvoreniach denne vyčerpá celý limit služby asi 67 iPhonov. | Jeden riadok na zariadenie: `budiky(zariadenie PK, casy, najblizsi) WITHOUT ROWID`. Zapisovať, len ak sa zoznam zmenil. |
| zložené a textové kľúče | SQLite k nim vytvorí skrytý index, každý vklad sú 2 riadky | `WITHOUT ROWID` pri `meta`, `clenovia`, `kluce`, `nahrobky`, `zablokovane`, `odbery` |
| „súčet v `meta`“ | druhý zápis pri každom balíku, teda dvojnásobok | veľkosť čítať z `ctx.storage.sql.databaseSize`; súčet príloh meniť len pri prílohe |
| `por` | s `AUTOINCREMENT` 2 riadky, bez neho 1 | `INTEGER PRIMARY KEY` bez `AUTOINCREMENT` |
| stĺpec `cast` v `snimky` | tabuľka sa nevytvorí, `cast` je v SQLite vyhradené slovo | premenovať (tabuľka vo vlne 1 odpadá) |

### O8. Písanie, tiché spojenia a opakované pokusy minú denný limit

**Miesto:** 0002 §4.2, §5, §10.

- **Scenár A.** Balík každé 2 s pri písaní poznámky je 150 riadkov za 5 minút. To je celý denný odhad rodiny. **Oprava:** otvorená poznámka sa posiela po 15 s, po zatvorení alebo pri odchode do pozadia. Zoznamy a pripomienky ostávajú na 2 s.
- **Scenár B.** Server má poruchu a všetci skúšajú znova každých 60 s. 300 rodín × 6 zariadení × 2 spojenia je 100 000 požiadaviek za 28 minút. **Oprava:** predlžovať pokusy až na 15 minút. Chyba `preplnene` nesie `skus_po` a klient pridá náhodne 0–30 minút, aby sa po polnoci UTC nepripojili všetci naraz.
- **Scenár C.** Aplikácia na Windows beží celý deň bez zmien. [Cloudflare tiché spojenia zatvára](https://developers.cloudflare.com/network/websockets/) a odporúča pravidelnú správu od klienta; presný čas neuvádza. Klient sa bude pripájať dookola, alebo bude nad mŕtvym spojením ukazovať „synchronizované“. **Oprava:** klient v popredí pošle raz za 60 s `ping`, server odpovie cez `setWebSocketAutoResponse`, ktoré [objekt neprebudí](https://developers.cloudflare.com/durable-objects/api/state/). Bez odpovede do 10 s sa spojenie otvorí nanovo.
- `/verzia.json` dať medzi statické súbory, tie sú [bezplatné a bez limitu](https://developers.cloudflare.com/workers/platform/pricing/). Kontrola záchrannej zálohy stačí raz týždenne.

### O9. Službu vie na deň vypnúť ktokoľvek

**Miesto:** 0002 §9.

**Scenár.** Otvorenie `/k/<náhodné>` nevyžaduje nič a vytvorí objekt. Jeden počítač s desiatimi požiadavkami za sekundu minie 100 000 za necelé 3 hodiny. Iný útočník založí 300 falošných účtov a nikto ďalší sa nezaregistruje.

**Čo ponúka bezplatný plán:** [jedno pravidlo, počítanie za 10 s, blokovanie na 10 s, podľa IP](https://developers.cloudflare.com/waf/rate-limiting-rules/). „5 za deň“ sa ním nastaviť nedá.

**Oprava.** Pravidlo použiť na celú adresu synchronizácie (napríklad 50 požiadaviek za 10 s; celá škola môže mať jednu IP). Limit „5 nových priestorov za deň“ počítať v `brana` podľa skrátenej IP (pri IPv6 predpona /64). Strop účtov držať v nastavení, aby ho autor zvýšil bez vydania. Úplná ochrana na bezplatnom pláne nie je; aplikácia vtedy beží offline.

Limity platia na celý účet Cloudflare. Prostredie `beta` aj prípadné ďalšie projekty v tom istom účte míňajú to isté. Záťažové skúšky robiť len miestne.

### O10. Zmena adresy webu alebo nastavenia Tauri vymaže miestne dáta

**Miesto:** 0002 §8.1 a §13 (adresa nie je určená).

**Scenár.** Prvá verzia pre iPhone vyjde na dočasnej adrese, v januári prejde na vlastnú doménu. Prehliadač viaže IndexedDB na adresu, takže každý iPhone začne s prázdnou aplikáciou. To isté na Windows a Androide spôsobí [zmena `useHttpsScheme`](https://v2.tauri.app/reference/config/) alebo `identifier`.

**Oprava.** Do 0002 §13: „Doména webovej aplikácie, doména synchronizácie, `identifier`, `useHttpsScheme` a `androidTauriProtocolHostname` sa pred 28. 12. určia raz a už sa nemenia. Kontroluje to test v CI.“ Pri štarte volať `navigator.storage.persist()` a výsledok ukázať v „O aplikácii“. Či ho WebView2 a Android WebView povolia, som neoveril.

### O11. Android kopíruje kľúče do zálohy Google a na nový telefón

**Miesto:** 0003 §8.

**Scenár.** [Automatická záloha Androidu je predvolene zapnutá](https://developer.android.com/identity/data/autobackup) a šablóna Tauri ju nevypína (overené v manifeste šablóny). `koren`, záchranný kód aj nešifrované poznámky odídu do zálohy Google. Pri prenose na nový telefón vzniknú dve zariadenia s rovnakým Id a kľúčmi. Po prechode na Keystore sa navyše obnovené kľúče nebudú dať rozbaliť.

**Oprava.** `android:allowBackup="false"` a `dataExtractionRules`, ktoré vylúčia všetko z `cloud-backup` aj `device-transfer` (samotné `allowBackup` prenos medzi telefónmi na niektorých značkách nevypne). Server má `nove` posielať všetkým ostatným **spojeniam**, nie „ostatným zariadeniam“.

### O12. Zmazané zdravotné údaje ostanú v denných zálohách

**Miesto:** 0002 §4.4 (7 denných súborov) proti 0001 §10.

**Scenár.** Používateľ zmaže zdravotné údaje. Na počítači ich ďalších 7 dní drží nešifrovaný súbor so zálohou. Sľub „zmaže aj s históriou“ neplatí a test R15 to nezachytí, lebo hľadá len v IndexedDB.

**Oprava.** Automatická denná záloha dokument `zdravie` vynechá. Súbory ukladať na Windows do `%LOCALAPPDATA%`, nie do cestovného profilu. R15 rozšíriť o priečinok záloh.

### O13. Fotka pri presune poznámky zmizne

**Miesto:** 0001 §3 zásada 5, §9.

**Scenár.** Poznámka s fotkou sa presunie do rodiny. Súbor je v R2 pod starým priestorom, kam rodina nemá prístup. Záznam má skopírované `nahrate: áno`, takže nikto nič nenahrá. Po 30 dňoch server zmaže originál.

**Oprava.** „`presun()` prílohu stiahne, zašifruje novým kľúčom a nahrá do cieľového priestoru s `nahrate = nie`. Pôvodný dokument dostane náhrobok až po nahratí všetkých príloh.“ Z §9 vypustiť vetu, že sa rovnaký súbor neuloží dvakrát: každá príloha má iný kľúč, takže odtlačky sa nikdy nezhodnú.

### O14. Oprava dátumu cez prelom roka skryje výdavok

**Miesto:** `upravTransakciu`, 0001 §5 M14.

**Scenár.** Výdavok zapísaný 31. 12. 2026 používateľ opraví na 1. 1. 2027. Ostane v dokumente roku 2026, no prehľad januára číta len rok 2027.

**Oprava.** Pri zmene roka jadro záznam zapíše s rovnakým `id` do dokumentu nového roka a v pôvodnom ho zmaže. Rovnako jedlo pri zmene týždňa.

### O15. Záchranný kód: prepis a zavádzajúca rada

**Miesto:** 0003 §6, §7.3.

- **Scenár A.** Používateľ opíše kód malými písmenami alebo napíše O namiesto 0. `HKDF(kod)` z iného textu dá iné Id a obnova hlási, že záloha neexistuje. Po vydaní sa to už nedá zmeniť. **Oprava:** vstupom HKDF je 19 bajtov dekódovaných zo 150 bitov, nie text. Pred dekódovaním: veľké písmená, vypustiť medzery a pomlčky, O → 0, I a L → 1.
- **Scenár B.** Po krádeži telefónu aplikácia radí „vymeňte aj záchranný kód“. Zlodej má v telefóne `koren`, takže nový kód mu nič nevezme a používateľ má falošný pocit bezpečia. **Oprava textu:** „Zariadenie sme odpojili. Ak nemalo zámok obrazovky, nálezca sa k účtu môže stále dostať. Založte nový účet a nechajte sa znova pridať do rodiny.“

### O16. Kontrola prílohy môže prekročiť čas Workera

**Miesto:** 0002 §8.4.

**Scenár.** Bezplatný plán dáva Workeru [10 ms procesora na požiadavku](https://developers.cloudflare.com/workers/platform/limits/). *Zmerané:* SHA-256 z 1 MB cez `@noble/hashes` trval v Node 12 ms, cez WebCrypto 4 ms. Väčšia fotka by mohla zlyhať vždy.

**Oprava.** Na serveri používať `crypto.subtle` pre SHA-256 aj Ed25519. `@noble` ostáva len v klientovi. Skutočnú spotrebu v produkcii som nemeral.

### O17. Doplniť do testov

Každý bod je scenár, ktorý dnešné testy prepustia:

- S: súbežné založenie toho istého týždňa, alergénu a prílohy (B4); prvá pripomienka na dvoch zariadeniach offline (B5); 600 kB textu (B6); ukončenie do 2 s od zápisu (B8); tablet 40 dní offline bez vlastnej úpravy (B11).
- U: dve inštancie nad jednou databázou (B9); čakajúce zmeny počas miestneho snapshotu (B7).
- P: QR s iným účelom, zlý kontrolný kód (B1); spárovanie zariadenia s existujúcim účtom (O2); kód malými písmenami (O15).
- R: starý platný podpis roly (B2); povýšenie z `dieta` a staré dáta (B10); pád medzi odobratím a výmenou (O5).
- V: `zablokovane` bez dôkazu (B3); zmazaný účet a oneskorený tablet (O3); návrat servera s vyšším `por_max` (O4).

U4 zmeniť z „v pôvodnom poradí“ na „všetky dorazia“.

## 4. Neskôr

| # | Scenár | Oprava |
| --- | --- | --- |
| N1 | Zlodej s vytiahnutým `koren` obíde zablokovanie. Keďže z neho odvodí aj `ucet_kx`, číta aj budúce kľúče rodiny. | Výmena identity v januári. Dovtedy: nový účet a nové pridanie do rodiny (O2, O15). |
| N2 | Odobratý člen a server spolu vložia obsah starou epochou. Klienti podpis obálky neoverujú. | Klient overí podpis osvedčením zariadenia, ktoré doručí server a potvrdí karta v reťazi. Formát sa nemení, ak podpis dostane predponu `pn1-obalka` a Id priestoru už teraz. |
| N3 | Rad zmien rastie, kým sa nenaplní kvóta, a používateľ ho nemá čím zmenšiť. | Snapshoty a zhutňovanie na jar 2027; `druh = 2` je vyhradený. |
| N4 | Zlodej s odomknutým telefónom zablokuje ostatné zariadenia majiteľa a tie zmažú dáta. | Server zablokuje hneď, miestne zmazanie až po 24 hodinách s možnosťou odmietnuť na danom zariadení. |
| N5 | Pri obnove kódom vie server podať starší stav kľúčenky a zariadenie bude šifrovať starou epochou. | Vedome prijať a zapísať do 0003 §1; čisté zariadenie nemá podľa čoho starší stav spoznať. |

## 5. Odpovede na otázky z 0003 §11

1. **Stačí symetrický kľúč z `T`?** Proti serveru, ktorý QR kód nevidel, áno. Slabé miesto je fotka obrazovky spojená so zaznamenanou komunikáciou: `koren` sa nikdy nemení, takže by ho prezradila aj po rokoch. Zapečatenie pre kľúč príjemcu (B1) to vyrieši s tým, čo návrh už má. Samostatná výmena Diffie-Hellman netreba.
2. **Je reťaz podpisov dostatočná pri dvoch hlavných účtoch?** Nie. Nemá poradie, dá sa vrátiť v čase a pri súbehu sa rozbije. Riešenie je číslovaná reťaz (B2).
3. **Je obmedzenie z §7.3 prijateľné do januára?** Áno, ak sa opraví zavádzajúca rada (O15) a doplní sa, že sa týka aj rodiny (N1).
4. **Identita a `ucet_kx` z jedného `koren`?** V poriadku. HKDF s rôznymi účelmi ich oddeľuje. Dva náhodné kľúče by nič nepridali, lebo by ležali na tom istom mieste.
5. **Okno 30 dní pre starú epochu?** Netreba žiadne. Klient sa o novej epoche dozvie z `vitaj` skôr, než čokoľvek pošle. Ak obálka vzniká až pri odoslaní (B8), použije nový kľúč hneď. Server nech starú epochu odmieta okamžite; zostáva len krátky súbeh, ktorý vyrieši `chyba epocha` a nové zabalenie. Test R7 sa zjednoduší.

## 6. Čo som skúšal prelomiť a obstálo

**Šifrovanie**

- Čítanie, zmena, zopakovanie a otočenie smeru správ párovania bez `T`: oddelené kľúče pre smery a číslo v AAD to zachytia.
- Prenos správ medzi dvoma párovaniami: každé má vlastné `T` aj schránku.
- Prenos obálky do iného priestoru, dokumentu, okruhu alebo epochy: zachytí AAD.
- Opakovanie nonce: 24 náhodných bajtov pri XChaCha20 je bezpečných aj po obnove zo zálohy.
- Podvrhnutie inej záchrannej zálohy a hádanie kódu so 150 bitmi.
- Obsadenie cudzieho súkromného priestoru: Id je odvodené z identity.
- Člen pridaný len na serveri: kľúč nedostane, platí aj s novou reťazou.

**Synchronizácia**

- 40 náhodných behov so 4 zariadeniami, presunmi, úpravami, mazaním a so zdvojeným aj preusporiadaným doručením: žiadny rozchod, žiadna zdvojená položka.
- Opakovaný import tej istej zmeny nič nezmenil. Poškodené dáta Loro odmietol a dokument ostal neporušený.
- Zmazanie proti odškrtnutiu: položka zmizne na oboch. `vrat()` z S4 je splniteľné, obsah zmazanej položky sa dá prečítať aj so súbežnou zmenou.
- Zlé hodiny zariadenia neovplyvnia spájanie; Loro ich nepoužíva a o trvalom zmazaní rozhoduje server.
- Dvaja hlavní naraz pri výmene kľúča: pravidlo `aktuálna + 1` pri poctivom serveri stačí.
- Kurzor a zmeny v jednej transakcii.

**Rozhranie:** súbor sa preloží v prísnom režime TypeScriptu.

## 7. Prostredie

Dokumentácia Cloudflare, uložené kópie zo 17.–22. 12. 2026.

| Tvrdenie z návrhu | Výsledok |
| --- | --- |
| 100 000 požiadaviek denne, správy 20 : 1, spojenie a alarm po 1 | [potvrdené](https://developers.cloudflare.com/durable-objects/platform/pricing/); ten istý počet má aj samotný Worker |
| 100 000 zapísaných riadkov denne | potvrdené; **počítajú sa aj mazania** a každý index |
| 5 miliónov čítaných riadkov, 13 000 GB-s | potvrdené (stránka cien inde uvádza 50 miliónov čítaní; počítajte s 5) |
| 5 GB spolu, 1 GB na objekt | [potvrdené](https://developers.cloudflare.com/durable-objects/platform/limits/) |
| riadok do 8 MB, príloha spojenia 16 kB | potvrdené |
| obnova k bodu v čase 30 dní | [potvrdené](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/); miestne sa nedá skúšať |
| R2: 10 GB zadarmo | [potvrdené](https://developers.cloudflare.com/r2/pricing/), plus 1 milión zápisov a 10 miliónov čítaní mesačne |
| platený plán 5 USD mesačne | potvrdené |
| Rate Limiting v bezplatnom pláne | áno, ale len 1 pravidlo a 10 s (O9); nastavuje sa na doméne vedenej v Cloudflare |
| jurisdikcia `eu` v bezplatnom pláne | **neoverené**, dokumentácia sa k plánu nevyjadruje; vyskúšať pri prvom nasadení. Samotný Worker môže bežať aj mimo EÚ, platí len pre uložené dáta. |

**R2 a platobná karta: áno, treba ju.** R2 si vyžaduje [aktiváciu predplatného](https://developers.cloudflare.com/r2/get-started/), aj keď sa neplatí nič. Podľa Cloudflare musí byť pri nákupe služieb [uložený spôsob platby](https://developers.cloudflare.com/billing/get-started/create-billing-profile/), karta alebo PayPal, a rovnakú podmienku má [aktivácia R2 z príkazového riadka](https://developers.cloudflare.com/changelog/post/2026-11-25-activate-pay-as-you-go-cli-mcp/). Že to platí aj v bezplatnom pásme, výslovne píšu len [nezávislé](https://r2drop.com/blog/cloudflare-r2-free-tier-guide) [návody](https://eastondev.com/blog/en/posts/dev/20251130-r2-picgo-setup/).

Nad 10 GB sa účtuje automaticky, asi 0,02 USD za GB mesačne. Pôvodná kvóta by pri plnom využití stála necelý 1 USD mesačne. Riziko je malé, ale „zadarmo“ zaručí len celkový strop z O6.

**Bez karty** sa dajú prílohy uložiť do objektu `Priestor` (fotka do 1 MB je jeden riadok). Delia sa však o 5 GB so zmenami, takže kvóta by bola najviac 8 MB na účet.

**Audity `@noble`** (podľa README nainštalovaných balíkov):

| Knižnica | Použitá verzia | Posledný audit |
| --- | --- | --- |
| `curves` | 2.5.2 | 2.3.0, Trail of Bits, august 2026, celý rozsah |
| `ciphers` | 2.5.0 | **1.0.0**, Cure53, september 2024 |
| `hashes` | 2.5.1 | **1.0.0**, Cure53, január 2022 |

Vetu v 0003 §2 opraviť: audit **nepokrýva** použité verzie; najbližšie je `curves`. Vymeniť knižnice netreba. Testy K1 so známymi vektormi sú správna poistka a verzie treba pripnúť aj s odtlačkom v súbore so zámkom.

## 8. Čo odložiť bez neskoršej migrácie

| Odložiť | Čo to ušetrí | Prečo to nie je migrácia |
| --- | --- | --- |
| snapshoty na serveri (B6) | tabuľka, 3 správy, delenie na časti, predošlá verzia, S12, S13 | `druh = 2` je vyhradený, server neskôr len pridá tabuľku |
| obchod `fronta` (B8) | stav naviac, prešifrovanie | len miestna databáza |
| 30-dňové okno starej epochy (§5, bod 5) | výnimka na serveri, polovica R7 | pravidlo servera |
| výmena kľúča súkromného priestoru | `epocha` pre vlastníka; všetky zariadenia aj tak majú `koren` | pole epochy ostáva |
| tabuľky `odbery` a `budiky` | nič z nich netreba pred 31. 12. | pribudnú na serveri |
| rozhranie pre spoločné zariadenie | obrazovky a skúšky | rola existuje |
| nahrávanie príloh, ak nebude karta | R2, `PUT` a `GET` | v zariadení a v dokumente sú náhľady, `nahrate = nie` |
| e-mail pri 70 % limitu | – | už odložené |

**Neodkladať:** reťaz členstva, predpony podpisov, `ensureMergeable*`, odvodené Id, náhrobky s `por` a zmeny rozhrania. Každá z týchto vecí by bola neskôr migráciou na všetkých zariadeniach.

**Dátový model pre M1–M15** je po B4 a B5 dostatočný. Chýba len pole `tyzdenny_prehlad` v `NastaveniaUctu` (v 0001 je) a pri `uvarene` rozhodnutie, či sa dva razy v jeden deň počíta raz; ako množina dátumov raz.

## 9. Čo musí rozhodnúť používateľ

1. **Prílohy a karta:** uložiť v Cloudflare kartu alebo PayPal (R2, 30 MB na účet), alebo vydať 28. 12. bez nahrávania fotiek.
2. **Strop prvej vlny:** 300 **účtov** (ľudí), nie rodín. Kvóty v O6 s tým počítajú.
3. **Doména:** určiť ju pred vydaním natrvalo. Neskoršia zmena vymaže dáta na iPhonoch (O10).

## 10. Čo som neoveril

- správanie vo WebView2, Android WebView a Safari (všetko bežalo v Node 22);
- skutočné účtovanie riadkov v produkcii; čísla v O7 sú z miestneho simulátora;
- výkon Loro na starom telefóne;
- po koľkých sekundách Cloudflare zatvára tiché spojenie;
- väzbu `loro-prosemirror` a presun poznámky s editorom.

## Odpoveď autora

22. 12. 2026. Každý nález som posúdil samostatne; B4 som overil vlastnou skúškou s `loro-crdt` 1.21.2 (súbežný `getOrCreateContainer` stratil jeden obsah, zoznam ako hodnota stratil jeden alergén, `ensureMergeableMap` zachoval oboje, na existujúcom kontajneri zlyhal). Rozhranie po opravách prešlo `tsc` v prísnom režime.

| Nález | Výsledok | Kde je oprava | Test |
| --- | --- | --- | --- |
| B1 | prijaté | 0003 §5.2, §5.3, §5.5; rozhranie `prijmiQr(text, ocakavanyUcel)`, `potvrd({ kod, rola })`, `StavParovania` | P2–P6 |
| B2 | prijaté | 0003 §2.1, §4, §7.1; 0001 §2.3; 0002 §4.5 (`clenstvo`) | K10, R4, R5, R8, R9 |
| B3 | prijaté | 0003 §1, §7.3, §7.5; 0002 §4.1; 0001 §8 | P11, P12 |
| B4 | prijaté, overené vlastnou skúškou | 0001 §3 zásada 7, §5, §10 | S2, S21, R16 |
| B5 | prijaté | 0001 §3 zásada 6; 0003 §3 (semienko) | K4, S22, R18 |
| B6 | prijaté: snapshoty na serveri vynechané | 0002 §3, §6 | S12, S13 |
| B7 | prijaté; pridaný štvrtý dôvod `zavislost` | 0002 §4.3, §4.4 (`odlozene`, pravidlo miestneho snapshotu) | S9, S26, U3 |
| B8 | prijaté | 0002 §4.2 (`spinavy`, `odoslane`), obchod `fronta` zrušený | S24, S25, U1, U4 |
| B9 | prijaté | 0002 §4.4; rozhranie `uz_otvorene` | U8, U9 |
| B10 | prijaté | 0001 §1; 0002 §4.3, §4.5 (`odovzdaj_okruh`), §8.1; 0003 §5.5, §7.1 | R10 |
| B11 | prijaté **s úpravou**: namiesto prepisovania balíkov je jedna obálka = jeden dokument = jeden riadok. Server tak pozná dokument a okruh každého riadku, odmieta po obálkach a trvalé zmazanie je jeden `UPDATE`. Stojí to o niečo viac zapísaných riadkov (odhad v 0002 §10 je prepočítaný). | 0002 §3, §4.2, §4.5, §8.1, §8.2; 0001 §8 | S17–S20 |
| B12 a–g | prijaté | `rozhranie.ts` | preklad v prísnom režime so skúšobným modulom |
| O1 | prijaté | 0001 §3 zásady 4 a 5; 0002 §4.3 | S27, R17 |
| O2 | prijaté | 0003 §5.3; rozhranie `Ucet.pripojInam`, udalosť `ucet_zmeneny` | P14 |
| O3 | prijaté **čiastočne**: trvalý podpísaný výrok áno. Sedemdňovú lehotu pri rodine som nahradil jednoduchším pravidlom: rodinu možno zmazať, len keď v nej ostal jediný člen. Netreba časovač ani zrušenie a jeden člen ju nevie zmazať ostatným. | 0003 §7.5; 0002 §11 | R19, V8, R13 |
| O4 | prijaté | 0002 §4.3, §8.1 (stĺpec `stopa`), §11 | S15 |
| O5 | prijaté (A, B, C) | 0003 §4, §7.1; 0001 §10 | R12, R13, S20 |
| O6 | prijaté **s číslami koordinátora**: prílohy 30 MB na účet, strop 9 GB; zmeny 5 MB súkromný priestor + 10 MB na účet v rodine, strop 4,5 GB; 300 účtov | 0002 §9, §10 | V3 |
| O7 | prijaté; tabuľky budíkov a odberov odložené na 31. 12. | 0002 §8.1, §8.3 | V7 |
| O8 | prijaté | 0002 §4.1, §4.2, §5 | S16, V9 |
| O9 | prijaté | 0002 §9 | – (nastavenie Cloudflare) |
| O10 | prijaté | 0002 §4.4, §13 | V10 |
| O11 | prijaté | 0003 §8; 0002 §13 | V10, Z-9 |
| O12 | prijaté | 0001 §10; 0002 §4.4 | U10, R18 |
| O13 | prijaté | 0001 §3 zásada 5, §9 | S28 |
| O14 | prijaté | 0001 §3 zásada 6 | S23 |
| O15 | prijaté | 0003 §6, §7.3 | K6, Z-6 |
| O16 | prijaté: server používa WebCrypto | 0002 §2; 0003 §2 | K1 |
| O17 | prijaté | `testy-jadra.md` (stĺpec Nález) | – |
| N1 | prijaté ako obmedzenie; text opravený | 0003 §7.3, §10 | – |
| N2 | prijaté: podpis obálky nesie účel a priestor už teraz | 0002 §3; 0003 §2.1 | K10 |
| N3 | prijaté: zhutňovanie do leta 2027, upozornenie pri 80 % kvóty | 0002 §6, §10 | – |
| N4 | odložené na január podľa návrhu kontroly; zapísané ako vedomé obmedzenie | 0003 §7.3 | – |
| N5 | prijaté ako vedomé obmedzenie | 0003 §1 | – |
| §5 bod 5 | prijaté: žiadne okno pre starú epochu | 0002 §4.5; 0003 §7.1 | R7 |
| §8 | prijaté: bez výmeny kľúča súkromného priestoru, bez fronty, bez snapshotov | 0003 §3; 0002 | – |
| audity `@noble` | prijaté: veta opravená | 0003 §2 | K1 |
| `tyzdenny_prehlad`, `uvarene` | prijaté | rozhranie `NastaveniaUctu`; 0001 §5 | – |

**Prílohy bez R2:** server má prepínač `PRILOHY`; pri vypnutom ostáva originál len v zariadení, kde vznikol, a ostatné ukážu náhľad (0001 §9, 0002 §8.4, rozhranie `Priloha.originalTu`, `StavSynchronizacie.prilohyNaServeri`, test V5). Návrh kontroly ukladať fotky do objektu `Priestor` som nepoužil: delili by sa o 5 GB so zmenami.

**Mimo týchto súborov:** `nahrada.ts` (jadro v pamäti pre moduly) má byť prvou úlohou 23. 12.; súhlasím, ale je to implementácia, nie návrh.

### Druhé kolo – doplnené riadky

Všetkých deväť pravidiel aj spresnenia sú prijaté bez výhrad; stav dokumentov je „prijaté 22. 12. 2026 po nezávislej kontrole“.

| Nález | Výsledok | Kde je oprava | Test |
| --- | --- | --- | --- |
| P1 | prijaté | 0002 §4.2, §4.3, §4.5, §11; 0003 §7.1 | S29, S30, V12 |
| P2 | prijaté; doplnená voľba `bezZlucenia` (pripojiť sa bez kopírovania) | 0003 §5.2 bod 3, §5.3; komentáre a `potvrd` v rozhraní | P2, P15 |
| P3 | prijaté | 0001 §8, §10; 0002 §4.2, §4.4 (`nahrobok`, `hned_caka`) | S31 |
| P4 | prijaté | 0002 §4.2, §4.3, §8.1; 0001 §9 | S32 |
| P5 | prijaté | 0001 §3 zásada 7.5 | S33 |
| P6 | prijaté | 0001 §3 zásada 5, §8; 0003 §5.3 | P16, S34, S17 |
| P7 | prijaté | 0002 §4.1 (`chybaju_kluce`); 0003 §7.1 | R20 |
| P8 | prijaté | 0002 §4.3, §4.4 | S35 |
| P9 | prijaté | 0002 §4.5 | R21 |
| spresnenia | prijaté: kvóta zmien a mazanie (0002 §9), `nacitane()` (rozhranie, U11), dve vetvy reťaze (0003 §4), výrok o zmazaní rodiny (0003 §7.5), `pomalsie` (0002 §4.1, §9, V11), jeden `transactionSync` (0002 §4.5) | | |

## Druhé kolo

22. 12. 2026. Overoval som len to, či opravy uzatvárajú scenáre B1–B12 a či nevniesli novú chybu. Návrh som neupravoval.

**Moduly môžu začať hneď.** Rozhranie sa preloží v prísnom režime a pre pravidlá nižšie sa v ňom menia len komentáre. **Jadro (šifrovanie, synchronizácia, server) po doplnení deviatich pravidiel P1–P9.** Každé má jednu až tri vety a stavbu návrhu nemení. Tretie kolo netreba; stačí skontrolovať, že pravidlá a ich testy sú v dokumentoch.

Dve z chýb pochádzajú z mojich odporúčaní v prvom kole: pri zrušení okna pre starú epochu som nedoplnil P1 a kontrolný kód som navrhol bez záväzku (P2).

| Nález | Stav | Prečo |
| --- | --- | --- |
| B1 | **neuzavreté** | Scenáre A a C sú uzavreté. Zariadenie s existujúcim účtom však pri pripojení k cudziemu účtu odovzdá všetky dáta jedným ťuknutím (P2). |
| B2 | **neuzavreté** | Roly sú uzavreté: starý záznam, cudzia rodina aj dvaja hlavní naraz. Odobratý člen spojený so serverom sa však k novému obsahu dostane inak, cez starú epochu (P1). |
| B3 | uzavreté | Každé miestne mazanie potrebuje dôkaz, ktorý server nevyrobí. |
| B4 | uzavreté, nová chyba | Straty pri súbehu sú preč. Zmazaný kľúč mergeable mapy sa však pri novom založení vráti aj so starými poľami (P5). |
| B5 | uzavreté, nová chyba | Obe zariadenia založia ten istý dokument. Chýba, čo s odvodeným dokumentom pri kopírovaní medzi účtami (P6). |
| B6 | uzavreté | Veľká zmena ide bežným radom, snapshoty na serveri nie sú. |
| B7 | uzavreté, medzera | Čakajúce zmeny prežijú snapshot aj pád. Poškodená obálka však môže zastaviť celý rad (P8). |
| B8 | **neuzavreté** | Pre zmeny áno. Náhrobok sa z `odoslane` nedá odvodiť a nikde sa neukladá, takže po páde neodíde (P3). |
| B9 | uzavreté | Jeden zámok, `add`, náhodné PeerID. |
| B10 | uzavreté, medzera | Vlastný rad a všetky epochy scenár riešia. Člen bez balíka kľúča však môže čakať navždy (P7). |
| B11 | **neuzavreté** | Scenáre A, B, C sú uzavreté. Server sa však nedozvie, ktoré prílohy zmazať (P4), a poradie náhrobkov sa môže rozísť so stavom dokumentu (P3). |
| B12 | uzavreté | Body a) až g) sú v rozhraní a prešli prekladom. |

### Čo treba doplniť pred kódom jadra

**P1. Server vie klienta vrátiť na starý kľúč** (0002 §4.2, §4.5, §11; 0003 §7.1).
*Scenár:* Cyrila odobrali, platí epocha 1. Server ovládaný útočníkom ohlási vo `vitaj` epochu 0. Klient podľa textu šifruje „aktuálnym kľúčom“, o ktorom sa „dozvie z `vitaj`“, a Cyril nový obsah prečíta. Pravidlo, ktoré by to zakázalo, v návrhu nie je.
*Doplniť:*
> Klient šifruje **vždy najvyššou epochou, ku ktorej má overený balík**. Ak server hlási nižšiu, nič neodošle. Zariadenie hlavného účtu chýbajúce epochy a záznamy reťaze nahrá znova, ostatní čakajú. Po strate servera je epocha okruhu neurčená, kým ju nenastaví hlavný účet.
>
> Epocha v rade okruhu nikdy neklesá. Obálku s nižšou epochou, než mala niektorá predošlá v rade, klient nepoužije.

Druhá veta zároveň z veľkej časti uzatvára N2: odobratý člen so serverom už nevloží obsah ani náhrobok `hned` klientom, ktorí novšiu epochu videli.

**P2. Párovanie: opisovať musí každý, kto odovzdáva dáta** (0003 §5.2, §5.3).
*Scenár:* Obeť má v telefóne účet s poznámkami. Na obrazovke „Pripojiť toto zariadenie“ nasníma cudzí QR a potvrdí. Je prijímajúca strana, takže nič neopisuje. Oprava O2 potom skopíruje všetky jej poznámky do útočníkovho účtu.
*Doplniť:*
> Z HKDF sa vezme 12 číslic. Prvých 6 ukáže prijímajúca strana, druhých 6 odovzdávajúca. **Prijímajúca strana, ktorej doterajšie dáta sa majú skopírovať, opíše druhých 6**; bez nich sa nekopíruje nič. Rolu (odovzdáva, prijíma) určuje obrazovka; ak obe strany ohlásia rovnakú, párovanie skončí `neplatne`.
>
> Prvá správa snímajúceho nesie `SHA-256(r_s)`, ukazujúci odpovie s `r_u`, až potom snímajúci odhalí `r_s`. Kód sa počíta aj z `r_s` a `r_u`.

Záväzok `r_s` je potrebný pre útočníka, ktorý QR odfotil **a** ovláda server. *Overené:* bez záväzku našiel správu s rovnakým kódom za 45 sekúnd v jednom vlákne, párovanie trvá 5 minút. Typ `StavParovania` stav s kódom aj opisovaním naraz dovoľuje, upraviť treba len komentár.

**P3. Náhrobok sa stratí alebo zmaže živý dokument** (0001 §8, 0002 §4.2, §4.4).
*Scenár A:* Používateľ zvolí `zmazVsetko` pri zdravotných údajoch a zavrie aplikáciu. Náhrobok neodišiel a po štarte ho nič nepošle. Údaje ostanú všade, hoci aplikácia ohlásila zmazanie.
*Scenár B:* Cyril offline zmaže zoznam. Anna ho zmaže tiež a Boris obnoví. Cyrilov náhrobok príde posledný. *Overené:* podľa Loro je zoznam živý, ale posledný v rade je náhrobok. Rodina ho 30 dní používa a potom ho server vyprázdni.
*Doplniť:*
> V `dokumenty` je pole `nahrobok` (posledný druh 3 alebo 4 v rade) a `hned_caka`. Náhrobok sa **odvodzuje od stavu**: po dočítaní radu klient porovná `hlavicka.zmazane` s posledným náhrobkom a pri rozpore pošle druh 3 alebo 4. Dokument, ktorý po spojení `zmazane` nemá, klient nikdy trvalo nezmaže. Pri `hned` ostane v `dokumenty` prázdny riadok s `hned_caka`, kým server náhrobok nepotvrdí.

**P4. Server nevie, ktoré prílohy zmazať, a prázdny riadok nemá tvar** (0002 §3, §4.2, §4.3, §8.2).
*Scenár:* Zoznam `prilohy` je v šifrovanom texte náhrobku. Fotky zmazaných poznámok ostanú v R2 natrvalo a kvóta sa neuvoľní. Po `UPDATE … data = NULL` navyše nie je určené, čo server za riadok pošle; klient, ktorý počíta `por` z poradia, sa posunie o jeden.
*Doplniť:*
> `posli` nesie pri druhu 3 v hlavičke správy `prilohy: { dok: [Id] }`; server ich uloží do `nahrobky.prilohy`. Vyprázdnený riadok sa v `zmeny` posiela ako obálka nulovej dĺžky, takže `por = od + poradie` platí vždy.

**P5. Zmazané jedlo sa vráti so starými poľami** (0001 §3 zásada 7).
*Scenár:* Obed 28. 12. varil Peter a je hotový. Používateľ ho odstráni a zadá iný recept. *Overené:* `ensureMergeableMap` vráti pôvodný obsah, nový obed má starú poznámku aj „hotovo: Peter“. Rovnako `zmazClena` pri zdravotných údajoch.
*Doplniť:*
> Kľúč mergeable mapy sa nemaže; odstránenie vyprázdni polia a zapíše `zmazane`. Nové založenie zapíše **všetky** známe polia, nezadané ako prázdne.

**P6. Kopírovanie odvodených dokumentov a návrat zmazaných zdravotných údajov** (0001 §8, 0003 §5.3).
*Scenár A:* Pri zlúčení účtov sa „skopírujú dokumenty“. `pripomienky` majú v cieli iné odvodené Id a dokument tam už je. Podľa textu vznikne druhý (návrat B5) alebo sa cieľ prepíše.
*Scenár B:* Mama zmaže zdravotné údaje. Otcov offline telefón má v dokumente neodoslanú zmenu, uloží preto „novú kópiu“ a všetko zmazané sa vráti.
*Scenár C:* Kópia vzniká len pre zmeny „mladšie ako náhrobok“. Úprava spred zmazania, ktorú nikto nevidel, alebo telefón s oneskorenými hodinami prídu o zmenu potichu.
*Doplniť:*
> Dokument s odvodeným Id sa medzi priestormi nekopíruje; jeho záznamy sa vložia do dokumentu rovnakého druhu v cieli. `ucet` sa nekopíruje nikdy. Kópia po trvalom zmazaní vznikne pri **každej** neodoslanej zmene bez ohľadu na hodiny. Pri náhrobku `hned` nevznikne nikdy.

**P7. Člen bez kľúča čaká navždy** (0003 §5.5, §7.1).
*Scenár:* Hlavný účet zapíše nového člena do reťaze a aplikácia spadne pred odovzdaním kľúčov. Alebo Boris vymení kľúč tesne predtým, ako Anna pridá Danu, a Annin telefón o novej epoche nevie. Dokončenie po páde sleduje len odobratia, takže Dana vidí „Čaká sa na kľúč“ bez konca.
*Doplniť:*
> Server vo `vitaj` pošle hlavnému účtu zoznam dvojíc (člen, okruh), ktorým chýba balík niektorej epochy. Jeho zariadenie ich overí podľa reťaze a doplní cez `odovzdaj_okruh`. To isté spraví po každom `pridaj`.

**P8. Jedna poškodená obálka zastaví rad** (0002 §4.3).
*Scenár:* Upravená aplikácia dieťaťa pošle obálku s platným podpisom a náhodným šifrotextom. Server ju prijme. Dôvody v `odlozene` ju nepokrývajú, takže klient na nej môže zlyhávať pri každom spojení a ďalej sa nedostane nikto z rodiny.
*Doplniť:*
> Obálka, ktorú známy kľúč neotvorí alebo ktorú Loro odmietne, ide do `odlozene` s dôvodom `poskodena`; kurzor sa posunie a čítanie pokračuje.

**P9. Otvorené spojenie si pamätá starú rolu** (0002 §4.5, §8.2).
*Scenár:* Rola je v prílohe spojenia. Pôvodná správa `clen_odober` spojenia zatvárala, nová `clenstvo` to už neuvádza. Odobratý člen s otvorenou aplikáciou dostáva obálky ďalej a do výmeny kľúča ich aj prečíta.
*Doplniť:*
> Po zázname, ktorý odoberá alebo mení rolu, server zavrie všetky spojenia tej identity.

### Spresniť, začiatok to nebrzdí

- **Mazanie malých dokumentov miesto neuvoľní.** *Zmerané:* po `UPDATE` na polovici riadkov s obálkami do 4 kB sa `databaseSize` nezmenil a ani ďalšie vklady miesto nevyužili. Pri obálkach 40 kB a 600 kB klesol takmer na polovicu. Vetu v 0002 §9 opraviť a pri plnej kvóte zmien neradiť mazanie poznámok. Skutočné riešenie je zhutňovanie.
- **`nacitane()`:** `subscribe` má zavolať príjemcu aj pri prechode na „načítané“, keď je hodnota stále prázdna. Inak nový používateľ uvidí „Načítava sa“ bez konca.
- **Dve vetvy reťaze (0003 §4):** tvrdenie, že druhá vetva nevznikne bez spolupráce hlavného účtu, neplatí pri dvoch hlavných naraz; obaja podpíšu záznam `n` a server ukáže každému iný. Ochrana drží, lebo balíky kľúčov nesú odtlačok záznamu. Opraviť len text.
- **`zmazany_priestor` pri rodine:** výrok platí, len ak ho podpísal hlavný účet, ktorý je podľa hlavy reťaze jediným členom. „Zakladateľ“ z textu vypustiť, mohol byť dávno odobratý.
- **Limit 120 obálok za minútu:** zlúčenie účtu s 300 poznámkami ho prekročí. Treba chybu `pomalsie { skus_po }`, po ktorej klient počká.

### Čo v druhom kole obstálo

- **Jedna obálka = jeden riadok:** *zmerané* 1 zapísaný riadok pri vklade do `zmeny_x`, `kluce` aj `nahrobky`.
- **Trvalé zmazanie jedným `UPDATE`:** 1 zápis na vyprázdnenú obálku, bez indexu prečíta celý rad (2 000 riadkov). Pri limite 5 miliónov čítaní je to v poriadku. Stĺpec `stopa` ostáva, takže kontrola generácie funguje ďalej.
- **Odhad zápisov:** 65 riadkov na účet denne je skôr nízky odhad, veľký nákup a písanie dajú 100 až 200. Aj 200 riadkov pri 300 účtoch je 60 000, teda pod limitom.
- **Kvóty (O6):** 300 × 15 MB = 4,5 GB a 300 × 30 MB = 9 GB súhlasia so stropmi.
- **O3:** pravidlo jediného člena je jednoduchšie než moja lehota a scenár uzatvára.
- **`Pripomienka.ciel`** ako jedno pole je správne, druh a Id sa pri súbehu nerozdelia.
- **Súbeh overovania podpisu a zmeny epochy na serveri:** v miestnom simulátore sa zápis neprekrížil. Produkciu som neoveril; kontrola epochy, pridelenie `por` a zápis majú byť v jednom `transactionSync`.

### Testy k pravidlám

- P1: `vitaj` s nižšou epochou; obálka starej epochy po novšej v rade.
- P2: zariadenie s účtom potvrdí bez opísania; obe strany ohlásia rovnakú rolu.
- P3: ukončenie hneď po `zmazVsetko`; poradie zmaž, obnov, oneskorený náhrobok.
- P4: po 31 dňoch nie je príloha v R2; nové zariadenie číta rad s vyprázdnenými riadkami.
- P5: zmaž jedlo a založ iné v tom istom okne.
- P6: zlúčenie účtov, keď oba majú pripomienky; `hned` proti neodoslanej zmene.
- P7: pád medzi `pridaj` a odovzdaním kľúčov.
- P8: platne podpísaná obálka s náhodným obsahom, za ňou platná.
- P9: odobratý člen s otvoreným spojením.
