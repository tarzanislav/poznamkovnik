# Kontrola pred štartom

- Dátum: 22. 12. 2026 · Recenzent: Fable, na projekte nepracoval
- Predmet: plán práce, rozhodnutia 0001 až 0004, `rozhranie.ts`, `testy-jadra.md`, kostra z komety

> **Poznámka koordinátora, 22. 12. večer:** táto kontrola posudzovala predošlý plán. Odvtedy sa zmenila prevádzka (bezplatný účet, `workers.dev`, nasadenie z `main`), rozsah prvej verzie (web a iPhone) aj termíny. Platí 0004; zistenia o jadre, testoch a kľúčoch platia ďalej.

## Záver

**Začať sa dá po opravách B1 až B5.** Sú to úlohy na hodiny, nie na dni, a väčšinu urobí koordinátor ešte pred spustením pomocníkov. Návrh jadra (0001 až 0003) je s plánom v súlade; rozpory boli v pláne a v 0004 a sú opravené. Rozhranie jadra má päť medzier, ktoré treba zavrieť pred jeho zmrazením 24. 12. ráno.

Čo som čítal: 0001 až 0004, `rozhranie.ts` a `testy-jadra.md` celé; plán celý okrem častí o e-knihách, štruktúre obsahu a zoznamu zdrojov; z kontroly návrhu jadra záver, B12, O9, prostredie a otvorené body; z komety štruktúru, `release.yml` a `tauri.conf.json`. Kód som nespúšťal.

## Čo som opravil

| Kde | Čo |
| --- | --- |
| 0004 | prepísané: vlastná doména a adresy, čo je na účte naozaj spoločné, nasadenie s jedným schválením, skúšky pred prvým kódom, osamostatnenie |
| plán, nová sekcia Prevádzka | návrh prevádzky a kroky pre vlastníka |
| plán, M1 | „porovná 6-miestne číslo“ → kód sa opisuje a párovanie bez fotoaparátu je odložené (0003 §5.2) |
| plán, kvóty | upozornenie pri 70 % → 80 % (0002 §10) |
| plán, vydanie | spúšťa ho zlúčenie do `vydanie`, nie značka; značku vytvára úloha vydania |
| plán, úlohy človeka | prostredie `release` a pravidlá vetiev nastavuje vlastník, nie pomocník; núdzová obálka v deň vzniku kľúčov |
| plán, repozitár | CODEOWNERS schválenie nevynúti |

## Blokuje štart

### B1. Jedno schválenie nebolo technicky vynútené

Pomocníci pracujú na GitHube pod účtom vlastníka: `gh api user` v relácii pomocníka vráti jeho meno. Podľa [dokumentácie](https://code.claude.com/docs/en/cloud-environments#github-proxy) sprostredkovateľ neobmedzuje, ktorú vetvu smie relácia zmeniť; odmieta len mazanie vetiev a posielanie značiek. Pravidlo „do `vydanie` zlučuje len vlastník“ teda pomocníka nezastaví a nasadenie hneď po zlúčení by nemalo žiadnu ľudskú bránu.

**Oprava (v 0004):** bránou je schválenie v prostredí `release`. Povinní schvaľovatelia a obmedzenie na vetvu sú vo verejnom repozitári dostupné aj v bezplatnom pláne ([GitHub](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)). Schválenie cez API vyžaduje právo Deployments ([GitHub](https://docs.github.com/en/rest/actions/workflow-runs#review-pending-deployments-for-a-workflow-run)).

**Skúška pred prvým kódom** (koordinátor, z relácie pomocníka, výsledok zapísať sem do priečinka):

1. zmena pravidla vetvy cez API → musí byť odmietnutá;
2. zmena prostredia `release` cez API → odmietnutá;
3. schválenie čakajúceho nasadenia cez API → odmietnuté;
4. zápis tajomstva prostredia → zistiť, či prejde.

Ak 1 až 3 prejdú, technická brána neexistuje. Vtedy ostáva len dohoda a vlastník to musí vedieť skôr, než dostane prvú verziu ktokoľvek iný.

**Čo ostáva na dôvere aj potom:** kód a pracovné toky, ktoré vlastník schvaľuje, sám neprečíta. Spolieha sa na testy, nezávislú kontrolu a na to, že úloha s tajomstvami nespúšťa kód projektu. Zmenu kontrol v tej istej žiadosti GitHub na osobnom účte nevynúti; musí ju vidieť kontrolujúci pomocník.

### B2. Nemenné hodnoty nie sú určené

Doména webu, doména synchronizácie, `identifier`, `useHttpsScheme` a `androidTauriProtocolHostname` sa po prvej inštalácii nesmú zmeniť (0002 §13), a brána A inštaluje už 23. 12. Bez nich pomocník pre obal háda a zmena vymaže dáta.

**Oprava:** koordinátor ich zapíše do pripnutého súboru ešte pred prvou zostavou; adresy sú v 0004. Ak je doména obsadená, vyberie sa iná skôr, než vznikne prvý inštalátor.

### B3. Podpisové kľúče: kto ich uloží a kde je kópia

Plán hovorí, že kľúče vytvorí pomocník a drží GitHub. Či relácia smie zapísať tajomstvo prostredia, nie je overené (B1, bod 4). Tajomstvo sa z GitHubu nedá prečítať späť; ak kópia nevznikne v ten istý deň, núdzová obálka nebude mať čo obsahovať a strata kľúča znamená, že Android sa už nedá aktualizovať.

**Oprava:** kľúče vzniknú raz, 23. 12.; súbory do obálky dostane vlastník v ten deň. Ak relácia tajomstvo zapísať nesmie, vloží ho vlastník podľa návodu.

### B4. Povinné testy by zastavili prvý deň

`testy-jadra.md`: „Bez nich sa nič nezlučuje do hlavnej vetvy.“ Testov je 105 a prvé budú zelené až s jadrom. Doslovne vzaté sa nezlúči ani kostra.

**Oprava:** zoznam testov so stavom (`caka` / `hotovy`). Kontrola žiada, aby všetky `hotovy` prešli a žiadny sa nevrátil na `caka`. Vydanie žiada všetky okrem výslovne odložených (S7 pri prvom vydaní; V4, S28 a S32, kým sú prílohy vypnuté).

### B5. Moduly nemajú proti čomu bežať a chýba rozhranie obalu

- Náhrada jadra v pamäti (`nahrada.ts`), ktorú žiadala kontrola návrhu (B12), nie je v pláne ani v zadaniach. Moduly začínajú 24. 12., jadro bude 25. až 26. 12.
- `rozhranie.ts` pokrýva dáta. Upozornenia, fotoaparát a QR, zdieľanie, zámok displeja, aktualizácie a ukladanie súborov nemajú žiadne rozhranie. M7, M3, M12 a párovanie by si každý vymyslel vlastné.

**Oprava:** `nahrada.ts` je prvá úloha pomocníka pre jadro 23. 12. Pomocník pre obal napíše `app/src/platforma/rozhranie.ts` s tromi implementáciami (Windows, Android, web); zmrazí sa spolu s rozhraním jadra.

## Opraviť do zmrazenia rozhrania (24. 12. ráno)

Do `rozhranie.ts`, 0001 až 0003 a testov som nezasahoval.

| # | Nález | Následok | Oprava |
| --- | --- | --- | --- |
| R1 | `Zaloha.exportuj` nemá voľbu pre zdravotné údaje a chýba vstup pre dennú zálohu (0001 §10, testy U6 a U10) | test sa nedá napísať; obal by do zálohy zapísal aj `zdravie` | voľba `zdravie?: boolean` a samostatná metóda pre automatickú zálohu |
| R2 | `tiche_hodiny` je jeden interval, M7 žiada aj intervaly podľa dní | M7 to nemá kam uložiť | pridať pole teraz, alebo intervaly podľa dní presunúť za 28. 12. |
| R3 | predvolené zošity a predvolený zoznam vzniknú na každom zariadení skôr, než sa spáruje | po spojení účtov (P16) sú „Domov, Rodina, Škola, Ja“ dvakrát | predvolené záznamy s pevným Id, alebo vstavané ako kategórie nákupu |
| R4 | nie je určené, čím sa pridá jedno vybavenie termínu: `hotovo()`, alebo `uprav` s celým poľom `vybavenia` | pri `uprav` s celým poľom by súbežné „Vybavené“ na dvoch zariadeniach jedno stratilo | napísať do rozhrania, že vybavenie pridáva `hotovo()`, a `vybavenia` vyňať zo `Zmena` |
| R5 | nastavenie „Pamätáš si?“ (M9), predvolený zoznam (M5) a kopírovanie rozloženia Prehľadu (M15) nemajú miesto | pomocník háda, či ide o účet alebo zariadenie | určiť v zadaní; kopírovanie rozloženia škrtnúť |

## Opraviť do 28. 12.

| # | Nález | Oprava |
| --- | --- | --- |
| O1 | 0002 §13 („zlučuje iba vlastník“), §8.1 (kde je `verzia.json`) a §10 („rovnaký denný rozpočet“) nesedia s 0004; premenná `PRILOHY` by sa bila s menom väzby na R2 | autor 0002 zosúladí podľa 0004 |
| O2 | denný rozpočet riadkov nemá mechanizmus: 0002 §9 hlási objektu `brana` len veľkosť | určiť pred kódom servera; požiadavky rozpočet v `brana` nechráni |
| O3 | QR kód sa sníma len v aplikácii, no fotoaparát vo WebView2, vo WebView Androidu a v aplikácii na ploche iPhonu nie je medzi skúškami 0002 §14; treba aj knižnicu na čítanie QR | pridať do prázdnej aplikácie pre bránu A |
| O4 | väzba editora s Loro (`loro-prosemirror`) nie je overená a určuje tvar `OtvorenaPoznamka` | skúška 23. 12., pred zmrazením |
| O5 | `gh pr` a `gh issue` v reláciách nefungujú (GraphQL je zablokovaný), vetvy sa nedajú mazať | pracovať cez REST; zapnúť automatické mazanie zlúčených vetiev |
| O6 | „Zmeny v `.github` a v šifrovaní schvaľuje človek“ sa nedá vynútiť | kontrola v žiadosti vypíše dotknuté cesty; posúdi ich nezávislý pomocník a odkaz na posudok je v žiadosti |
| O7 | definícia hotovosti žiada scenár každého modulu na troch skutočných zariadeniach; 27. 12. je na to 1 až 2 hodiny | koordinátor 26. 12. večer vyberie istú časť a najviac troch kandidátov |
| O8 | sedem kandidátov sa začína naraz s istou časťou | do brány B len M13 a M14; ostatní až potom |

## Neskôr

- Vlastná identita pomocníkov na GitHube; potom povinné schválenie žiadostí.
- Hľadanie podľa tvarov slov; do 28. 12. stačí bez diakritiky.
- Samostatný účet Cloudflare podľa 0004.

## Riziká termínu 28. 12.

| Riziko | Čo urobiť už teraz |
| --- | --- |
| Jadro, synchronizácia a server za tri dni so 105 testami | poradie testov podľa brán: do brány B len K1 až K5, S1 až S6, S10, S11, U1 až U4, P1 až P5, V1, V2; zvyšok do 27. 12. |
| Android je nový: kometa ho nemá | projekt Androidu, podpis a fotoaparát overiť 23. 12. v prázdnej aplikácii |
| Skúšky na skutočných zariadeniach stoja na čase jedného človeka; iPhone bez Macu | prázdna aplikácia je diagnostická: Loro, úložisko, zámky, WebSocket, fotoaparát; výsledok sa dá skopírovať |
| Nastavenie účtov 23. 12. ráno zdrží bránu A | kroky 1 až 3 zo sekcie Prevádzka poslať vlastníkovi ešte dnes |
| Aktualizácia z verzie na verziu už v bráne A | brána A = inštalácia; aktualizáciu overuje brána C |

## Vlastník: čo je primerané

Primerané je šesť jednorazových krokov nastavenia (asi 45 minút, kliknutie po kliknutí), jedno schválenie na vydanie a skúšky 25. a 27. 12. Odložiť sa dá: bucket na fotky (až s modulom fotiek), názov diéty (až s kontrolou alergénov 7. 1.), skúška školského notebooku (nič neblokuje). Škrtnúť sa dá prepájanie Cloudflare s GitHubom; nahrádza ho jeden kľúč v prostredí `release`.

## Kometa: čo prevziať

| Časť | Ako |
| --- | --- |
| inštalátor NSIS pre jedného používateľa, akcie pripnuté na SHA, kontrola schvaľovateľov prostredia | tak, ako je |
| témy (`tokeny.css`, `temy.ts`), komponenty Prepinac, Segment, Menu, Toasty, Prazdne, Graf, karta Aktualizacia | prevziať a upraviť na tri farby |
| `release.yml` | prerobiť: spúšťa ho vetva `vydanie`, nie značka; jedna úloha s tajomstvami |
| `tauri.conf.json` | prerobiť: nový `identifier`, CSP s `wasm-unsafe-eval` a adresou synchronizácie, updater |
| vlastné sťahovanie aktualizácií, jadro v Ruste, `lib/api.ts` | nepreberať |
| Android, PWA so service workerom, nasadenie na Cloudflare | kometa nemá, píše sa nanovo |

## Poradie prvých úloh

**Krok 0, koordinátor, pred pomocníkmi:** skúška B1; súbor nemenných hodnôt (B2); prvý commit s licenciami a rozložením priečinkov; vetva `vydanie`; zoznam testov (B4). Koreňové súbory (`package.json`, súbor so zámkom, `tsconfig`) patria pomocníkovi pre obal; ostatní o závislosť žiadajú úlohou.

| Pomocník | Priečinky | Prvá úloha | Hotové do brány A |
| --- | --- | --- | --- |
| Obal a zostavovanie | `src-tauri/`, `.github/`, `scripts/`, `app/src/platforma/`, koreň | kostra z komety, kontrola, pracovný tok vydania, projekt Androidu, web so service workerom | tri odkazy, podpísaný inštalátor a APK, vydanie v0.1.0 |
| Server | `server/` | kontrola `wrangler.jsonc`, skúšobný Worker (0004, body 3 až 6) | `sync-skuska` nasadený, výsledky zapísané |
| Jadro | `packages/jadro/` okrem troch priečinkov nižšie | R1 až R5 s koordinátorom, potom `nahrada.ts`, potom úložisko | `nahrada.ts` v `main` |
| Synchronizácia a šifrovanie | `packages/jadro/src/sifrovanie/`, `synchronizacia/`, `parovanie/`, `packages/protokol/` | primitíva a K1 až K5, obálka, kódovanie správ spoločné so serverom | K1 až K5 zelené |
| Vzhľad a komponenty | `app/src/ui/`, `app/src/kostra/` | farby a ikona na schválenie, 12 komponentov, navigácia z registra | diagnostická obrazovka prázdnej aplikácie |
| Obsah a preklady | `obsah/`, `app/src/i18n/` | slovník pojmov, texty stránky s odkazmi a návodov, meniny a sviatky | texty troch odkazov v SK a CZ |

Najprv krok 0, potom kostra pomocníka pre obal (dve až tri hodiny); ostatní pracujú súbežne vo svojich priečinkoch a žiadosti otvárajú až po nej. Kódovanie správ má jedného vlastníka (`packages/protokol/`), server ho len dováža.

**Brána A (23. 12.):** doména kúpená; prostredie `release` a kľúč nastavené; vydanie v0.1.0 schválené; `poznamkovnik.app` ukazuje tri odkazy; prázdna aplikácia je na skutočnom Windows, Androide a iPhone a jej diagnostická obrazovka je zelená.

## Odpoveď autora

22. 12. 2026. Týka sa bodov, ktoré kontrola určila autorovi 0001 až 0003, rozhrania a testov. B1, B3, B5, O3 až O8 patria koordinátorovi a ostatným pomocníkom; nezasahoval som do nich. Rozhranie po zmenách prešlo `tsc` v prísnom režime.

| Nález | Výsledok | Kde je oprava |
| --- | --- | --- |
| R1 | prijaté | rozhranie: `Zaloha.exportuj({ zdravie })`, `Zaloha.automatickaZaloha()`; 0001 §10; testy U6, U10 |
| R2 | prijaté: pole je zoznam intervalov s dňami už teraz, obrazovka pre viac intervalov môže prísť neskôr | rozhranie: `TichyInterval`, `NastaveniaUctu.tiche_hodiny`; 0001 §5 (M10); test R22 |
| R3 | prijaté | pevné Id zošitov a odvodené Id predvoleného zoznamu, zakladá ich jadro: rozhranie `PREDVOLENE_ZOSITY`, `Zoznamy.predvoleny`; 0001 §3, §5; 0003 §5.3; test P16 |
| R4 | prijaté | rozhranie: `vybavenia` vyňaté z `Novy` a `Zmena`, komentár pri `hotovo()`; 0001 §5 (M7); test R22 |
| R5 | prijaté | rozhranie: `NastaveniaUctu.pamatas_si`, `predvoleny_zoznam`; 0001 §5 (M10), §6 (kopírovanie rozloženia sa nerobí) |
| O1 | prijaté | 0002 hlavička (pri rozpore platí 0004), §8.1 (Workery, `verzia.json`, väzba R2 `SUBORY`), §9, §10, §13 (nasadenie podľa 0004). Text platí na spoločnom aj samostatnom účte. |
| O2 | prijaté | 0002 §9: `Priestor` počíta zapísané riadky v pamäti a po 200 ich hlási objektu `brana`; hranica 80 000 denne; test V13 |
| B4 | prijaté | `testy-jadra.md`: stĺpec Stav (všetko `caka`), pravidlo zlučovania, poradie podľa brán B, C, D |
| B2 | prijaté | nový `docs/nemenne-hodnoty.md`; test V10 |

**Dve veci v `nemenne-hodnoty.md` sú voľba, nie overený fakt:** `useHttpsScheme: true` s nenastaveným `androidTauriProtocolHostname` dáva podľa dokumentácie pôvod `https://tauri.localhost`, čo treba potvrdiť v prázdnej aplikácii; a `productName` s diakritikou treba vyskúšať s inštalátorom.
