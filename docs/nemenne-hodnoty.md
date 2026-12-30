# Nemenné hodnoty

- Stav: 29. 12. 2026 · stráži ho test V10 (`docs/testy-jadra.md`)
- **Kým aplikáciu nedostane rodina, tieto hodnoty sa smú zmeniť; potom už nie.** Zmena vymaže ľuďom miestne dáta alebo im znemožní aktualizáciu.
- Riadky označené (A) závisia od vlastnej domény `poznamkovnik.app`, kúpenej 28. 12. 2026 (0004). Čítajú sa z `adresy.json`. **Doména sa musí každý rok predĺžiť;** keby prepadla, prestane fungovať všetko nižšie a cudzí by na nej mohol podávať vlastnú aplikáciu.

## Adresy

| Hodnota | Kde sa nastavuje | Čo sa stane pri zmene |
| --- | --- | --- |
| (A) webová aplikácia: `https://app.poznamkovnik.app` | Worker `poznamkovnik-app` | **iPhone a prehliadače začnú s prázdnou aplikáciou** (IndexedDB je viazaná na pôvod); vráti sa len to, čo bolo synchronizované |
| (A) synchronizácia: `https://sync.poznamkovnik.app` (`wss://` pre spojenia) | Worker `poznamkovnik-sync`; `MoznostiJadra.server` | staršie verzie aplikácie sa nepripoja, kým sa neaktualizujú; stará adresa musí bežať súbežne |
| (A) stránka s odkazmi: `https://poznamkovnik.app` | Worker `poznamkovnik` | prestanú platiť rozoslané odkazy |
| (A) skúšobný server: `https://sync-skuska.poznamkovnik.app` | len skúšobné zostavy | nič pre používateľov |
| cesty synchronizácie: `/s/`, `/k/`, `/p/`, `/o/` (odkazy autorovi, 0005) | Worker `poznamkovnik-sync` | staršie verzie sa nepripoja |
| Windows a Android – informácia o verzii: `https://github.com/tarzanislav/poznamkovnik/releases/latest/download/verzia.json` | `Aktualizacia.kt`, `src-tauri/src/windows/stahovanie.rs` | nainštalované aplikácie sa prestanú aktualizovať; preto sa repozitár nepremenuje ani nepresunie |

## Aplikácia (Tauri: Windows a Android) – až po prvej, webovej verzii

| Hodnota | Kde | Prečo práve takto |
| --- | --- | --- |
| `identifier`: **`app.poznamkovnik`** | `tauri.conf.json` | Tvar obrátenej domény; doménu na to netreba vlastniť. Tauri dovoľuje písmená, číslice, pomlčku a bodku a žiada jedinečnosť ([Tauri – konfigurácia](https://v2.tauri.app/reference/config/)). Android je prísnejší: aspoň dve časti, každá sa začína písmenom, len písmená, číslice a podčiarkovník ([Android – application ID](https://developer.android.com/build/configure-app-module)). Preto bez pomlčky a bez diakritiky. Nekončí sa na `.app`. |
| Android `applicationId` a `namespace`: `app.poznamkovnik` | projekt Androidu (vzniká z `identifier`) | Android: po zverejnení sa nikdy nemení; s iným Id je to pre systém iná aplikácia a aktualizácia neprejde. |
| `useHttpsScheme`: **`true`** | `tauri.conf.json`, okno | Na Windows a Androide rozhoduje medzi `https://<schéma>.localhost` a `http://…`; predvolená hodnota je `false`. Podľa dokumentácie Tauri zmena medzi vydaniami zmení umiestnenie IndexedDB, cookies a localStorage a aplikácia sa k starým dátam nedostane. Volíme `https`, aby pôvod bol bezpečný kontext. |
| `androidTauriProtocolHostname`: **nenastavené** | `tauri.conf.json` | Nastavenie by aplikáciu na Androide podávalo z `https://<hostname>`; podľa dokumentácie jeho nastavenie alebo zmena zmení pôvod a aplikácia stratí prístup k starým dátam. Adresu webu sem nedávame, aby sa pôvod aplikácie v telefóne nezhodoval s webovou aplikáciou. |
| pôvod aplikácie vo WebView: `https://tauri.localhost` (Windows aj Android) | vyplýva z dvoch riadkov vyššie | Jediný pôvod okrem webovej aplikácie, ktorý server povolí. Presný tvar je overený v emulátore Androidu aj na skutočnom Windows. |
| `productName`: `Poznámkovník`; názov spustiteľného súboru `poznamkovnik` | `tauri.conf.json` (`productName`), `tauri.windows.conf.json` (`mainBinaryName`) | Podľa názvu vzniká priečinok inštalácie a odkaz v ponuke Štart; zmena by nechala starú inštaláciu vedľa novej. Diakritika v priečinku inštalácie inštalátoru, inštalácii cez staršiu verziu ani odinštalovaniu neprekáža (`windows.yml`). |
| inštalácia Windows: pre jedného používateľa (`currentUser`), vydavateľ `Poznámkovník` | `tauri.windows.conf.json`, NSIS | prechod na inštaláciu pre všetkých by vytvoril druhú inštaláciu; podľa vydavateľa si inštalátor pamätá priečinok |
| Windows, kľúče: súbory `%LOCALAPPDATA%\app.poznamkovnik\uschova\<meno>.bin`, prvý bajt je verzia `1`, zvyšok DPAPI s prídavnými bajtmi `poznamkovnik-uschova-1|<meno>` | `src-tauri/src/windows/uschova.rs` | po zmene sa účet v počítači neotvorí |
| Windows, dáta: `%LOCALAPPDATA%\app.poznamkovnik\EBWebView` | určuje Tauri z `identifier` | iný priečinok = prázdna aplikácia |
| Windows, jedna bežiaca aplikácia: zámok `Local\app.poznamkovnik`, značky s príponou `.ukaz` a `.ukonci`, prepínače `--na-pozadi` a `--ukonci` | `src-tauri/src/windows/system.rs`, `src-tauri/nsis/ukony.nsh` | nová verzia by sa otvorila popri starej a inštalátor by starú nevedel ukončiť; `--na-pozadi` je zapísaný v počítači každého, kto si zapol spúšťanie s Windows |
| Windows, spúšťanie po prihlásení: hodnota `Poznámkovník` v kľúči registra `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` | `src-tauri/src/windows/system.rs` | staré spúšťanie by ostalo; odinštalovanie maže práve túto hodnotu |
| Windows, nastavenia zariadenia `m12.skratka` (`{ ctrl, alt, shift, kod }` alebo `null`), `m12.obsadena`, `m12.zavrete` | `app/src/moduly/windows` | vlastná skratka by sa vrátila na predvolenú a vypnutá by sa zapla |
| podpisový kľúč Androidu aj verzií pre Windows | prostredie `release-android`, dve zálohy u vlastníka ([android-kluc.md](prevadzka/android-kluc.md)); odtlačok certifikátu v `src-tauri/podpis.json` (zatiaľ prázdny) | bez neho sa Android ani Windows nedá aktualizovať |
| Windows, nová verzia: časť `windows` vo `verzia.json` (`verzia`, `velkost`, `sha256`, `certifikat`, `podpis`), podpísaný text `poznamkovnik-windows-1\n<verzia>\n<veľkosť>\n<sha256>\n`, RSA PKCS #1 v1.5 so SHA-256; súbor `Poznamkovnik-Windows.exe` | `src-tauri/src/windows/aktualizacia.rs`, `scripts/vydanie-android.mjs` | nainštalované aplikácie by novú verziu odmietli a každý by ju musel inštalovať ručne |
| Android: `allowBackup="false"` a pravidlá, ktoré vylúčia všetko zo zálohy aj z prenosu | manifest Androidu | zapnutie by skopírovalo kľúče do zálohy Google (0003 §8) |

## Webová aplikácia (iPhone, prehliadač)

| Hodnota | Kde | Prečo |
| --- | --- | --- |
| manifest: `id` = `/`, `start_url` = `/`, `scope` = `/` | `manifest.webmanifest` | zmena `id` urobí z nainštalovanej aplikácie pre prehliadač inú aplikáciu |
| cesta pomocného skriptu: `/sw.js`, rozsah `/` | web | starý skript na inej ceste by ostal zaregistrovaný a podával starú verziu |
| správy pomocnému skriptu: `prevezmi`, `vrat`, `stav`, `{ doplnit }`, `ukazane`, `{ vyzva }`; od neho `ukazane` a `{ otvor }`; zásobárne `poznamkovnik-<verzia>` a `poznamkovnik-stav` so záznamami `/aktivna`, `/predosla`, `/pouzi`, `/ukazane`, `/vyzva` | `app/zostavenie/sw.js` | stará stránka hovorí s novým skriptom; keby jej nerozumel, nová verzia by sa neprevzala alebo by nefungovala záchrana |
| text upozornenia, ktorý si zariadenia posielajú: `notification { title, body, lang, navigate, tag, silent?, data: { kluc, kedy, zmeskane } }`, `web_push: 8030`, `mutable: true`; balík 1 126 bajtov, text doplnený na 1 024 | jadro (`pripomienky/obsah.ts`, `balik.ts`), `app/zostavenie/sw.js`, server | balík vyrobí jedno zariadenie a ukáže iné, možno o mesiac staršou verziou skriptu; inú dĺžku server odmietne |
| otázka medzi oknami: kanál `poznamkovnik-pokoj` (`{ otazka }` → `{ odpoved, robi }`) a spoločný zámok `poznamkovnik-okno` | `app/src/lib/pokoj.ts` | okná môžu mať rôznu verziu; okno, ktoré neodpovie, zastaví samočinnú aktualizáciu |

## Miestne úložisko a kód

| Hodnota | Kde | Prečo |
| --- | --- | --- |
| databáza IndexedDB: **`poznamkovnik`** | jadro | iné meno = prázdna aplikácia |
| obchody: `dokumenty`, `snimky`, `zmeny`, `odlozene`, `priestory`, `clenstvo`, `prilohy`, `miestne`, `kluce` | jadro (0002 §4.4) | premenovanie je strata dát; nový obchod sa smie len pridať novým krokom na konci `KROKY` (0001 §7); vydaný krok sa nemení |
| záznam `uloziste-citatel-min` v obchode `miestne` | jadro (`ulozisko/databaza.ts`) | staršia verzia podľa neho zistí, že úložisko nevie čítať, a nič nezmaže |
| zámok: `poznamkovnik-jadro` | `navigator.locks` | iné meno by dovolilo dve jadrá naraz (stará a nová verzia v dvoch záložkách) |
| mená v úschove: `zariadenie` (koreň účtu a kľúče zariadenia v jednom zázname, aby sa ukladali naraz; `novy_kod` len pri účte, ktorý v zariadení vznikol), `zachranny-kod`, `stary_ucet`, `rodina` (spoločné zariadenie) | implementácie `Uschova` | iné meno = účet sa po aktualizácii nenájde |
| reťazce účelu `pn1-…`, predpona QR `PN1:` | 0003 §2.1, §5.2 | zmena znamená iné kľúče a Id; nový význam dostane nový reťazec (`pn2-…`) |
| podpísané a zapečatené formáty: karta, osvedčenie, obálka, záznam reťaze, balík kľúča (`okruh`, `epocha`, `n`, hlava, `vznik`, odtlačok kľúča, príjemca, podpisujúci, podpis, zapečatený kľúč), záchranná záloha | `packages/protokol/src/podpisy.ts`; vzorky v `packages/jadro/test/vektory` | zmena znamená, že zariadenia a server prestanú čítať, čo už majú uložené. Balík kľúča dostal pole `vznik` 22. 12. 2026, ešte pred prvým nasadením. |
| správy párovania: polia `typ`, `zavazok`, `cislo`, `kx`, `rola`, `som` a polia predstavenia; kľúče úvodu a kľúče po čísliciach (0003 §5.2) | `packages/jadro/src/ucet/relacia.ts`, `sifrovanie/parovanie.ts`; vzorky v `packages/jadro/test/vektory` | nikde sa neukladajú, ale telefón a počítač s rôznou verziou aplikácie by sa nespárovali. Čerstvý kľúč `kx` pribudol 23. 12. 2026, ešte pred prvým nasadením. Neskoršia zmena musí zvýšiť verziu v QR kóde. |
| kľúče autora: HKDF z koreňa účtu s účelmi `pn1-autor-kx` (X25519, číta odkazy) a `pn1-autor-podpis` (Ed25519, vyberá ich zo servera); verejná časť je v `odkazy.json` | jadro (`odkazy/obsah.ts`), 0005 | iný účel alebo iný účet autora = odkazy, ktoré už ľudia poslali, neprečíta nikto; aplikácie so starým kľúčom sa musia najprv aktualizovať |
| zapečatený odkaz a odpoveď (`pn1-odkaz-id`, `pn1-odkaz`, `pn1-odpoved`, veľkosti 1 000, 4 000 a 12 000 bajtov) | `packages/protokol/src/odkazy.ts` | staršia aplikácia by odpoveď neprečítala; nový tvar dostane nové číslo verzie |
| pevné Id: `zosit-domov` (`zosit-rodina`, `zosit-skola` a `zosit-ja` boli do 23. 12. 2026, pred prvým nasadením; nepoužiť znova na nič iné); rozlíšenie `predvoleny` pre predvolený zoznam | 0001 §5 | zmena by predvolený zošit a zoznam zdvojila |
| kľúč `zaznelo` v obchode `miestne` a tvar kľúča upozornenia `<id>\|<výskyt>\|<krok>` (výskyt `RRRR-MM-DD` alebo `RRRR-MM-DDTHH:MM`; krok sú minúty pred termínom, záporné po ňom, `o<čas>` pri odložení, pri termíne počet dní alebo `znova`; pri dôležitom dni je `<id>` buď `<Id osoby>:narodeniny`, `<Id osoby>:meniny`, alebo Id výročia a krok počet dní) | jadro (`pripomienky/plan.ts`), 0009 | po zmene by po aktualizácii všetko, čo už zaznelo, zaznelo ešte raz |
| Android, pripomienky: priečinok `budiky` a kľúč Keystore `poznamkovnik-budiky`, tvar uloženého plánu (`ticho` a cieľ `dni/<Id>` pribudli s 0011, ako voliteľné), druh upozornení `pripomienky`, trieda `BudikyPrijimac` a akcia `app.poznamkovnik.ZVONI` | `Budiky.kt`, `UschovaKlucov.kt` | po aktualizácii zvoní telefón podľa plánu, ktorý uložila stará verzia, skôr než človek aplikáciu otvorí; nový tvar preto musí prečítať aj starý. Iný druh upozornení by človeku zabudol nastavený zvuk. |
| kľúč `telefon-vypnuty` v obchode `miestne` | jadro (`jadro.ts`) | upozornenia, ktoré človek na telefóne vypol, by sa po aktualizácii zapli |
| upozornenia do zavretej aplikácie: kľúč `dorucovanie` v obchode `miestne`; polia `odber` a `odozvy` v zázname zariadenia v dokumente `ucet`; Id budíka = prvých 8 bajtov HMAC kľúčom `pn1-budik` | jadro (`pripomienky/dorucovanie.ts`, `ucet/dokument.ts`), 0009 B1 | ostatné zariadenia účtu by odber nenašli a pripomienky by na zavretý telefón prestali chodiť; iné Id by si dve verzie prepisovali dookola |
| správy `budiky` (14) a `budiky_mam` (77); zoznam hostiteľov služieb prehliadačov sa smie len rozširovať | `packages/protokol/src/spravy.ts`, `budiky.ts` | staršie aplikácie a server by si nerozumeli; po odobratí hostiteľa by odbery na ňom prestali platiť |
| riadok `budiky` v tabuľke `meta` súkromného priestoru a jeho tvar | server (`budiky.ts`) | po zmene by server uložené upozornenia nedoručil; aplikácie by ich nahrali až pri ďalšom otvorení |
| zvonček nákupu (0019): správy `zvoncek` (15), `zazvon` (16), `videne` (17) a `zvoncek_mam` (78); kľúč upozornenia `nakup` v balíku | `packages/protokol/src/spravy.ts`, `zvoncek.ts`, `sw.js` | server a staršie aplikácie by si nerozumeli; balík na serveri vznikol v predošlej verzii a musí mu rozumieť aj ďalší pomocný skript |
| riadky `zvoncek:<zariadenie>` a `zvonenia` v tabuľke `meta` rodiny a ich tvar | server (`zvoncek.ts`) | po zmene by zavreté telefóny prestali zvoniť, kým sa aplikácia znova neotvorí |
| kľúč `zvoncek` v obchode `miestne` a kľúče nastavení zariadenia `nakup-zvoni` (`nie`, `raz`, `opakovane`) a `nakup-ponuka`; odtlačok zvončeka kľúčom `pn1-zvoncek` | jadro (`pripomienky/zvoncek.ts`) | videné veci by boli zase nové, vypnuté zvonenie by sa zaplo a každé zariadenie by zvonček nahralo znova |
| pripomienky a termíny: druhy dokumentov `pripomienky` a `terminy`, rovnomenné koreňové mapy, mená polí, časti RRULE, hodnoty `true` a `false` v `posunute_na` a `zmazane = 1` a `2` pri presunutom zázname | 0001 §4.2, §4.3 a §5 (M7) | staršie zariadenia v rodine by záznamy nečítali alebo pokazili; nový význam dostane nové pole |
| dôležité dni: druh dokumentu `ludia` len v súkromnom priestore, koreňové mapy `osoby`, `prilezitosti`, `darceky`, `plany`, mená polí a hodnoty `druh` a `stav`; Id modulu `dni`; cesty `#/dni/<Id>` a `#/dni/plan/<Id>` | 0001 §5 (M8), 0011 | staršie zariadenia by záznamy nečítali alebo pokazili; staršie upozornenie by po ťuknutí nikam neviedlo |
| `UID` v súbore .ics: `<id>@poznamkovnik` | jadro (`pripomienky/ics.ts`) | pri ďalšom vývoze by sa veci v kalendári človeka zdvojili |
| kľúč `poznamkovnik-start` v `localStorage` (`prehlad` alebo `poznamky`; chýba = človek o Prehľade ešte nevie) a nastavenia zariadenia `m15.rozlozenie`, `m15.krajina`, `m15.obec`, `m15.predpoved`; Id panelov v `app/src/moduly/prehlad/panely.ts` | 0010 | po zmene by sa stratilo poradie panelov a karta „Nové“ by sa ukázala znova |
| recepty: druhy dokumentov `recept` a `jedalnicek`, kľúč týždňa (dátum pondelka) a jedla `RRRR-MM-DD\|<jedlo dňa>`, Id mier (`lyzica`, `hrncek`, `stipka`…) v `app/src/moduly/recepty/jednotky.ts`, polia `z_receptov` a `mnozstvo.rucne` pri veci na zozname | 0001 §5 (M13), 0012 | staršie zariadenia v rodine by jedlo alebo mieru nenašli a suroviny by sa na zozname zdvojili |
| predpona `zb-` a kľúče receptov v `obsah/recepty/zbierka.json` (v kópii sú ako `kopia_z`) | 0012 | aplikácia by nespoznala, že recept už človek má, a pridala by ho druhý raz |
| rozpočet: druhy dokumentov `rozpocet-zaklad` a `rozpocet` a rozlíšenie `<Id rozpočtu>\|<rok>`; Id vstavaných kategórií (`potraviny`, `byvanie`, … `ine_prijmy`); Id výdavku z platby `<Id platby>:<RRRR-MM>`, druhý v tom istom mesiaci a pri neznámom opakovaní `<Id platby>:<deň splatnosti>`; polia `prevzate`, `zaciatky`, `posunute_na` (`<deň>\|<značka>`), `zaplatene`, `mena_zo_zaciatku`, `z_ineho_roka`; kľúč upozornenia na platbu `<Id platby>\|<deň splatnosti>\|<dní vopred>` a na limit `<Id rozpočtu>:<kategória>\|<začiatok mesiaca>\|<80 alebo 100>`; Id modulu a panela `rozpocet`, cesta `#/rozpocet/platby/<Id>`, nastavenie zariadenia `m14.rozpocet` | 0001 §5 (M14), 0013 | dvaja by písali do rôznych rozpočtov, zaplatená platba by sa zapísala dvakrát a čo už zaznelo, zaznelo by znova |
| nápady: druh dokumentu a koreňová mapa `napady` len v súkromnom priestore, mená polí a hodnoty `stav`; kľúč upozornenia `<Id nápadu>\|<chvíľa v ms>\|0`; Id modulu a panela `napady`, cesta `#/napady/<Id>`; nastavenia zariadenia `m9.prezretie`, `m9.spomienky`, `m3.diktovanie`, `m3.navod` | 0001 §5 (M9), 0014 | staršie zariadenia by nápady nečítali, pripomenutý nápad by sa ozval znova a vypnutý mikrofón by sa vrátil |
| fotky: druh dokumentu `fotka`, rozlíšenie `<Id poznámky>\|<Id fotky>` a číslo vydania, koreňové mapy `hlavicka` a `obrazok` a mená polí; polia `pre_vsetkych`, `pridane` a `otocenie` v `prilohy_info` | 0001 §9, 0017 | staršie zariadenia v rodine by fotku nenašli, a s iným rozlíšením by tá istá fotka zabrala miesto dvakrát |
| kľúč `poznamkovnik-casovace` v `localStorage`, nastavenie zariadenia `m13.varenie`, Id panela `varime` | 0012 | bežiaci časovač a rozrobené varenie by sa po aktualizácii stratili |
| Android: prijímač `app.poznamkovnik.PlochaNakup`, služba `app.poznamkovnik.PozadieSluzba` s úlohami 7 a 8, úschova `plocha` so záznamom `obsah` | 0020 | nákup by po aktualizácii zmizol z plochy telefónu a zašifrovaný zoznam by v ňom ostal ležať |
| triedy Durable Objects `Priestor`, `Schranka`; objekty `brana` a `odkazy`; mená objektov `<priestor>`, `z:<id>` | server | premenovanie triedy alebo mena objektu = server začne prázdny (obnova zdola, 0002 §11) |

## Čo treba overiť pred prvou inštaláciou

1. Podadresa účtu alebo vlastná doména je určená, zapísaná v `adresy.json` aj tu a všetky adresy odpovedajú.
