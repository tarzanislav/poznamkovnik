# 0001 – Dátový model

- Stav: **prijaté 22. 12. 2026 po nezávislej kontrole** (`docs/kontroly/2026-12-22-navrh-jadra.md`, dve kolá)
- Súvisí: 0002 (synchronizácia a server), 0003 (šifrovanie a párovanie), `packages/jadro/src/rozhranie.ts`
- Zmeny z posudku: Z1–Z6, Z9, Z11, Z12, Z22, Z61; nálezy kontroly B2, B4, B5, B11, O1, O12–O14

Pravidlo celého návrhu: **čo by sa neskôr dalo zmeniť len migráciou na všetkých zariadeniach, je tu už teraz; všetko ostatné je odložené.**

## 1. Pojmy

| Pojem | Význam |
| --- | --- |
| Účet | jeden človek; má koreňové tajomstvo a z neho odvodenú identitu (0003) |
| Zariadenie | jedna inštalácia aplikácie; patrí účtu, alebo je to spoločné zariadenie rodiny |
| Priestor | jednotka zdieľania a prístupu na serveri |
| Okruh | komu je dokument v priestore určený; každý okruh má vlastný kľúč, vlastné semienko a **vlastný rad zmien** na serveri |
| Dokument | jeden dokument Loro; jednotka načítania, šifrovania a mazania |
| Záznam | jedna položka v dokumente (pripomienka, výdavok…) |

## 2. Priestory, okruhy, členovia

### 2.1 Druhy priestorov

| Druh (`druh`) | Kto je členom | Okruhy | Kedy vznikne |
| --- | --- | --- | --- |
| `sukromny` | jeden účet (všetky jeho zariadenia) | `vsetci` | pri prvom spustení, bez otázok |
| `rodina` | účty členov + spoločné zariadenia | `vsetci`, `dospeli` | „Založiť rodinu“ alebo vstup QR kódom |
| `zoznam` | účty pozvaných (hostia) | `vsetci` | **odložené**, druh je len vyhradený |

„Len dospelí“ je okruh `dospeli` v priestore `rodina`, nie samostatný priestor: jeden zoznam členov, jedno spojenie. Okruh má vlastný rad zmien (0002 §4), takže kto ho získa neskôr, dočíta si ho od začiatku.

Účet je vo vlne 1 najviac v jednej rodine.

### 2.2 Roly

| Rola | Kľúče okruhov | Poznámka |
| --- | --- | --- |
| `hlavny` | `vsetci`, `dospeli` | pridáva a odoberá členov, mení roly, vymieňa kľúče. **Posledný hlavný účet nemôže odísť ani si znížiť rolu.** |
| `dospely` | `vsetci`, `dospeli` | |
| `dieta` | `vsetci` | okruh `dospeli` mu server neposiela a kľúč nikdy nedostane |
| `zariadenie` | `vsetci` | spoločný tablet; nemá súkromný priestor |
| `host` | – | vyhradené |

Obmedzenia roly `dieta` nad rámec kľúča (nemazať zoznamy, nepozývať) vynucuje len aplikácia.

### 2.3 Členstvo a roly: reťaz, nie dokument

Kto je členom, s akou rolou a s akou kartou, **nie je v žiadnom dokumente Loro**. Určuje to **reťaz členstva**: číslovaný rad podpísaných záznamov, ktorý radí server a overuje každý klient (0003 §4). Dôvod: v dokumente, ktorý smie meniť každý člen, sa starý podpísaný záznam dá vrátiť späť (nález B2).

- **Id člena** = prvých 16 bajtov `SHA-256("pn1-clen" | identita_pk)` ako text hex. Je rovnaké vo všetkých priestoroch účtu.
- Dokument `clenovia` (okruh `vsetci`) drží len to, čo nie je bezpečnostné: mapa Id člena → `{ meno, farba, zviera }` a `nazov` rodiny. Meno môže prepísať ktorýkoľvek člen; je to kozmetika.
- `zviera` (nepovinné, od 0.7.0) je Id obrázka, ktorý má člen pri mene namiesto začiatočného písmena. **Povedal vlastník** 31. 12. 2026: každý si vyberie svoje. Obrazovka ho dovolí meniť tomu, kto smie zmeniť aj meno. Obrázok je len ozdoba, meno je vždy napísané. „Žiadne“ pole vyprázdni. Je len v rodine, nie v profile účtu: kto prejde do inej rodiny, vyberie si znova.
  - Verzia 0.5.0 pole nečíta, ukazuje písmeno a pri zmene mena či farby zapisuje len `meno` a `farba`, takže ho nestratí. Overené 31. 12. 2026 s jej skutočným kódom v jednej rodine s novým.
  - Id, ktoré verzia nepozná, sa ukáže ako písmeno a v dátach ostane. O obrázku rozhoduje jedno miesto, `app/src/lib/zvierata.ts`: `clen-<id>.webp`, kým nie je, podobný symbol, inak písmeno.

### 2.4 Zariadenia

Dokument `ucet`, kolekcia `zariadenia` (kľúč = Id zariadenia): `nazov`, `platforma`, `osvedcenie`, `pridane` a pre upozornenia do zavretej aplikácie `odber` a `odozvy` (0009 B1 a B7; každé je jedna nedeliteľná hodnota, chýbajúce = vypnuté). Blokovanie zariadenia je podpísaný výrok na serveri (0003 §7.3), nie pole v dokumente. Čas posledného spojenia pozná len server.

## 3. Dokumenty Loro

Na sieti má dokument 16-bajtové `id` bez významu. Druh dokumentu je v zašifrovanom obsahu (`meta.druh`).

Každý dokument má koreňovú mapu `meta`: `druh`, `schema` (klient ju nikdy neznižuje), `citatel_min` (§7).

| Druh dokumentu | Id | Obsah | Okruh v rodine | Modul |
| --- | --- | --- | --- | --- |
| `ucet` | odvodené | profil, nastavenia účtu, `zariadenia`, `klucenka`, moduly, úvody | len súkromný priestor | M1, M10 |
| `clenovia` | odvodené | mená a farby členov, názov rodiny | vsetci | M1 |
| `zosity` | odvodené | zošity a štítky | vsetci | M2 |
| `poznamka` | náhodné | hlavička a telo jednej poznámky | podľa poznámky | M2 |
| `fotka` | odvodené (`<Id poznámky alebo receptu>\|<Id fotky>`) | čitateľná zmenšená fotka z jednej poznámky (0017) alebo receptu (0021) | podľa poznámky alebo receptu | M2, M13 |
| `zoznam` | náhodné; predvolený zoznam odvodené | hlavička a položky jedného zoznamu | vsetci | M5 |
| `nakup` | odvodené | vlastné kategórie, obchody, pamäť položiek | vsetci | M5 |
| `pripomienky` | odvodené, pre každý okruh jeden | pripomienky | vsetci / dospeli | M7 |
| `terminy` | odvodené, pre každý okruh jeden | termíny Strážcu | vsetci / dospeli | M7 |
| `ludia` | odvodené | osoby, príležitosti, darčeky, plány | (vo vlne 1 len súkromný) | M8 |
| `napady` | odvodené | nápady | (len súkromný) | M9 |
| `nastenka` | odvodené | nástenky a kartičky | `vsetci` | M16 |
| `zahrada` | odvodené | rastlinky členov a ozdoby (0030) | `vsetci` | M17 |
| `zahrada-kvapky` | odvodené, rozlíšenie = štvrťrok (`2027-1`) | vyliate kvapky | `vsetci` | M17 |
| `recept` | náhodné | jeden vlastný recept | vsetci | M13 |
| `kuchyna` | odvodené | hodnotenia, história varenia | vsetci | M13 |
| `jedalnicek` | odvodené, rozlíšenie = rok | týždne a jedlá | vsetci | M13 |
| `zdravie` | odvodené, s číslom vydania | obmedzenia členov (§10) | dospeli | M13 |
| `rozpocet-zaklad` | odvodené (= Id rozpočtu); v priestore je jeden (0013) | mena, začiatok mesiaca, kategórie, pravidelné platby | dospeli (alebo súkromný) | M14 |
| `rozpocet` | odvodené, rozlíšenie = `<Id rozpočtu>\|<rok>` | transakcie roka | ako základ | M14 |

### Zásady

1. **Jeden dokument = jedna vec, ktorá sa načíta, zdieľa alebo zmaže naraz.** Načíta sa, až keď ho niekto potrebuje.
2. **Kolekcia = mapa s kľúčom `id` záznamu a hodnotou mapa polí.** Súbežná úprava dvoch polí sa spojí; pri tom istom poli vyhrá neskoršia zmena podľa Loro.
3. **Do dokumentu nepatrí nič, čo sa mení samo** (§6).
4. **Okruh dokumentu je pevný od jeho vzniku.** Obálku pre známy dokument, ktorá príde iným okruhom, klient zahodí (O1).
5. **Presun medzi priestormi alebo okruhmi je kópia a zmazanie** (`presun()` v rozhraní). Dokument s náhodným Id sa skopíruje ako nový dokument. **Dokument s odvodeným Id sa nekopíruje**: jeho záznamy sa vložia (s pôvodnými `id`) do dokumentu rovnakého druhu v cieli. Dokument `ucet` sa nekopíruje nikdy (P6). Prílohy jadro stiahne, zašifruje novým kľúčom a nahrá do cieľa; pôvodný dokument dostane náhrobok **až po nahratí všetkých príloh** (O13). Odkaz `presunute_do` sa do pôvodného dokumentu zapíše, len ak cieľ vidia všetci, čo vidia zdroj (O1). **Kopíruje sa súčasný stav, nie história**: text, ktorý človek z poznámky pred presunom zmazal, sa do cieľa nedostane. Predvolený nákupný zoznam sa nedá zmazať ani presunúť ako dokument; pri presune prejdú jeho položky do predvoleného zoznamu cieľa.
6. **Odvodené Id** (B5). Dokument, ktorý má byť v okruhu jediný, má
   `id = prvých 16 bajtov HMAC-SHA-256(semienko okruhu, "pn1-dok" | druh | rozlíšenie | vydanie)`.
   Dve zariadenia offline tak založia **ten istý** dokument a Loro ho spojí.
   - `semienko` súkromného priestoru = `HKDF(koren, "pn1-semienko")`. V rodine je náhodné, osobitné pre každý okruh, vznikne pri založení rodiny, odovzdáva sa spolu s kľúčom okruhu a pri výmene kľúča sa nemení.
   - `rozlíšenie`: prázdne; rok (`2027`); alebo Id rozpočtu a rok.
   - `vydanie` je 0. Zvýši sa o 1, keď má dokument trvalý náhrobok (`zdravie` po `zmazVsetko`); klient použije najnižšie vydanie bez náhrobku.
   - **Rok jedálnička je rok pondelka týždňa.** Rok transakcie je rok jej `datum`; pri oprave dátumu cez prelom roka jadro záznam zapíše s rovnakým `id` do dokumentu nového roka a v pôvodnom ho zmaže (O14). Rovnako jedlo pri zmene týždňa cez prelom roka.
7. **Ako sa ukladá zložený údaj** (B4; overené vlastnou skúškou s `loro-crdt` 1.21.2: pri súbežnom `getOrCreateContainer` pod rovnakým kľúčom ostal len jeden z dvoch obsahov, pri zozname uloženom ako hodnota jeden z dvoch zoznamov; s `ensureMergeableMap` ostalo oboje):
   1. Vnorený kontajner pod kľúčom mapy sa zakladá **výhradne** cez `ensureMergeableMap` / `ensureMergeableMovableList`. `setContainer` a `getOrCreateContainer` zakáže lint. Na už existujúcom obyčajnom kontajneri `ensureMergeable*` zlyhá, preto to platí od prvého riadku kódu.
   2. **Množina** je mapa `prvok → true`; odobratie zapíše `false`. Platí pre: `stitky`, `prilohy`, `alergeny`, `diety`, `predvolby`, `zakazane`, `uvarene`, `pre`, `jedla_dna`, `meniny_rucne`, `stitky` receptu.
   3. **Zoznam s poradím** je `LoroMovableList` máp s `id`; mení sa po prvkoch, nikdy sa nenahrádza celý (položky zoznamu, suroviny a kroky receptu).
   4. **Mapa záznamov** s kľúčom, ktorý nie je náhodný (týždeň, Id receptu, Id člena, názov položky, Id osoby v pláne), je mergeable mapa; jej hodnoty tiež.
   5. **Kľúč mergeable mapy sa nikdy nemaže** (P5; inak sa pri novom založení vráti starý obsah). Odstránenie záznamu vyprázdni všetky jeho polia a zapíše `zmazane`. Nové založenie pod tým istým kľúčom zapíše **všetky** známe polia (nezadané ako prázdne, množiny s každým prvkom na `false`) a zruší `zmazane`. Platí pre jedlo v jedálničku, `kuchyna.recepty`, `nakup.pamat`, `zdravie.obmedzenia` (`zmazClena`), `ludia.plany.osoby`.
   6. **Nedeliteľná hodnota** je jeden kľúč s celou hodnotou naraz: `termin` (dátum, čas, pásmo), suma s menou (`{ suma, mena }`), množstvo s jednotkou, `tiche_hodiny`, `predstihy`, `kroky_dni`, `poradie_kategorii`. Inak by sa spojil dátum od jedného a čas od druhého.

   Rozhranie vracia modulom obyčajné polia; prevod robí jadro.

## 4. Spoločné polia

### 4.1 Každý záznam

| Pole | Typ | Význam |
| --- | --- | --- |
| `id` | Id | UUIDv7 ako text |
| `vytvorene`, `upravene` | čas (ms UTC) | hodiny zariadenia; len na zobrazenie a triedenie |
| `vytvoril` | Id člena | |
| `zmazane` | čas alebo nič | v koši od… (§8) |

### 4.2 Pridelenie (Z4, Z61)

Majú ho: pripomienka, termín, hlavička zoznamu, jedlo v jedálničku.

| Pole | Význam |
| --- | --- |
| `komu` | Id člena alebo nič |
| `pridelil`, `pridelene` | kto a kedy |
| `videne` | zapíše zariadenie prideleného člena pri prvom zobrazení |
| `prijate` | nedeliteľné `{ kto, kedy }`: ten, komu vec patrí, ťukol „Beriem“ (zatiaľ pripomienka a termín; pribudlo 23. 12. 2026) |
| `hotovo_kto`, `hotovo_kedy` | kto označil ako hotové |

Zmena `komu` vynuluje `videne` a `prijate`. Pri súbehu môže v dátach ostať údaj o predošlom človeku, preto `videne` platí, len keď nie je staršie než `pridelene`, a `prijate`, len keď navyše `kto` = `komu`.

### 4.3 Typy hodnôt

čas = ms UTC; dátum = `RRRR-MM-DD`; deň v roku = `MM-DD`; miestny termín = `{ datum, cas?, pasmo }`; peniaze = celé centy + mena; množstvo = text s bodkou (`"1.5"`); opakovanie = RRULE, presne tieto časti: `FREQ` (`DAILY`, `WEEKLY`, `MONTHLY`, `YEARLY`), `INTERVAL`, `BYDAY` (pri týždni dni, pri mesiaci a roku s poradím 1 až 5 alebo -1), `BYMONTHDAY` (1 až 31, -1), `BYMONTH` (len pri roku), `UNTIL` (dátum vrátane alebo okamih v UTC), `COUNT`. Pravidlo, ktoré verzia nepozná, ukáže ako opakované, upozorní na uložený termín a nikdy ho neprepíše ani neposunie.

## 5. Záznamy podľa modulov

Všetky záznamy majú polia z §4.1. „P“ = polia Pridelenia. „{…}“ za názvom poľa = množina podľa zásady 7.2.

### M2 Poznámky

- `zosity.zosity`: `nazov`, `farba`, `ikona`, `poradie` (zlomkový index), `archivovany`
- **Predvolený zošit** je jediný, Domov (rozhodol vlastník 23. 12. 2026; zošit „Rodina“ zvádzal k tomu, že ho rodina vidí). Zakladá ho jadro samo s **pevným Id** `zosit-domov` (mergeable mapa, zásada 7.5). Ďalšie si človek pridá sám. Prázdny `nazov` znamená preložený predvolený názov podľa Id, takže slovenské a české zariadenie si neprepisujú text. Po spojení účtov je preto len raz (R3).
- `zosity.stitky`: `nazov`, `farba`
- dokument `poznamka`: mapa `hlavicka` { `nazov`, `zosit`, `stitky` {…}, `pripnuta`, `farba`, `zdroj`, `archivovana`, `prilohy` {…}, `odkazy` {Id → `adresa`, `nazov`, `symbol`, `farba`, `poradie`, `zmazane`} (0024), `zmazane`, `presunute_do` }, mapa `prilohy_info` (§9) a mapa `telo`
- **Telo poznámky** (trvalý formát; tvar určuje väzba editora `loro-prosemirror`, overené 22. 12. 2026 v prehliadači): uzol je `LoroMap { nodeName, attributes: LoroMap, children: LoroList }`. Koreň má `nodeName` `telo` a jeho `children` je **plochý** zoznam blokov, bez vnárania:
  - `odsek` {}, `nadpis` { `uroven`: 1 alebo 2 }, `bod` { `odsadenie`: 0–4 }, `cislo` { `odsadenie`: 0–4 }, `uloha` { `odsadenie`: 0–4, `hotovo`: áno/nie };
  - `children` bloku nesie `LoroText`; prázdny blok ho nemá. Ak do prázdneho bloku začnú naraz písať dve zariadenia, ostanú v ňom dva texty a zobrazia sa za sebou;
  - značky textu `tucne` a `kurziva`, hodnota `{}`, `expand: after`.
  - Telo vždy založí jadro pri vzniku poznámky (aspoň jeden `odsek`), editor nikdy. Nový druh bloku sa smie len pridať; editor pri neznámom druhu otvorí poznámku len na čítanie.
  - Vedomé obmedzenie väzby: zmena druhu bloku (odsek na nadpis) nahradí celý blok. Text, ktorý v tej chvíli píše do toho istého bloku iné zariadenie offline, sa stratí.

### M5 Nákupné zoznamy

- dokument `zoznam`: `hlavicka` { `nazov`, `triedenie`, `obchod`, `zmazane`, **P** }, `polozky` (`LoroMovableList` máp): `id`, `nazov`, `mnozstvo` (nedeliteľné `{ pocet, jednotka, rucne }`; `rucne` je časť od človeka, 0012), `poznamka`, `kategoria`, `odskrtnute`, `odskrtol`, `odskrtnute_kedy`, `beriem`, `pridal`, `recept`, `priloha`, `z_receptov` {Id receptu → nedeliteľné `{ pocet, jednotka }`} (0012)
- **Predvolený nákupný zoznam** je dokument `zoznam` s **odvodeným Id** (zásada 6, rozlíšenie `predvoleny`) a prázdnym `nazov` (= preložené „Nákup“). Zakladá ho jadro, nie modul; pri spojení účtov sa jeho položky vložia do predvoleného zoznamu cieľa (R3). Ostatné zoznamy majú náhodné Id.
- `nakup.kategorie` (len vlastné): `nazov`, `ikona`, `poradie`
- `nakup.obchody`: `nazov`, `retazec`, `mesto`, `poradie_kategorii` (nedeliteľné)
- `nakup.pamat` (mergeable mapa, kľúč = normalizovaný názov): `kategoria`, `mnozstvo`. Zapisuje sa len pri ručnom preradení.

### M7 Pripomienky a Strážca termínov

- `pripomienky.pripomienky`: `nazov`, `termin` (nedeliteľné), `cely_den`, `opakovanie`, `predstihy` (nedeliteľné), `stupnovanie`, `stav`, `odlozene_do`, `ciel` (nedeliteľné `{ druh, id }`), `posunute_na` (mapa výskyt → `true` pri „Hotovo“, `false` pri dátume, ktorý napísal človek), `zmena_datumu` (nedeliteľné `{ kto?, kedy }`), **P**
- `terminy.terminy`: `kategoria`, `nazov`, `do`, `miesto`, `vziat`, `preco`, `opakovat_po_mesiacoch`, `poznamka_id`, `vybavenia` (mapa Id → `{ kedy, kto }`), `posunute_na`, `zmena_datumu`, **P**. Vybavenie pridáva **len** operácia `hotovo()`; cez `uprav` sa `vybavenia` meniť nedajú (R4), takže dve súbežné „Vybavené“ ostanú obe.

„Hotovo“ pri opakovanej pripomienke posunie `termin` na najbližší výskyt, ktorý ešte len bude, a vynuluje `hotovo_*`, `videne`, `prijate`, `odlozene_do` jednou transakciou. `termin` je tým nový začiatok pravidla, preto sa z `COUNT` odráta, čo už bolo.

Čo platí, keď dvaja zmenia tú istú vec naraz (`packages/jadro/src/pripomienky/zaznamy.ts`):

- `hotovo_kedy` má prednosť pred `stav` aj `odlozene_do`: vybavené platí, aj keď ju iný súbežne odložil.
- `odlozene_do` platí, len keď je neskôr než prvé upozornenie na `termin`. Odloženie už vybaveného výskytu tak zanikne samo.
- `posunute_na` si pamätá, na ktorý výskyt vec posunulo „Hotovo“ (`2026-12-25T07:00`, pri termíne deň). Dve „Hotovo“ v iný deň tak ostanú obe a platí neskorší výskyt; v samotnom `termin` by mohla vyhrať staršia zmena a vybavená vec by prišla ako zmeškaná. Ďalšie „Hotovo“ zmaže záznamy, ktoré už nie sú pred termínom, ručná zmena dátumu všetky a svoj dátum pridá. **Mapa platí, len keď je v nej aj zapísaný dátum.** Keď nie je, zapísala ho verzia 0.1.x, ktorá mapu nepozná, a platí to, čo zapísala; inak by sa skorší dátum od nej neukázal.
- `zmena_datumu` hovorí, kto a kedy naposledy zmenil dátum, opakovanie, predstih alebo druh; pri „Hotovo“ je bez `kto`. Upozornenie vopred zahodí len vlastná zmena a „Hotovo“ (0009 E).
- `cely_den` je odpis toho, že `termin` nemá `cas`; pri rozpore rozhoduje `termin`.
- **Presun** zapíše do pôvodného dokumentu `zmazane = 1` (do iného okruhu) alebo `zmazane = 2` (do iného priestoru). Taký záznam nie je ani v koši: vec presunutú k dospelým by v ňom inak videli deti. Obsah v ňom ostáva a `id` sa nemení. Keď je po súbežných zmenách živý v oboch okruhoch, platí ten z `vsetci`; keď oba tvrdia `1`, ukáže sa dospelým a prvá zmena ho v `dospeli` obnoví. Zmena, ktorú iné zariadenie súbežne urobí v pôvodnom dokumente, sa neprenesie.
- Dieťa maže a presúva len to, čo samo zapísalo (vynucuje len aplikácia, ako v §2.2).

### M8 Dôležité dni a darčeky

- `ludia.osoby`: `meno`, `priezvisko`, `vztah`, `narodeniny`, `rok_narodenia`, `krajina_menin`, `meniny`, `meniny_rucne` {…}, `kroky_dni` a `kroky_menin` (nedeliteľné), `velkosti`, `poznamky`, `pamiatka`, `farba`. `meniny` je deň z kalendára `krajina_menin`; vlastný deň v `meniny_rucne` má prednosť a pri viacerých platí najskorší v roku.
- `ludia.prilezitosti`: `osoba`, `druh`, `den`, `rok`, `nazov`, `kroky_dni` (nedeliteľné), `ticho`
- `ludia.darceky`: `osoba`, `prilezitost`, `plan`, `nazov`, `odkaz`, `cena` (nedeliteľné `{ suma, mena }`), `stav`, `rok`, `poznamka`
- `ludia.plany`: `sezona`, `rozpocet` (nedeliteľné), `osoby` (mergeable mapa Id osoby → `{ stav, zmazane }`; mení sa po jednom človeku, odobratý má `zmazane`)

Plán upozornení si dni odvodí z týchto záznamov; samostatné pripomienky z nich nevznikajú (0011).

### M9 Nápady

- `napady.napady`: `text`, `stav` (`novy`, `rozpracovany`, `hotovy`), `pripomenut` (ms), `prezrety` (ms; človek si nápad pri týždennom prezretí nechal), `poznamka_id` (poznámka, ktorá z neho vznikla)
- Zahodený nápad je zmazaný záznam v koši, vlastný stav nemá. Neznámy stav z novšej verzie sa ukáže medzi novými a v dátach ostane.
- `prilohy` {…} pribudnú, až keď server začne prílohy prijímať (V5). Pripomienka z nápadu nevzniká, plán si ju odvodí z `pripomenut` (0014).

### M13 Recepty a jedálniček

- dokument `recept`: `hlavicka` { `nazov`, `priloha`, `porcie`, `priprava_min`, `varenie_min`, `narocnost`, `jedla_dna` {…}, `stitky` {…}, `zdroj_nazov`, `zdroj_odkaz`, `licencia`, `kopia_z`, `zmazane` }, `suroviny` (`LoroMovableList`: `id`, `nazov`, `mnozstvo` (nedeliteľné `{ pocet, do, jednotka }`, `do` je horný koniec rozsahu), `poznamka`, `surovina`, `volitelna`, `skupina`), `kroky` (`LoroMovableList`: `id`, `text`), mapa `prilohy_info` (§9; vlastná fotka, 0021). Pole `priloha` v hlavičke je vyhradené a prázdne. V `stitky` je od 0.6.0 kategória ako `cast:<kľúč>` (0012); iné hodnoty sa nechávajú tak
- Úprava receptu porovná suroviny a kroky podľa `id`: zmení zmenené, pridá nové, odstráni chýbajúce, presunie presunuté. Nikdy nenahrádza celý zoznam.
- Recepty štartovacej zbierky sú súčasť aplikácie a nesynchronizujú sa.
- `kuchyna.recepty` (mergeable mapa, kľúč = Id receptu): `hodnotenie`, `poznamky`, `uvarene` {dátumy} – dva razy v jeden deň sa počíta raz. Zatiaľ sa nezakladá (0012)
- `jedalnicek.tyzdne` (mergeable mapa, kľúč = dátum pondelka) → mergeable mapa `datum|jedlo_dna` → { `recept`, `nazov` (napísané jedlo alebo názov receptu v tej chvíli), `variant`, `pre` {…}, `poznamka`, `zamknute`, **P** – `komu` = kto varí }
- Alergény receptu sa neukladajú; počítajú sa zo surovín a katalógu.

### M16 Nástenka

Jeden dokument `nastenka` v každom priestore (0025), v rodine v okruhu `vsetci`:

- koreň `nastenky`: Id → `nazov`, `symbol`, `farba`, `poradie`. Nástenka s Id `hlavna` je vždy, aj keď v dokumente nie je.
- koreň `karticky`: Id → `nastenka`, `druh` (`odkaz`, `kod`, `oznam`, `vec`, `pochvala`, `vyzva`, `cast`), `nazov`, `text`, `adresa`, `typ_kodu`, `vec_druh`, `vec_id`, `vec_kde`, `fotka`, `komu`, `pochvala`, `vyzva`, `nalepky`, `vymenene`, `cast`, `symbol`, `farba`, `poradie`, `do` (posledný deň).
- `vec_druh`: `zoznam`, `poznamka`, `pripomienka`, `recept`, `osoba` (`vec_id` je Id človeka alebo príležitosti, len v súkromnom priestore), `jedalnicek` (`vec_id` je vždy `jedalnicek`) a zatiaľ nepoužitý `termin`.
- Pripnutá vec sa neopisuje, len sa na ňu ukazuje. `vec_kde: rodina` má len kartička v súkromnom priestore; bez neho je vec v tom istom priestore ako kartička. Pri kópii priestoru sa `vec_id` zmení na Id skopírovanej veci.
- `fotka` (nepovinné, od 0.6.0, len pri `vec_druh: poznamka`) je Id fotky z tej istej poznámky, ktorú kartička ukáže namiesto textu. Fotka patrí ďalej poznámke, kartička na ňu len ukazuje. Bez tohto poľa sa žiadna fotka neukáže, ani keď ju pripnutá poznámka má; keď ju z poznámky niekto odstráni, iná ju nenahradí. Staršia verzia pole nečíta a ukáže názov a text poznámky; pri úprave, presune ani odchode z rodiny ho nezmaže. V zálohe, ktorú urobí staršia verzia, pole nie je: po obnovení je z kartičky bežná pripnutá poznámka, fotka v nej ostane. Dovoz zo zálohy dá fotke nové Id a kartičke ho prepíše.
- `pochvala` (druh od 0.7.0, len na spoločnej): `komu` je Id člena, `pochvala` Id obrázka, `text` pár slov. Vždy má aj `nazov` („Pochvala · Otec“ v jazyku toho, kto ju písal), `symbol` a `do`: z nich ju ukáže staršia verzia a z `nazov` aj kópia po odchode z rodiny, kde už `komu` nikto nepozná. Bez `komu` je to oznam.
- `cast` (druh od 0.7.1): adresa obrazovky aplikácie bez mriežky, `^[a-z][a-z0-9_-]*(/[A-Za-z0-9_-]+){0,3}$`, najviac 120 znakov (0033). Staršia verzia ju ukáže ako oznam s `nazov` a `symbol`.
- `vyzva` (druh od 0.7.0): `vyzva` je Id výzvy alebo `vlastna`; vlastná má úlohy v `text`, čo riadok, to úloha, a jej Id úlohy je číslo riadku od 1. `nalepky` je mapa Id člena → mapa Id úlohy → Id nálepky, `vymenene` mapa Id člena → mapa Id pôvodnej úlohy → Id úlohy, ktorá je tam teraz. Mapy členov sú mergeable (§3 zásada 7.4), hodnota pod úlohou je jednoduchá a pri odlepení sa zmaže. Kľúč nálepky je vždy pôvodná úloha, výmena s ňou nehýbe. Vždy má aj `nazov`, `text` a `symbol` pre staršiu verziu. Mapy nemení `uprav`, len `nalep` a `vymenUlohu`. Pri kópii do iného priestoru a pri dovoze zo zálohy (pole `ja` priestoru) prejdú moje nálepky pod moje nové Id.
- Druh, ktorý verzia nepozná, a odkaz s nebezpečnou adresou sa ukážu ako oznam s názvom; v dátach ostanú.

### M17 Záhradka

Od 0.7.0, v každom priestore (0030); staršia verzia dokumenty nečíta a nemení.

- `zahrada.rastliny`: mapa Id člena → mapa poradové číslo → `<druh>|<deň zasadenia>|<deň obratia>` (posledné chýba, kým rastie). `zahrada.ozdoby`: Id → `<x>,<y>` v tisícinách trávnika.
- `zahrada-kvapky.kvapky`: mapa Id člena → mapa `MMDD<odtlačok veci>` → číslo jeho rastlinky alebo `<prvých osem znakov Id člena>.<číslo>`. Do ktorého štvrťroka kvapka patrí, hovorí deň v kľúči.
- Mapy členov sú mergeable. Koľko kvapiek rastlinka má a koľko ich má kto v krhle, sa počíta, neukladá.

### M14 Rozpočet

- `rozpocet-zaklad`: `hlavicka` { `nazov`, `mena`, `zaciatok_mesiaca`, `prevzate` (nedeliteľné `{ mena, zaciatok_mesiaca }` z účtu, ktorý sa pripojil; platí, len keď si ich v tomto nikto nezvolil), `zaciatky` (mapa značka → `{ mena, kedy }`) }, `kategorie` (`nazov`, `druh`, `ikona`, `limit`, `prenasat_zostatok`), `pravidelne` (`nazov`, `suma`, `mena`, `kategoria`, `opakovanie`, `dalsia`, `posunute_na` {`deň\|značka`}, `kroky`, `pripomienka`, `vytvarat_same`, `mena_zo_zaciatku`)
- `rozpocet.transakcie`: `datum`, `suma`, `mena`, `druh`, `kategoria`, `poznamka`, `platil`, `pravidelna`, `z_ineho_roka`, `zaplatene` {značky}, `mena_zo_zaciatku`
- **Mena je mena rozpočtu.** Pole `mena` pri zázname je len vtedy, keď je iná; do súčtov sa taká suma neráta. Menu, v ktorej rozpočet začal, má `zaciatky` a z viacerých platí najskoršia; `mena` v hlavičke je až tá, ktorú si niekto zvolil v nastavení. Kým server základ **spoločného** rozpočtu nepotvrdil, jadro píše menu aj k sume (`mena_zo_zaciatku`): druhý dospelý ho mohol súbežne začať v inej. Zmena meny také sumy zmení s ňou, okrem prípadu, že naozaj začali dvaja v rôznej.
- **Vstavané kategórie** (`KATEGORIE_ROZPOCTU`) existujú vždy pod pevným Id; v dokumente je z nich len to, čo na nich človek zmenil. Chýbajúca alebo zmazaná kategória sa ukáže ako Ostatné, záznam sa nemení.
- **`Zaplatené`** zapíše výdavok s Id `<Id platby>:<RRRR-MM>`, takže dvaja naraz vyrobia ten istý, aj keď jeden z nich splatnosť o pár dní posunul. Kto v tom mesiaci platí naozaj druhý raz (výdavok s iným dňom už vidí), dostane `<Id platby>:<deň splatnosti>`; rovnako každé opakovanie, ktoré táto verzia nepozná. Nový termín pridá do množiny `posunute_na`; platí najneskorší z nej a z `dalsia`. Kto dátum zmení ručne, množinu vyprázdni.
- **Každé ťuknutie na `Zaplatené` má svoju značku**, v `posunute_na` platby aj v `zaplatene` výdavku. „Vrátiť“ odstráni len svoju. Výdavok, ktorý drží aspoň jedna značka, zmazaný nie je, hoci má `zmazane`; preto súbežné „Vrátiť“ nezruší „Zaplatené“ druhého a platba s výdavkom sa nerozídu. Kto výdavok zmaže, odstráni značky, o ktorých vie.
- **Oprava dátumu do iného roka** (zásada 6): v novom roku má záznam `z_ineho_roka`, v pôvodnom ostane stopa `zmazane = 1`. Keď dvaja naraz opravia dátum do dvoch rôznych rokov, čitateľ ukáže záznam raz: živý pred zmazaným a z rovnakých naposledy upravený.
- `prenasat_zostatok`, `pripomienka` a `vytvarat_same` sa zatiaľ nepoužívajú (0013).

### M10 Nastavenia účtu (dokument `ucet`)

- `profil`: `meno`, `farba`
- `nastavenia`: `mena`, `tiche_hodiny` (nedeliteľné: **zoznam intervalov** `{ od, do, dni }`; rozhranie pre viac intervalov môže prísť neskôr, R2), `rezim_fotiek`, `tyzdenny_prehlad` (nedeliteľné `{ den, cas }`), `skryt_text_upozorneni`, `kroky_narodenin` a `kroky_menin` (nedeliteľné, 0011), `pamatas_si` (M9), `predvoleny_zoznam` (nedeliteľné `{ priestor, zoznam }`; M4, M5) (R5), `oblast_skoly` (`SK/BA`, `CZ/Kladno`; 0016)
- `moduly`, `uvody`: mergeable mapy Id modulu → áno/nie. Chýbajúci modul je zapnutý, len `ucitel` je zapnutý až pri `áno` (0016)
- `klucenka`: 0003 §3

M15, M4, M11, M12, M6 nemajú vlastné synchronizované záznamy.

## 6. Čo sa nesynchronizuje

| Údaj | Prečo miestne |
| --- | --- |
| jazyk rozhrania, farba, režim, veľkosť písma, rozloženie Prehľadu, mesto a posledná predpoveď | každé zariadenie má vlastné. Kopírovanie rozloženia Prehľadu medzi zariadeniami sa nerobí (R5). |
| „upozorňovať na tomto zariadení“, skratky, spúšťanie s Windows | to isté |
| stav upozornení (ktoré výskyty zazneli a na ktoré človek zareagoval) | mení sa samo; `miestne`, kľúč `zaznelo`, staršie než mesiac sa zabudne |
| odškrtnuté suroviny, porcie a krok pri varení (`m13.varenie`, 12 hodín), bežiace časovače | každý varí na svojom zariadení (0012) |
| či má Prehľad hovoriť o kvapke (`m17.zahradka-prehlad`) a z ktorých zoznamov bol v posledných dňoch nákup (`m17.nakupy`) | každý má svoj Prehľad; stopa nákupu je len pre vyprázdnený zoznam (0030) |
| ktorý rozpočet je otvorený (`m14.rozpocet`) | na spoločne používanom počítači môže byť iný než v telefóne (0013) |
| ktoré staršie nápady sa už pripomenuli (`m9.spomienky`), do kedy je odložené týždenné prezretie (`m9.prezretie`) | mení sa samo (0014) |
| či je pri poli mikrofón a či človek návod už videl (`m3.diktovanie`, `m3.navod`) | každé zariadenie má inú klávesnicu (0014) |
| ktoré navrhované úlohy človek nechce vidieť (`ucitel.skryte`) | drobnosť, ktorá za synchronizáciu nestojí (0016) |
| lístky na ploche (poloha, veľkosť, režim) | viazané na monitor; lístky jadro neotvárajú, údaje im posiela hlavné okno (0002 §4.4) |
| koncept spätnej väzby | neopúšťa zariadenie |
| projekcia na čítanie, index hľadania a uložené holé texty na hľadanie | dajú sa postaviť znova |
| stav synchronizácie, odložené obálky, reťaz členstva | technický stav |
| väčšia verzia fotky, kým server prílohy neprijíma | 0002 §8.4, 0017 |
| kľúče | 0003 §8 |

## 7. Zmeny schémy (Z11)

1. **Len pridávať.** Nikdy nepremenovať, nemeniť typ ani význam existujúceho poľa, ani spôsob uloženia (hodnota ↔ kontajner).
2. **Neznáme sa zachováva.** Klient mení len jednotlivé polia, nikdy neprepisuje celý záznam.
3. **Neznáma hodnota výčtu** sa zobrazí ako „iné“ a nesmie sa prepísať, kým používateľ pole výslovne nezmení.
4. **Chýbajúce pole** má predvolenú hodnotu v kóde.
5. **`meta.citatel_min`**: dokument s vyššou hodnotou, než klient pozná, sa otvorí len na čítanie. Vo vlne 1 sa nezvyšuje.
6. **Nový význam = nové pole.**
7. Miestna projekcia a index sa pri zmene verzie zahodia a postavia znova.
8. Test S7 v CI: vzorky dát každej vydanej verzie otvorí, zmení a zosynchronizuje aktuálna.

**Miestne úložisko (IndexedDB)** mení schému len krokom na konci zoznamu `KROKY` (`packages/jadro/src/ulozisko/databaza.ts`):

- Vydaný krok sa nikdy nemení. Krok smie len pridať obchod alebo index, nič nemaže ani nepremenuje.
- Všetky kroky bežia v jednej transakcii: po páde, vybitej batérii alebo plnom mieste ostane úložisko presne také, aké bolo.
- Údaje sa do nového tvaru prevádzajú až potom, po riadkoch a tak, že starý riadok ostane. Zmazať ho smie až verzia, ktorá príde po tej, na ktorú sa ešte dá vrátiť.
- Staršia verzia novšie úložisko otvorí a pracuje v ňom (návrat po zlom vydaní). Keby ho nevedela bezpečne čítať, krok zapíše `uloziste-citatel-min`; stará verzia potom povie „Treba novšiu verziu“ a ničoho sa nedotkne.
- Riadky sa menia po poliach (`{ ...riadok, pole }`), aby neznáme polia novšej verzie ostali.
- **Holé texty na hľadanie** sú v obchode `miestne` pod kľúčmi `text:<priestor>|<dokument>`, preto na ne nebol treba krok schémy ani prevod: chýbajúci text sa postaví z dokumentu. Platia len k verzii dokumentu, ktorú potvrdil server (`stopa` = `odoslane`), a len kým dokument nemá neodoslané zmeny. Staršia verzia aplikácie o nich nevie, ale každou zmenou obsahu zmení jedno z toho dvoch, takže starý text novšia verzia po návrate nepoužije. Mažú sa s obsahom dokumentu; čo by po staršej verzii ostalo navyše, zmaže prvé čítanie (test U24).

**Server** smie pridať len tabuľku alebo stĺpec, ktorý smie byť prázdny. Zápisy vždy menujú stĺpce, lebo po návrate na predošlú verziu ostanú tabuľky novšie.

## 8. Mazanie a kôš (Z12, B11)

- **Záznam v kolekcii:** `zmazane = čas`; 30 dní v koši, dá sa obnoviť.
- **Položka zoznamu:** odstráni sa hneď; `vrat()` ju do 5 minút vráti (`VRATIT_DO_MS`), potom hodí `neskoro`. Aplikácia ponúka „Vrátiť“ 30 s a dlhšie len vtedy, keď je na ozname prst alebo fokus.
- **Celý dokument** (poznámka, zoznam, recept, rozpočet): `hlavicka.zmazane = čas` **a zároveň** jadro pošle **náhrobok** – obálku druhu 3 (0002 §3). Obnovenie z koša zruší `zmazane` a pošle obálku druhu 4.
- Náhrobok ide bežným radom zmien, má poradie a **server ho nikdy nemaže**. Dostane ho preto aj zariadenie, ktoré bolo offline ľubovoľne dlho, a keďže je zašifrovaný kľúčom okruhu, je dôkazom, že zmazanie chcel člen, nie server (0003 §1).
- **Trvalé zmazanie** robí server 30 dní po tom, čo náhrobok **prijal** (hodiny servera): vyprázdni obsah všetkých obálok dokumentu v danom okruhu okrem náhrobkov a zmaže jeho prílohy. Náhrobok je potom trvalý.
- **Náhrobok sa odvodzuje od stavu dokumentu, nie naopak** (P3). V miestnom úložisku je pri dokumente pole `nahrobok` (posledná obálka druhu 3 alebo 4 v rade). Po dočítaní radu klient porovná `hlavicka.zmazane` s posledným náhrobkom; pri rozpore pošle obálku druhu 3 (dokument je podľa Loro zmazaný, ale posledný je druh 4 alebo nič) alebo druhu 4 (dokument je podľa Loro živý, ale posledný je náhrobok). Tým sa po páde aplikácie doošle neodoslaný náhrobok a oneskorený cudzí náhrobok nezmaže dokument, ktorý medzitým niekto obnovil.
- Kým zmazanie nie je trvalé, je dokument v koši a platí porovnanie vyššie; **dokument, ktorý po dočítaní radu `zmazane` nemá, klient sám nikdy trvalo nezmaže.**
- **Trvalé zmazanie klient spozná podľa vyprázdnených obálok dokumentu v rade** (0002 §4.3) spolu s náhrobkom, ktorý vie otvoriť kľúčom okruhu. Vtedy dokument zmaže miestne a náhrobok ani jeho zrušenie už neposiela – platí to aj pre zariadenie, ktoré bolo dlho offline a zmenu `zmazane` nikdy nevidelo. Vyprázdnené obálky bez platného náhrobku nič nemažú (dôkaz podľa 0003 §1).
- Ak je zmazanie trvalé a klient má k dokumentu **akúkoľvek neodoslanú zmenu** (bez ohľadu na hodiny), uloží celý svoj stav dokumentu ako **novú kópiu** a ohlási udalosť `obnovene_po_zmazani`. **Pri náhrobku `hned` kópia nevznikne nikdy** (P6).
- **Zariadenie, ktoré obálky dokumentu prečítalo pred ich vyprázdnením** (teda bežne všetky zapojené zariadenia), by sa o trvalom zmazaní z radu nedozvedelo a obsah by v ňom ostal navždy (nález skúšky so skutočným serverom 22. 12. 2026). Preto 30 dní po tom, čo sa o náhrobku dozvedelo, náhrobok po dočítaní radu **zopakuje**, najviac raz za deň na dokument: ak server dokument už vyprázdnil, odpovie `zmazany` (nič nezapíše) a klient obsah zmaže podľa pravidla nižšie; ak budík servera mešká, náhrobok prijme, lehota sa nepredĺži a klient sa opýta znova. Rozhoduje odpoveď servera spolu s vlastným platným náhrobkom, nie hodiny zariadenia.
- **O trvalom zmazaní rozhoduje dokument a hodiny zariadenia, nie server** (nálezy 1, N2, N4, N7 kontroly kódu). Server si starý náhrobok pamätá, vie ho zaradiť znova aj po obnovení a vie sa so zmazaním ponáhľať. Vyprázdnené obálky ani odpoveď `zmazany` preto nestačia. Klient sa pozrie na dokument v stave, ktorý server potvrdil:
  - **je zmazaný** → zmizne, ale až po lehote 30 dní (s dňom rezervy na rozdiel hodín). Lehota sa ráta od času zmazania **v dokumente** alebo od chvíle, keď to zmazanie zariadenie uvidelo na vlastných hodinách (`videneZmazanie`), podľa toho, čo uplynie skôr; stály posun hodín dvoch zariadení tak nikoho nezdrží ani nevystraší (K2). Čas z náhrobku platí, len keď je to jedno zo súbežných zmazaní, ktoré nikto nezrušil: náhrobok dávno zrušeného zmazania vie server zopakovať hneď po novom (K1). Dovtedy je v koši a dá sa vrátiť. Keď neuplynula ani jedna lehota a server sa ponáhľa o viac než 2 dni, nastane `podozrivy_server`. Známa medza: ak sa hodiny líšia o viac než 3 dni **a zároveň** zariadenie o zmazaní nevedelo celé dni, varovanie sa môže ukázať aj pri poctivom serveri; nič sa pri ňom nestratí.
  - Keď človek vec z koša vráti a znova zmaže skôr, než obnovenie odišlo, zariadenie pošle druh 4 aj nový druh 3, aby aj server rátal 30 dní od druhého zmazania.
  - **je živý, hoci to zmazanie v histórii má** (niekto ho obnovil a server o tom vie) → náhrobok neplatí. Náhrobok sa zruší a vyprázdnený obsah sa serveru pošle znova. Ak ho server aj tak odmieta, dokument **pokračuje pod novým Id** vypočítaným z pôvodného a s celou históriou; každé zariadenie vypočíta to isté, takže nevzniknú dva.
  - **je živý a o zmazaní nikdy nevedel** (dlho offline) → ak má neodoslané úpravy, ostanú v novej kópii; inak ide na 30 dní do **miestneho koša** (`vKosiOd`), kde ho človek vidí a môže vrátiť. Keď príde čo len jedna ďalšia zmena toho dokumentu, z koša sa vráti sám. Zmazanie s príznakom `hned` (§10) lehotu ani kôš nemá.
  - Každú nezrovnalosť dokumentu ohlási `podozrivy_server` raz, nie pri každom spojení.
  - **Prijaté riziko:** zariadenie, ktoré zmazanie ani obnovenie nevidelo, nevie po 30 dňoch rozoznať poctivé zmazanie od zatajeného obnovenia. Preto miestny kôš, nie zmazanie.
- Odpoveď servera `zmazany` na odoslanú obálku sama nič nemaže; klient si len vyžiada chýbajúce zmeny, medzi ktorými náhrobok je.
- **Dokument, ktorého obsah sa v zariadení stratil a nemá ho ani server** (rad sa po strate prečítal znova celý): zmazanie je len miestne (`vKosiOd`), náhrobok sa neposiela. Iné zariadenie môže mať text, ktorý ešte neposlalo, a náhrobok by ho zmazal všade. Keď text príde, dokument sa z koša vráti sám. Po 30 dňoch zmizne aj jeho riadok; „zmazané natrvalo“ (`zmazaneTrvalo`) by oneskorený text odmietlo. Ak v zariadení ostala zmena bez základu, nezmaže sa. Dokument, ktorý sa zmazať nedá (predvolený zoznam, rozpočet), sa začne prázdny pod tým istým Id a s neskorším obsahom sa spojí: pribudnuté veci ostanú z oboch, pri tom istom poli spravidla platí hodnota s dlhšou históriou, teda z druhého zariadenia (U31).
- **Trvalé zmazanie záznamov v kolekciách** vo vlne 1 neexistuje (po 30 dňoch ich klient prestane ukazovať). Výnimka je `zdravie` (§10).
- **Zmazanie účtu a priestoru:** 0003 §7.5.

## 9. Prílohy

- V dokumente vlastníka je mapa `prilohy_info` (Id prílohy → záznam): `mime`, `sirka`, `vyska`, `bajty`, `kluc` (32 náhodných bajtov), `nahlad` (do 20 kB priamo v dokumente), `nahrate` (áno/nie), `zariadenie` (Id zariadenia, ktoré má originál). S 0017 pribudli voliteľné `pre_vsetkych` (áno = fotka má ísť aj ostatným), `pridane` (čas v ms, určuje poradie) a `otocenie` (90, 180 alebo 270).
- Zašifrovaný originál je v úložisku R2 (0002 §8.4). `id` prílohy = prvých 16 bajtov SHA-256 zašifrovaného obsahu, aby klient overil, čo stiahol.
- **Server môže mať prílohy vypnuté** (prepínač, 0002 §8.4). Vtedy originál ostane len v zariadení, ktoré ho vytvorilo (`nahrate = nie`), ostatné zariadenia ukážu text „Fotka je uložená len v zariadení *názov*“ (a náhľad, ak ho dokument nesie). Po zapnutí sa čakajúce prílohy nahrajú samy. Formát dát je v oboch prípadoch rovnaký.
- **Čitateľnú zmenšenú fotku nesie vlastný dokument druhu `fotka`** (0017), nie pole `nahlad`: `hlavicka` {`poznamka` (Id poznámky alebo receptu), `priloha`, `mime`, `bajty`, `vytvorene`, `vytvoril`, `zariadenie`, `zmazane`} a `obrazok` {`data`}. Miesto sa tak po odstránení uvoľní a text na fotku nečaká. Fotka, ktorej dokument nie je, je len v zariadení, kde vznikla. Pole `nahlad` ostáva vyhradené a prázdne.
- Vo vlne 1 len obrázky WebP do 1 MB.
- Zmazanie: zoznam príloh dokumentu ide pri náhrobku aj v nešifrovanej hlavičke správy `posli` (server ho inak nevidí, P4); server ich zmaže pri trvalom zmazaní. Jednotlivú prílohu maže `zmaz_prilohu` s odkladom 30 dní.

## 10. Zdravotné údaje (Z22)

- Dokument `zdravie`, okruh `dospeli`, odvodené Id s číslom vydania.
- `zdravie.obmedzenia` (mergeable mapa, kľúč = Id člena): `alergeny` {…}, `diety` {…}, `predvolby` {…}, `zakazane` {…}, `plati_do`, `suhlas`, `zapisal`. **Alergény sú množina**: ak dvaja rodičia offline pridajú každý iný alergén, ostanú oba (test S21). Pri súbežnom pridaní a odobratí toho istého alergénu rozhodne Loro; preto aplikácia pri každej zmene obmedzení z iného zariadenia ukáže dospelým oznam „Obmedzenia člena *meno* sa zmenili“.
- **Vymazanie (`zmazVsetko`):** náhrobok s príznakom `hned`; server obsah obálok vyprázdni okamžite. Klient dokument zmaže miestne hneď a v úložisku nechá prázdny riadok s príznakom `hned_caka`, kým server náhrobok nepotvrdí; po štarte ho pošle znova (P3). Neodoslané zmeny iných zariadení k tomuto dokumentu sa zahodia. `hned` server prijme **len v okruhu `dospeli`** (O5). Nový dokument vznikne s vydaním o 1 vyšším až pri ďalšom zápise.
- Automatická denná záloha (`Zaloha.automatickaZaloha()`) dokument `zdravie` **nikdy neobsahuje** (O12). Ručný export (`Zaloha.exportuj`) ho obsahuje, len ak je voľba `zdravie: true` (R1).
- Do hľadania, logov, spätnej väzby ani upozornení tieto údaje nejdú.

## 11. Čo je odložené bez neskoršej migrácie

| Odložené | Prečo to neskôr nebude migrácia |
| --- | --- |
| priestor `zoznam` a hostia | druh a rola sú vyhradené |
| viac rodín na účet | kľúčenka je mapa |
| rozhranie rolí a spoločného zariadenia | reťaz členstva a kľúče už existujú |
| snapshoty na serveri, zhutňovanie | vec servera; `druh = 2` obálky je vyhradený |
| nahrávanie príloh (ak server nemá R2) | záznam prílohy je rovnaký, mení sa len `nahrate` |
| súbory ako prílohy, originály fotiek | nové hodnoty `mime`, väčší limit |
| rodinná obnova, výmena identity | 0003 §10 |
| tajný darček v rodine | `ludia` v rodine bude nový dokument |
