# 0015 – Aplikácia pre Windows, prvá časť

- Stav: návrh z 24. 12. 2026, čaká na súhlas koordinátora. Kde zadanie nechalo voľnosť, rozhodol pomocník WINDOWS; také miesta sú v časti „Rozhodnuté bez vlastníka“.
- Súvisí: 0003 §8 (kľúče), 0006 (kedy sa zariadenie pripája), 0009 B3 (budíky), 0014 (rýchly zápis), [nemenné hodnoty](../nemenne-hodnoty.md), [návod](../prevadzka/windows-navod.md).
- **Teraz v nej nie sú:** podpis kódu, Microsoft Store, Linux a Mac. Lístky na ploche majú vlastné rozhodnutie, [0023](0023-listok-na-ploche.md).

## Čo človek dostane

- Inštalátor `Poznamkovnik-Windows.exe` pre jedného človeka, bez práv správcu, po slovensky, česky, anglicky, nemecky alebo rusky podľa Windows.
- Tú istú aplikáciu ako na webe, len vo vlastnom okne. Zavretím okna sa neukončí: ostane pri hodinách a pripomienky zazvonia oznámením Windows. Prvý raz to povie jednou vetou.
- `Ctrl + Shift + Medzerník` odkiaľkoľvek otvorí okno s rýchlym zápisom. Skratka sa dá zmeniť aj vypnúť.
- Spúšťanie po prihlásení je v Nastaveniach a predvolene je vypnuté.

## Zostavenie

| Vec | Rozhodnutie |
| --- | --- |
| obal | ten istý `src-tauri` ako Android. Čo má len Windows, je v `tauri.windows.conf.json`, `capabilities/windows.json`, `src/windows/`, `nsis/` a `ikony/`; Tauri to pre Android nečíta. |
| webová časť | vlastná zostava v `src-tauri/dist` (`nastroje/web-windows.mjs`). Od webu a Androidu sa líši jedinou hodnotou `__WINDOWS__`, povolenou adresou obalu a tým, že pre ňu neplatí strop veľkosti (nič sa nesťahuje); kde je `false`, kód a texty pre Windows v zostave nie sú. Web a APK majú navyše len 0,7 kB z 5,6 MB: spoločný kód jadra pre zmeškané pripomienky. |
| kde sa zostavuje | webová časť v Linuxe, zvyšok na `windows-latest`. Vo Windows sa web zostaviť nedá: `Casovace.svelte` a `casovace.svelte.ts` sú preň to isté meno. |
| WebView2 | v inštalátore je malý zavádzač (asi 2 MB). Windows 11 a obnovovaný Windows 10 súčasť už majú; kde chýba, stiahne ju z Microsoftu. |
| staršia cez novšiu | inštalátor odmietne, aby sa stará aplikácia nedostala k novším dátam |
| novšia cez staršiu | len nahradí súbory. Predvoľba Tauri je najprv odinštalovať, pri tom by si človek mohol omylom zmazať poznámky, preto je predvolené opačné. |
| bežiaca aplikácia | inštalátor aj odinštalovanie ju najprv požiadajú (`--ukonci`), aby všetko uložila a skončila; až keď neposlúchne, zavrú ju nasilu |
| odinštalovanie | dáta nechá. Zmaže ich, len keď človek zaškrtne „Zmazať aj poznámky a účet z tohto počítača“. |

**Knižnice.** Žiadny doplnok Tauri nepribudol. Jediný nový balík je `tray-icon` (ikona pri hodinách), ktorý je súčasťou Tauri a zapína sa jeho voľbou. `windows`, `serde`, `serde_json` a `base64` v strome už boli, sú len pomenované s presnou verziou. Úschova, oznámenia, skratka, jedno spustenie a spúšťanie s Windows sú priame volania systému, spolu asi 700 riadkov; štyri doplnky Tauri na to isté by priniesli viac kódu a prístup zo stránky, ktorý netreba.

## Kľúče

Podľa 0003 §8: každé tajomstvo je súbor v `%LOCALAPPDATA%\app.poznamkovnik\uschova` zašifrovaný cez DPAPI pre prihlásený účet Windows. Meno tajomstva vstupuje do šifrovania, takže sa súbory nedajú navzájom vymeniť. Pred prepísaním sa nový obsah skúšobne prečíta a na miesto starého príde až celý.

**Keď sa kľúč nedá prečítať** (poškodený súbor, kópia z iného počítača, heslo účtu Windows zmenené nasilu správcom), aplikácia sa správa ako na Androide: povie, že sa nespustila a poznámky ostali v zariadení, nič nemaže a neponúkne nový účet. Pomôže záchranný kód na čistej inštalácii alebo iné zariadenie účtu.

Pred iným programom toho istého človeka DPAPI nechráni. Poznámky sú v priečinku `EBWebView` tamže a nie sú šifrované vlastným kľúčom, tak ako v prehliadači.

**Plný disk.** `navigator.storage.persist()` vo WebView2 vracia `false`. Keď v počítači úplne dôjde miesto, WebView2 teda smie dáta aplikácie zmazať, rovnako ako prehliadač. Čo sa už odoslalo, vráti server a záchranný kód; Nastavenia to hovoria. Zmeniť sa to z aplikácie nedá, pomohla by záloha do súboru raz denne (0002 §4.4, O12), ktorá ešte neexistuje ani v Androide.

## Upozornenia

Rozhranie je to isté ako v Androide (`BudikyTelefonu`), len jadro celý čas beží. Zvoní Rust, nie stránka: v skrytom okne sú jej hodiny nepresné až o minútu.

| Vec | Rozhodnutie |
| --- | --- |
| kde je plán | len v pamäti. Po ukončení nezvoní nič, preto nemá zmysel ho ukladať a na disku neostane žiadny názov. |
| kedy zazvoní | na minútu presne, aj s otvoreným oknom. V otvorenom okne je navyše pruh, lebo oznámenie môže stíšiť režim Nerušiť. |
| počítač spal | do 10 minút zazvoní hneď po prebudení, neskôr povie jadro súhrn zmeškaných |
| zmeškané | so zavretým oknom ich ohlási systém (napríklad po prihlásení), v otvorenom okne pruh. Nikdy oboje. |
| ťuknutie | otvorí okno a vec; pri pripomienke je aj „Odložiť o hodinu“ |
| po ukončení | aplikácia svoje oznámenia zhasne, nemal by na ne kto odpovedať |
| oznámenia vypnuté vo Windows | aplikácia to povie pri pripomienke aj v Nastaveniach a otvorí správne miesto v nastaveniach Windows |

**Čo aplikácia sľubuje:** „Ozve sa, kým Poznámkovník beží, aj so zavretým oknom. Keď ho ukončíš, neozve sa.“ Je to pri každej pripomienke, v Nastaveniach aj v ponuke pri hodinách: „Ukončiť (pripomienky sa neozvú)“.

**Pripomienka z iného zariadenia.** Spojenie so serverom sa päť minút po zavretí okna zavrie ako doteraz. Keby ostalo otvorené, server by rodine hlásil, že sa niekto pozerá, a ich zariadenia by posielali poznámky oveľa častejšie (0006). Skryté okno sa preto každých 15 minút na pár sekúnd pripojí. Je to najviac 4 spojenia za hodinu na priestor, strop je 30.

## Skratka

- Zvoliť sa dá Shift, k nemu Ctrl alebo Alt a písmeno, číslica, medzerník alebo F1 až F11. Samotné Ctrl by zobralo kopírovanie, Ctrl s Alt je na slovenskej klávesnici AltGr (zavináč) a F12 si necháva systém. Pravidlo stráži stránka aj Rust.
- Obsadenú skratku aplikácia ohlási raz po spustení a stále v Nastaveniach. Pri zmene na obsadenú ostane platiť doterajšia.
- **Word používa Ctrl + Shift + Medzerník na nezlomiteľnú medzeru.** Kým Poznámkovník beží, má prednosť on. Komu to prekáža, zmení si skratku.

## Práva okna

- Stránka smie volať 22 vymenovaných príkazov doplnku `obal`, nič iné z Tauri. Zoznam je v `build.rs` a test stráži, že sedí s Rustom aj so stránkou.
- Pravidlá stránky (CSP) povoľujú navyše len `https://ipc.localhost`, na ktorej Rust príkazy prijíma; na webe a v Androide táto adresa nie je.
- Vstupy overuje Rust: mená tajomstiev, veľkosť, tvar plánu, skratku.
- Okno neopustí `https://tauri.localhost`. Odkaz `http` alebo `https` otvorí prehliadač človeka, iné druhy adries sa ignorujú. Okrem toho obal otvára len jednu pevnú adresu, nastavenia oznámení Windows. Programy ani súbory nespúšťa.
- Do oznámenia sa text vkladá ako text, nie ako časť XML. Do záznamov nejde nič, aplikácia žiadne nemá.
- Dopĺňanie formulárov vo WebView2 je vypnuté, aby si nezapamätalo napríklad záchranný kód.

## Rozhodnuté bez vlastníka

1. „Zapísať“ aj skratka otvoria hlavné okno s rýchlym zápisom, nie malé okienko. Druhé okno by potrebovalo druhé jadro alebo most medzi oknami; to patrí k lístkom.
2. Kým v okne nie je otvorený účet (prvé uvítanie, chyba pri štarte), zavretie okna aplikáciu ukončí. Nemá čo pripomínať a človek má skúsiť nové spustenie.
3. Zariadenie sa ostatným ukáže ako „Windows, MENO-POČÍTAČA“.
4. Horný pás okna má farbu aplikácie (Windows 11), na Windows 10 je len svetlý alebo tmavý.
5. Je jediná zostava, nie zvlášť skúšobná ako v Androide. Bez podpisu niet čo rozlišovať a neskoršie vydanie sa nainštaluje cez ňu.
6. Veľkosť a poloha okna sa medzi spusteniami nepamätajú. Kým aplikácia beží, okno sa vráti tam, kde bolo. Patrí to k práci s monitormi pri lístkoch.

## Aktualizácie

Hotové 29. 12. 2026. Kým v `src-tauri/podpis.json` nie sú verejné časti oboch kľúčov, aplikácia v „O aplikácii“ povie, že sa sama neobnovuje, a otvorí stránku; s kľúčmi sa to zapne samo, bez zmeny kódu. Druhý podpis pribudol 31. 12. 2026, skôr než vznikli kľúče a než vyšlo prvé vydanie, preto žiadny prechod netreba.

**Čo človek uvidí.** Prvú inštaláciu urobí ručne. Potom sa aplikácia pýta raz za šesť hodín, novú verziu stiahne potichu (cez pripojenie platené podľa objemu až po súhlase) a ponúkne ju nenápadným pruhom. Keď je okno štvrť hodiny zavreté a nič sa nedeje, vymení sa sama a ostane pri hodinách. Po ťuknutí na „Použiť“ sa ukáže malé okno inštalátora a aplikácia sa znova otvorí. Vždy sa najprv všetko uloží.

| Vec | Rozhodnutie |
| --- | --- |
| podpisy | **dva a platiť musia oba.** Rozhoduje o tom jediná funkcia (`over_podpisy`); keď jeden chýba alebo nesedí, verzia sa neponúkne a nič sa nestiahne. |
| prvý kľúč | RSA 4096, **ten istý, ktorým sa podpisuje APK** |
| druhý kľúč | SLH-DSA-SHA2-128s (FIPS 205), **nezávislý**: vlastná náhoda, iná matematika, len pre Windows. Vznikne v tom istom skripte, má spoločné heslo s prvým a vydanie sa ďalej schvaľuje raz. Vlastník navyše zálohuje jeden malý súbor. |
| čo sa podpisuje | oba kľúče ten istý text: `poznamkovnik-windows-1`, verzia, veľkosť a SHA-256 inštalátora. Verzia je v podpise, preto sa pravý starší inštalátor nedá vydávať za novší. |
| účel druhého podpisu | kontext SLH-DSA `poznamkovnik-aktualizacia-windows-1`. Podpis tým istým kľúčom na čokoľvek iné ako aktualizácia neplatí. |
| kde to je | časť `windows` vo `verzia.json`: `certifikat` a `podpis` prvého kľúča, `podpis2` druhého (base64, presne 7 856 bajtov). Aplikácia pozná odtlačok certifikátu a celú verejnú časť druhého kľúča (`podpis.json`). |
| čím sa overuje | RSA a sťahovanie službami Windows (WinHTTP, CryptoAPI, CNG), asi 800 riadkov aj s testami. `tauri-plugin-updater` by pridal vlastnú sieťovú aj šifrovaciu knižnicu s desiatkami ďalších, chcel by druhý kľúč a verziu v podpise nemá. Druhý podpis overuje knižnica `fips205` (nižšie), lebo že ho vie každý Windows, sa spoľahnúť nedá. |
| odkiaľ | len `github.com` a jeho úložisko cez HTTPS; každé presmerovanie sa posúdi |
| prerušenie | pokračuje tam, kde skončilo; zlý súbor sa zmaže a druhý raz nesťahuje |
| spustenie | súbor sa tesne pred spustením overí znova a kým sa nespustí, nikto ho nemôže zmeniť |
| nepodarená výmena | spustí sa verzia, ktorá v priečinku je; tú istú novú už sama neskúša, len ponúka |
| návrat na staršiu | nejde, staršia aplikácia by nemusela rozumieť novším dátam. Opravou je vyššia verzia. |

Podpisy sa týkajú len aktualizácií. Varovanie Windows pri prvej inštalácii neodstránia.

### Knižnica na druhý podpis

`fips205` 0.5.0 z 23. 10. 2026, licencia MIT alebo Apache-2.0, presne pripnutá, zapnutá je jediná sada parametrov. Je len v aplikácii pre Windows. Porovnané 31. 12. 2026:

| | `fips205` 0.5.0 | `slh-dsa` 0.2.0 (RustCrypto) |
| --- | --- | --- |
| balíkov v programe aj s ním | 13 | 22 |
| nových v `Cargo.lock` | 12 | 14 |
| `unsafe` | vo vlastnom kóde ho zakazuje prekladač | vo vlastnom kóde nie je, zákaz nemá |
| navyše | nič | čítanie formátov kľúčov (`pkcs8`, `der`), ktoré nepotrebujeme |
| proti | píše ho jeden autor; verzia 0.5 zmenila rozhranie | verzia 0.2 má štyri týždne, autori píšu, že nebola nezávisle preverená |

Rozhodlo menej závislostí a zákaz `unsafe`; spoločné závislosti na SHA-256 a polia ho používajú pri oboch. O nezávislej previerke sme ani pri `fips205` nič nenašli. Ostatné balíky s týmto podpisom používa málokto alebo prinášajú veľa iných algoritmov. Správnosť preto strážia testy: osem úradných vzoriek NIST (dve platné, šesť pokazených každá inak, `podpis2-acvp.json`) a podpisy z OpenSSL. Overenie trvá menej než milisekundu.

Pri vydaní podpisuje **OpenSSL, ktorý je v Node 24**, takže úloha s kľúčom ďalej neinštaluje žiadnu závislosť. `@noble/post-quantum` je v koreni len na vývoj: testy ním podpis z OpenSSL overia druhou, nezávislou cestou a bežia vďaka nemu aj na Node 22. Verejnú časť druhého kľúča počíta skript vlastníka sám (asi 50 riadkov C#), lebo Windows ju vypočítať nevie; keby sa pomýlil, podpis by nesedel a vydanie by sa zastavilo.

## Varovanie Windows

Inštalátor nie je podpísaný. Windows preto pri prvom spustení ukáže modré okno „Systém Windows ochránil váš počítač“; ďalej sa ide cez **Ďalšie informácie** a **Spustiť aj tak**. Edge môže už pri sťahovaní napísať, že sa súbor bežne nesťahuje. Varovanie je pravdivé: Windows naozaj nevie, od koho súbor je. Nehovorí, že je v ňom vírus.

- Zmizne až s podpisom kódu. Bežné certifikáty sú platené. Zadarmo ho pre otvorené projekty dáva SignPath Foundation, ak projekt prijme; podmienky treba prečítať, keď sa o tom bude rozhodovať.
- **Inteligentné riadenie aplikácií** (Smart App Control) na niektorých nových počítačoch s Windows 11 nepodpísanú aplikáciu nepustí vôbec a tlačidlo „Spustiť aj tak“ nemá. Vypínať ho neradíme. To isté platí pre školské a firemné počítače so zákazom inštalácie. Tam je na to webová verzia v Edge.
- Odtlačok SHA-256 je v prílohe behu vedľa súboru.

Názvy tlačidiel a správanie Smart App Control sú zo všeobecných znalostí, na slovenskom Windows sme ich nevideli.

## Lístky na ploche: čo overiť prototypom

Overené, odpovede sú v [0023](0023-listok-na-ploche.md).

Jadro smie bežať v zariadení len raz (0002 §4.1), lístok ho preto neotvára: údaje mu posiela a zápisy od neho berie hlavné okno, ktoré teraz žije aj skryté. Skôr než sa začne programovať, treba na skutočnom Windows zistiť:

1. **Pamäť:** desať okien WebView2 naraz, spolu najviac o 250 MB viac (M6). Majú spoločný proces prehliadača, každé však vlastné vykresľovanie. Ak sa to nezmestí, skúsiť jedno priehľadné okno so všetkými lístkami.
2. **Cesta medzi oknami:** úprava na lístku v hlavnom okne do 100 ms a späť, aj keď je hlavné okno skryté a jeho časovače sú spomalené. Cez Rust (kanál, aký má `pocuvaj`), nie cez spoločné úložisko, aby sa počítadlo zápisov nerozišlo.
3. **Rozpísaný text:** ten istý riadok naraz v poznámke aj na lístku; čo sa stane, keď sa hlavné okno obnoví.
4. **Vždy vzadu a Win + D:** či lístok po zobrazení plochy ostane, na Windows 10 aj 11, a či ho netreba lepiť k ploche spôsobom, ktorý Microsoft nesľubuje.
5. **Monitory a mierky:** poloha po odpojení monitora, presun medzi 100 a 200 %, spánok a zmena rozlíšenia.
6. **Práva:** okno lístka má dostať vlastný, menší zoznam príkazov a k úschove nesmie vôbec.
7. **Štart:** lístky na mieste do 5 s od prihlásenia, keď sa WebView2 ešte len rozbieha.

## Skúška

`windows.yml` beží na `windows-latest`, bez tajomstiev, na `vyvoj` a ručne: testy Rustu (plán, DPAPI, oznámenie, register, podpis novej verzie), zostavenie, potom `skuska_windows.mjs` dvakrát. Pod novým účtom **bez práv správcu** prejde všetko, pod prihláseným účtom stroja to, na čo treba myš: ponuka pri hodinách a ťuknutie na oznámenie. Skúša sa presne ten inštalátor, ktorý je v prílohe behu; na stránku sa skúška pripája cez ladiace rozhranie WebView2, ktoré zapína premenná prostredia alebo politika stroja, nie zmena aplikácie. Aktualizácia sa skúša na dvoch zostavách navyše: majú oba kľúče, ktoré vzniknú v behu, a vydania si berú z toho istého stroja; inak sú rovnaké ako tá v prílohe. Prvý celý zelený beh je 51672028011: inštalátor má 5,7 MB, program 11,6 MB, pripomienka zaznela do pol sekundy a so zavretým oknom má aplikácia s prehliadačom vnútri asi 150 MB pamäte. Na stroji je počas skúšky vždy deň, inak by ju menili tiché hodiny. Čo sa v nej overuje, je v [zozname testov](../testy-jadra.md) (časť W). Čo sa overiť nedalo, je v závere [návodu](../prevadzka/windows-navod.md).
