# Posledná kontrola pred prvým nasadením: vydávanie a dáta rodiny

Dátum: 23. 12. 2026. Kontrolovaný stav: miestna kópia recenzenta, commit `53d3a03`, rozdiel `b0acfac..HEAD`. Recenzent na kóde nepracoval. Nič som necommitoval, nepushoval, nenasadzoval ani neopravoval; pribudli len moje skúšky (necommitované, zoznam na konci).

> **Stav 23. 12. 2026:** V1 až V3 sú opravené (ce2282f). D1 až D3 sú opravené (058d819), testy E15, E9 a E8.

Označenia: **zmerané** (skúška, ktorá beží miestne), **čítanie** (úsudok z kódu), **odhad**, **neoverené** (správanie GitHubu, Cloudflare, telefónov; vyhľadávanie mi vrátilo len názvy stránok, stránky som otvárať nesmel).

## Záver pre vlastníka

1. **Zlúčiť do `main` môžete:** v zmenách od poslednej kontroly som nenašiel nič, čo by vedelo stratiť alebo prezradiť poznámky, ani cestu ku kľúču, ktorý úlohe nepatrí.
2. **Skúšku (`skuska`) nasadiť môžete** a pri nej urobte skúšku zámku podľa návodu (časť F, krok 4), lebo až ona ukáže, že schváliť viete naozaj len vy.
3. **Rodine môže ísť webová verzia** po tejto skúške zámku, po skúške aktualizácie na skutočnom iPhone (ostala z minulej kontroly) a po doplnení jedného kroku do návodu: prvé ostré vydanie sa samo nespustí, treba kliknúť **Run workflow → `vydanie`** (V1).
4. **Predtým odporúčam opraviť jednu vec (D1):** keď telefónu v obchode dvakrát po sebe vypadne signál, ďalšie odškrtnutie príde druhému až o minútu a pol namiesto 12 sekúnd; nič sa pri tom nestratí.
5. Ostatné nálezy sú drobné (výstraha, ktorá vie v zriedkavom prípade svietiť zbytočne, a tri veci okolo vydávania a rozpočtu servera) a oprava koša drží.

## Nálezy

Kritický ani vysoký nález nie je. Poradie je podľa toho, čo odporúčam urobiť skôr.

| # | Závažnosť | Čo sa môže stať človeku | Kde | Ako overené | Navrhovaná oprava |
| --- | --- | --- | --- | --- | --- |
| D1 | stredná až nízka (meškanie, nič sa nestratí) | **Slabý signál v obchode.** Spojenie, ktoré ticho umrie (telefón stratí signál a nikto mu to neoznámi), spozná aplikácia prvý raz za 12 s. Po druhom takom výpadku za sebou už čaká **33 s** a po treťom **93 s**, a ostane to tak aj po 5 minútach pokoja. Dovtedy moje odškrtnutie nevidí druhý a ja nevidím jeho; pri zozname svieti „Synchronizuje“ a dôvod „pomalé pripojenie“, pri inom zozname toho istého priestoru ďalej „Aktuálne“. Príčina: čakanie na odpoveď sa po každom vypršaní strojnásobí (na pomalej sieti správne), ale rovnako aj pri mŕtvom spojení, a vráti sa až po troch rýchlych odpovediach; po výpadku prídu len dve (dočítanie a potvrdenie). Rozhodnutie 0006 (body 3 a 7) chcelo opak: po návrate nečakať ani 10 s a netvrdiť „Aktuálne“ bez overenia. Pred touto zmenou bolo čakanie pevné, teda vždy ako prvý raz (čítanie pôvodného `spojenie.ts`). | `packages/jadro/src/siet/priestor.ts` r. 517–521 (`#koniec`: `#trpezlivost * 3`), r. 396–410 (`#zmeraj`: návrat až po troch rýchlych); `spojenie.ts` r. 63 (násobí sa aj základných 10 s) | **Zmerané:** `packages/jadro/test/kontrola4/odosielanie-k4.test.ts`, K4-J1 (12 s, 33 s, 93 s, po 5 min pokoja 93 s) a K4-J4 (20., 40., 60., 80. sekunda: jadro hlási „aktuálne“, položku od druhého nevidí; obe položky na oboch zariadeniach po 93 s). | Trpezlivosťou násobiť len tú časť čakania, ktorá závisí od veľkosti toho, čo odchádza alebo má prísť (pri `daj` podľa `najviac`), základných 10 s nechať; malá správa s malou odpoveďou, na ktorú za 10 s nič neprišlo, znamená mŕtve spojenie, nie pomalú sieť, a trpezlivosť sa pri nej nemá zvyšovať. Skúšky autorov E7 (pomalá sieť) musia prechádzať ďalej. Doplniť test „tri mŕtve spojenia za sebou“. |
| V1 | stredná až nízka (návod) | **Návod nehovorí, ako spustiť prvé ostré vydanie.** Keď pomocník doplní adresy v ďalšej žiadosti a verzia ostane 0.1.0, beh po zlúčení napíše „Číslo verzie sa nezvýšilo, nie je čo nasadiť“ a vlastník nemá podľa čoho pokračovať (časť F hovorí len „nechajte `skuska`“, časť G len o žiadosti s vyšším číslom). Opačný prípad: ak budú skutočné adresy už v prvej žiadosti, prvé zlúčenie rovno pripraví **ostré** vydanie a čaká na schválenie skôr, než prebehla skúška zámku; tá sa má robiť na skúšobnom behu. | `docs/prevadzka/navod-vlastnik.md` časti F a G; `scripts/nasadenie.mjs` r. 44–60 (`rozhodni`), r. 79–89 (`verzieZmeny`) | **Zmerané:** `scripts/test/kontrola4/prve-nasadenie.mjs` (skutočný skript `rozhodni` proti náhrade API GitHubu): po zlúčení adries „nič“, `Run workflow → vydanie` prejde; funkcia `rozhodni` pri prvom zlúčení so skutočnými adresami vráti `vydanie`. | Do návodu za časť F doplniť: „Prvé ostré vydanie: keď pomocník doplní adresy a žiadosť zlúčite, **Actions → Nasadenie → Run workflow → `vydanie`**; súhrn povie ‚neviem povedať‘, pri prvom vydaní je to správne.“ A vetu pre pomocníka: skutočné adresy až po skúške zámku. |
| V2 | nízka (známa, zapísaná autormi) | Súhrn pred schválením píše skript, ktorý je sám v repozitári. Kto by do `main` dostal zmenu `scripts/kontrola-zmien.mjs` alebo `nasadenie.mjs`, vie súhrn naučiť mlčať. Autori to píšu vo `vydanie.md` a `kontroly.md` a dávajú nezávislú kontrolu (história `.github` a `scripts`), ale len „občas“. | `scripts/nasadenie.mjs` r. 126–161 (`suhrnZmien`); `docs/prevadzka/vydanie.md` „Nezávislá kontrola“ | Čítanie (autori to sami uvádzajú). | „Občas“ zmeniť na „pri každom vydaní, ktoré hlási ‚nemení sa‘“. Odkaz na porovnanie na GitHube (`compare/…`) dať do súhrnu vždy, aj pri „nemení sa“: tú stránku nepíše repozitár. |
| V3 | nízka | Overenie servera po nasadení zistí len, že **nejaký** server odpovedá správnym protokolom; novú verziu od predošlej nerozozná. Overenie webu porovná každý súbor (to je dobré), ale nie hlavičky: keby sa ochranné hlavičky (CSP) nenasadili, beh ostane zelený. | `scripts/nasadenie.mjs` r. 180–198 (`overServer`), r. 224 (`_headers` sa vynecháva) | Čítanie. | Do výzvy servera alebo na vlastnú adresu dať odtlačok zostavy a porovnať. Pri webe overiť aj hlavičku `content-security-policy` na „/“. |
| D3 | nízka (výstraha klame, nič sa nestratí) | **Výstraha „na zariadení … sú zmeny, ktoré sem ešte neprišli“ svieti, hoci zmeny chodia.** Keď človek na jednom zariadení bez prestávky upravuje striedavo viac poznámok (napríklad si ich upratuje, premenúva, farbí), druhé zariadenie ukáže výstrahu po prvej lehote a nechá ju svietiť, kým prvý neprestane; v skúške od 77. sekundy do konca štvorminútového písania, hoci druhé zariadenie nebolo nikdy viac než 62 s pozadu (čo je bežné zbieranie dávky). „Čakajú od“ pritom ukazuje začiatok celej práce. Príčina: dávka, po ktorej ešte niečo čaká (`zostava`), nechá na serveri starý oznam so starou lehotou a zariadenie ho už neobnoví. Rozhodnutie 0008 sľubuje, že bežné zbieranie neukáže nič. | `packages/jadro/src/siet/ohlasovanie.ts` r. 98–100 („kým zmeny neodídu, platí, čo už server má“); `priestor.ts` r. 1353 (`zostava`), r. 1473 | **Zmerané:** `odosielanie-k4.test.ts`, K4-J5 (jeden oznam `caka` za celé 4 minúty; výstraha 77 s až 243 s; po skončení zmizla). Pri písaní jednej poznámky ani pri zapisovaní zoznamu sa to nestane (čítanie a test autorov E9). | Po prijatej dávke so `zostava` poslať nový oznam s novou lehotou a s vekom najstaršej zmeny, ktorá naozaj ešte čaká (alebo nech server pri takej dávke lehotu predĺži o `este` z nej). Doplniť test so striedavými úpravami. |
| D2 | nízka (rozpočet služby, nie dáta) | Riadok, ktorý server zapíše, keď sa zariadenie odpojí s neodoslanými zmenami, sa **neráta do denného podielu priestoru**: 12 kolobehov „pripoj, oznám, odpoj“ zapísalo 13 riadkov a počítadlá priestoru (`ine`, `den`) sa nepohli. Bráne sa také riadky ohlásia až po 50 a len kým objekt nezaspí. Strop je 30 spojení zariadenia za hodinu a 200 za deň, takže jedno zariadenie tým veľa nenarobí; rovnako sa správa už skôr zápis nového zariadenia. | `server/src/priestor.ts` r. 521–534 (`zanechajPredzvest` volá `nastav` bez `ulozIne`), r. 1066–1084 | **Zmerané:** `server/test/kontrola4/predzvesti-k4.test.ts`, K4-S2 (miestny workerd). | Po zápise zanechanej predzvesti zavolať `ulozIne()`, aby sa riadok rátal do dňa priestoru ako ostatné zápisy mimo radov. |

## Otázka 1: vydávanie

**Ukáže súhrn každú zmenu spôsobu nasadenia?** V tom, čo som skúšal, áno.

- Porovnáva sa s commitom posledného behu z `main`, ktorý bol schválený v prostredí `release` a v ktorom prešiel krok nasadenia; porovnávajú sa dva stavy (`git diff`), nie história. **Iný spôsob zlúčenia, skoršia žiadosť, presun, zmazanie ani nový súbor na neznámom mieste** sa preto nestratia. **Zmerané:** skúšky autorov `scripts/test/suhrn-zmien.test.mjs` (9 prípadov vrátane troch, v ktorých súhrn minule klamal) prešli.
- Zoznam je obrátený: hlási sa **všetko okrem** bežného obsahu (kód aplikácie a servera, texty, testy, dokumentácia). Čítaním som prešiel, čo beží v úlohách s kľúčom (`nasad`, `vydaj`) a čo si tieto skripty načítavajú: nič z „bežného obsahu“ sa v nich nespúšťa. Stráži to aj test autorov („strážené je všetko, čo beží s kľúčmi“, prešiel).
- **Chýbajúci alebo podvrhnutý údaj o poslednom nasadení:** keď sa nedá zistiť, chýba, ukazuje na commit, ktorý v repozitári nie je, alebo GitHub neodpovie, súhrn napíše „Pozor, neviem povedať“, nikdy „nemení sa“. **Zmerané:** test autorov a moja skúška `prve-nasadenie.mjs`, krok 7. Aby sa údaj posunul, musí vlastník schváliť beh, v ktorom naozaj prešiel krok nasadenia webu; skúšobný beh sa neráta (čítanie `posledneNasadenie` a test autorov).
- Zvyšok je V2 (skript súhrnu je sám súčasťou repozitára).

**Dostane sa niektorá úloha ku kľúču, ktorý jej nepatrí?** Nie, pokiaľ platí kontrola pravidiel. **Zmerané:** `scripts/test/kontrola4/pravidla-kluce.mjs`, 13 pokusov (úloha webu číta podpisový kľúč, všetky tajomstvá naraz, iné prostredie, úloha bez schválenia si vezme prostredie, iný alebo nový workflow s prostredím, právo na zápis): kontrola zastavila všetky, aj keby si útočník prepísal odtlačok úlohy. Skúšky autorov `pravidla.test.mjs` prešli; `node scripts/kontrola-pravidiel.mjs .` nad dnešným stavom: 475 súborov v poriadku. Podpisový kľúč je vo vlastnom prostredí `release-android`, kľúč Cloudflare v `release` (nález U4 z minula je zavretý).

**Môže overenie po nasadení klamať?** Web nie: každý súbor sa stiahne a porovná, „/“ podľa značky zostavy a mien súborov (skúšky autorov `over-web.test.mjs` prešli). Server v úzkom zmysle áno, pozri V3.

**Sedí návod s kódom?** Mená prostredí, tajomstiev (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `ANDROID_KLUC_BASE64`, `ANDROID_KLUC_HESLO`), povinnej kontroly (`kontroly`), nastavenia prostredia, ktoré kód pred behom overuje (schvaľovateľ, len vetva `main`, správca nesmie obísť), prvá veta súhrnu aj text pri prvom behu („neviem povedať“) sedia s kódom (čítanie; text súhrnu zmeraný). Chýba krok prvého ostrého vydania (V1).

**Prejde prvé nasadenie?** Áno, v tom, čo sa dá skúsiť miestne. **Zmerané:**

- `prve-nasadenie.mjs` (skutočný skript `rozhodni`): prvé zlúčenie do `main` s adresami `.invalid` nič nenasadí a povie prečo; bez prostredia `release` tiež; `Run workflow → skuska` prejde so súhrnom „neviem povedať“ (aj keď GitHub nepošle údaj o obchádzaní správcom); po doplnení adries prejde `Run workflow → vydanie`.
- Príkazy nasadenia z úlohy `nasad` s nástrojom zo zámku (wrangler 4.173.1) a s pridaným `--dry-run` (nič sa nenahralo): server, web aj stránka skončili bez chyby, voľby `--no-bundle` a `--no-autoconfig` nástroj pozná.
- Vzorka dát 0.1.0 sedí s dnešným kódom aj v prísnom režime (`VZORKA_PRESNE=ano`, `zlate.test.ts`, 19 testov). Zoznam povinných testov z `main` (107) je celý v dnešnom (158), prvú žiadosť kontrola stavov nezablokuje.

## Otázka 2: dáta rodiny

**Môže sa zmena stratiť?** Cestu k strate som nenašiel. Zmena je v zariadení uložená skôr, než sa o nej dozvie plánovač odosielania; plánovač, spánok spojenia ani oznamy na uložených dátach nič nemenia.

**Môže sa zaseknúť alebo neodísť?**

- **Spánok a prebudenie, pozadie na telefóne:** telefón, ktorý odišiel do pozadia uprostred pomalej dávky (1 kB/s), mal po 30 minútach zmeny stále u seba, druhé zariadenie o nich vedelo (výstraha s kódom 2 a počtom 2) a po návrate všetko odišlo a výstraha zmizla. **Zmerané:** K4-J2. Skúšky autorov E6 (odchod, rýchly návrat v siedmich časoch) prešli.
- **Pomalá sieť a slabý signál:** skúšky autorov E7 a E12 prešli (veľká dávka aj veľký účet sa na 1 až 3 kB/s prenesú; pokusy, ktoré na server nedošli, sa skúšajú každých 30 s). Vedľajší účinok opravy pomalej siete je nález **D1**.
- **Dávky:** poznámka môže čakať až 3 minúty, keď nikto iný nie je pripojený (podľa 0006, zámer). Pri zatvorení okna na počítači uprostred písania ostane posledný úsek v počítači do ďalšieho otvorenia; otázka „Opustiť stránku?“ sa ukáže len pri nákupnom zozname. Druhé zariadenie o tom dostane výstrahu, ak písanie trvalo aspoň 10 s. Čítanie; je to opísané v 0006 a 0008, nie je to nález.
- **Plný server:** skúšky autorov V14, V19, V20 a E10 prešli (nový priestor má prvý týždeň menší denný podiel, zvyšok odíde po polnoci; obnovenie z koša prejde aj pri plnom mieste).

**Kôš K1 a K2.** Oprava drží. Skúška prvého recenzenta `k1-kos.test.ts`, ktorá zlyhávala, kým chyba trvala, dnes **prechádza** (3 testy, zmerané): server zopakovaním starého náhrobku poznámku nezmaže (K1a) a pri hodinách o 5 dní popredu alebo pozadu nevznikne falošné podozrenie a zmazanie sa po lehote dokončí všade (K1b, dva prípady). Prešli aj skúšky autorov v `synchronizacia.test.ts`. Čas z náhrobku sa berie, len keď je to zmazanie, ktoré v dokumente stále platí; čas „toto zmazanie som uvidel“ je viazaný na konkrétne zmazanie a po obnovení sa ráta nanovo (čítanie `prijimac.ts` r. 494–505, `spravca.ts` r. 446–447, `projekcie.ts` `platneZmazania`). Cestu, ktorou by server 30 dní skrátil, som nenašiel.

**Vie server alebo iný člen cez nové správy zariadenie zaseknúť, zahltiť, oklamať alebo sa dozvedieť viac?**

- **Zaseknúť alebo niečo stratiť: nie.** Server dve minúty posielal vymyslené `pritomni` (aj najväčšie možné čísla), stovku vymyslených predzvestí za sekundu vrátane takých, čo sa tvárili ako moje, a chyby na oznamy. Poznámka aj položka zoznamu odišli a prišli druhému, zariadenie skončilo v stave „synchronizované“ a samo poslalo 40 oznamov za 120 s (pod stropom 30 za minútu). **Zmerané:** K4-J3. Správa `pritomni` vie odoslanie poznámky alebo odškrtnutia v obchode posunúť najviac na 3 minúty, pridanú položku zoznamu vôbec (čítanie `planovac.ts`).
- **Oklamať: len výstrahou.** Server vie ukázať vymyslené výstrahy (v skúške ich zariadenie ukazovalo 58) alebo skutočné zatajiť. Autori to v 0008 píšu; výstraha nemá žiadne tlačidlo a nič sa ňou neriadi (čítanie `Predzvesti.svelte`). Odporúčam časom ukázať najviac niekoľko a pri vlastnom účte len zariadenia, ktoré aplikácia pozná.
- **Iný člen:** oznam smie poslať len do okruhu, na ktorý má právo, najviac 30 za minútu; dieťa oznamy okruhu dospelých nedostane (test autorov E10, prešiel). Najväčší možný oznam v oboch okruhoch sa zmestí do prílohy spojenia a prežije uspatie objektu (**zmerané** v miestnom workerd, K4-S1).
- **Súkromie:** zásady (`sukromie.html`) hovoria, že server vidí pripojené zariadenia a rodine povie ich počet, a že vie, koľko zmien ktoré zariadenie neodoslalo, ktorých obálok sa týkajú a prečo, a povie to mojim zariadeniam a tým v rodine, komu sú určené. To sedí s kódom (čítanie `server/src/priestor.ts` `ohlasPritomnych`, `predzvestiPre`). Dve drobnosti: server sa dozvie aj **ako dlho** zmeny čakajú (teda približne kedy človek začal písať), čo veta v zásadách výslovne nehovorí; a „najviac 30 dní“ platí od najbližšieho prihlásenia kohokoľvek do priestoru, riadok sa sám od seba nemaže. Nepovažujem to za nález, stačí veta v zásadách.

**Ostane výstraha visieť alebo klame?** Visieť neostane, klamať vie v jednom prípade (D3). Po odoslaní zmizne (K4-J2, skúšky autorov E7 až E9), po návrate zariadenia, ktoré už nič poslať nemá, sa zruší (E8). Visieť ostane, keď sa zariadenie s neodoslanými zmenami už nikdy nezapne: po 14 dňoch stíchne, po 30 dňoch ju server zabudne (zámer). Príčina 5, 6 alebo 7 po opätovnom pripojení ostane, kým zmeny naozaj neodídu, aj keď prekážka už pominula (čítanie; krátko a neškodne).

## Čo obstálo

- Súhrn pred schválením v skúšaných prípadoch neklame a pri neistote varuje (U3 z minula zavreté, zvyšok je V2).
- Každá úloha len so svojím kľúčom a prostredím (U4 zavreté); 13 pokusov o obídenie zastavených.
- Overenie webu po nasadení porovná každý súbor (U11a zavreté).
- Návrat na verziu, ktorá fungovala, po dvoch zlých vydaniach (U7): moja minulá skúška dnes ukazuje opravené správanie („ostala A, návrat vedie na A“; zmerané, `sw-navrat-z-kontroly3.test.ts`, test Q2-W1 preto „zlyhá“, lebo čakal starú chybu).
- Kôš (K1, K2), „Napíš nám“ (K3: súčet plnej schránky sa po uspaní neprepočítava; čítanie a testy autorov).
- Plánovač odosielania, spánok spojenia a oznamy nesiahajú na uložené dáta; hostilné správy servera odosielanie nezastavia.
- Skúšky autorov, ktoré som spustil a prešli (**zmerané**): `suhrn-zmien`, `over-web`, `nasadenie`, `pravidla` (137), `pomocny-skript`, `skusobna`, `vydanie-android` (43), `zlate` v prísnom režime (19), `odosielanie` a `predzvesti` (20), `synchronizacia` a `rodina` (97), `protokol` (23), `server/test/priestor` a `odkazy` (81), `app/src/lib/aktualizacia.test.ts` a `app/test/stranka.test.ts` (35). Žiadna nezlyhala.

## Čo som nekontroloval

- **Skutočný GitHub a Cloudflare.** Nič som nenasadzoval a na GitHub nesiahal. Neoverené ostáva: či token behu s právom `actions: read` smie čítať prostredia a schválenia (ak nie, prvý skúšobný beh skončí chybou hneď v úlohe „Čo sa má nasadiť“ a nič sa nenasadí); či beh čakajúci na schválenie drží radu `nasadenie` pre ďalší beh; či kľúč s jediným oprávnením „Workers Scripts: Edit“ stačí aj na nahranie súborov webu (skúšobný program to neoverí, ten súbory nemá); skúška zámku (U5 z minula) a nemennosť vydaní.
- **Skutočné zariadenia:** iPhone, Android, správanie prehliadačov pri strate signálu a pri zatváraní okna. Otvorené z minula ostáva aj návrat stránky z pamäte prehliadača (tlačidlo späť po odchode na cudzí odkaz); teraz, keď telefón pri odchode do pozadia spojenie zatvára, sa stránka do tej pamäte môže dostať častejšie. Neskúmal som to.
- **Celý beh `pnpm run typy`, `pnpm run test` a zostavu aplikácie** som nespúšťal (stroj je spoločný); spustil som vymenované súbory. Či je posledný beh Kontrol a Skúšobne na GitHube zelený, som nezisťoval.
- **Android:** `Aktualizacia.kt`, `Stahovanie.kt`, `ObalPlugin.kt`, `android-most.ts`, `aktualizacia.ts`, odtlačky knižníc Gradle (U1, U2, U8, U9, U11f) a `android.yml` som nečítal; neboli v otázkach.
- **Obrazovky a prístupnosť** (väčšina súborov v `app/src`), preklady, `skusky/*.py`, `packages/jadro/src/dokumenty/spravca.ts` a `ulozisko/databaza.ts` okrem miest, ktoré sa týkajú koša.
- **Výpočty úspor v 0006** a čísla v dokumentoch som znova nepočítal.
- **Druhý projekt na tom istom účte Cloudflare** (0004 ho spomína). Jeho kľúč na nasadenie vie prepísať aj túto aplikáciu, lebo kľúč sa na jeden Worker obmedziť nedá; autori to v 0004 uvádzajú ako prijaté riziko. Jeho postup vydávania som nevidel a platí preň to isté, čo pre tento.

## Moje skúšky

Všetky sú v miestna kópia recenzenta, necommitované. Skúšky **zapisujú, čo som nameral** (prejdú, kým zistené správanie trvá, a čísla vypíšu); po oprave D1, D2 a D3 z nich treba spraviť skúšky s očakávaním (K4-J5 má na konci len kontrolu, že výstraha po skončení zmizne).

| Súbor | Čo meria | Ako spustiť |
| --- | --- | --- |
| `packages/jadro/test/kontrola4/odosielanie-k4.test.ts` | D1 (K4-J1, K4-J4), pozadie na pomalej sieti (K4-J2), vymyslené správy servera (K4-J3), D3 (K4-J5) | `npx vitest run --project jadro packages/jadro/test/kontrola4/odosielanie-k4.test.ts --silent=false` |
| `packages/jadro/test/kontrola4/k1-kos.test.ts` | kôš K1, K2 (kópia skúšky prvého recenzenta; má prejsť) | `npx vitest run --project jadro packages/jadro/test/kontrola4/k1-kos.test.ts` |
| `server/test/kontrola4/predzvesti-k4.test.ts` | veľkosť prílohy spojenia (K4-S1), D2 (K4-S2) | `npx vitest run --project server server/test/kontrola4/predzvesti-k4.test.ts --silent=false` |
| `scripts/test/kontrola4/prve-nasadenie.mjs` | prvé nasadenie krok za krokom, V1 | `node scripts/test/kontrola4/prve-nasadenie.mjs` |
| `scripts/test/kontrola4/pravidla-kluce.mjs` | 13 pokusov dostať sa ku kľúču | `node scripts/test/kontrola4/pravidla-kluce.mjs` |
| `scripts/test/kontrola4/sw-navrat-z-kontroly3.test.ts` | U7 po oprave (kópia minulej skúšky; Q2-W1 „zlyhá“, lebo chyba už nie je) | `npx vitest run --project scripts scripts/test/kontrola4/sw-navrat-z-kontroly3.test.ts` |

Podozrenia, ktoré skúška alebo čítanie **vyvrátili**: predzvesť pretečie prílohu spojenia a zhodí ho (zmestí sa); server vymyslenými správami zastaví odosielanie alebo rozpúta lavínu oznamov (nie); telefón v pozadí nechá zmenu navždy u seba (po návrate odíde); druhé zmazanie tej istej poznámky skráti 30 dní (oprava drží); prvé nasadenie sa zablokuje na vzorke dát alebo na zozname povinných testov (nie).

## Zdroje vyhľadávania

Jedno vyhľadávanie (veľkosť prílohy spojenia v Durable Objects) vrátilo len názvy a adresy stránok [Cloudflare o WebSocketoch v Durable Objects](https://developers.cloudflare.com/durable-objects/api/websockets) a [o limitoch](https://developers.cloudflare.com/durable-objects/platform/limits/index.md); obsah som neotváral, preto som veľkosť zmeral v miestnom workerd.
