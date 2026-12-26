# 0015 – Aplikácia pre Windows, prvá časť

- Stav: návrh z 24. 12. 2026, čaká na súhlas koordinátora. Kde zadanie nechalo voľnosť, rozhodol pomocník WINDOWS; také miesta sú v časti „Rozhodnuté bez vlastníka“.
- Súvisí: 0003 §8 (kľúče), 0006 (kedy sa zariadenie pripája), 0009 B3 (budíky), 0014 (rýchly zápis), [nemenné hodnoty](../nemenne-hodnoty.md), [návod](../prevadzka/windows-navod.md).
- **Teraz v nej nie sú:** lístky na ploche, samočinná aktualizácia, podpis kódu, Microsoft Store, Linux a Mac.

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

- Stránka smie volať 17 vymenovaných príkazov doplnku `obal`, nič iné z Tauri. Zoznam je v `build.rs` a test stráži, že sedí s Rustom aj so stránkou.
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

## Aktualizácie: návrh, nič z toho zatiaľ nie je

**Dnes:** aplikácia v „O aplikácii“ povie, že vo Windows sa neobnovuje sama, a otvorí stránku. Človek stiahne nový inštalátor a spustí ho; poznámky aj nastavenia ostanú.

**Ako by to bolo samo:** oficiálny doplnok `tauri-plugin-updater` si raz za čas prečíta `verzia.json` z vydania na GitHube, stiahne inštalátor a prijme ho, len ak ho podpísal náš kľúč. Overovanie podpisu sa v ňom vypnúť nedá. Ponuka by vyzerala ako v Androide a prvá inštalácia by ostala ručná.

| Kto | Čo |
| --- | --- |
| vlastník, raz, asi 15 minút | vytvorí dvojicu kľúčov príkazom `tauri signer generate`, tajný aj s heslom uloží na dve miesta a do prostredia `release-windows` na GitHube so schválením ako pri Androide |
| my | verejný kľúč do `tauri.windows.conf.json` (potom sa už nikdy nesmie zmeniť), workflow vydania podľa `android-vydanie.yml`, časť pre Windows vo `verzia.json`, skúška s cudzím podpisom a so starším číslom |

Je to iný kľúč než podpis kódu nižšie: varovanie Windows neodstráni.

**Čo sa stane bez toho:** každý si musí nové vydanie stiahnuť sám. Kto to neurobí, ostane na starej verzii; dáta si s novšími zariadeniami vymieňať vie (testy A1 až A9), len nové časti neuvidí. Odporúčame to mať skôr, než Windows dostane niekto mimo rodiny.

## Varovanie Windows

Inštalátor nie je podpísaný. Windows preto pri prvom spustení ukáže modré okno „Systém Windows ochránil váš počítač“; ďalej sa ide cez **Ďalšie informácie** a **Spustiť aj tak**. Edge môže už pri sťahovaní napísať, že sa súbor bežne nesťahuje. Varovanie je pravdivé: Windows naozaj nevie, od koho súbor je. Nehovorí, že je v ňom vírus.

- Zmizne až s podpisom kódu. Bežné certifikáty sú platené. Zadarmo ho pre otvorené projekty dáva SignPath Foundation, ak projekt prijme; podmienky treba prečítať, keď sa o tom bude rozhodovať.
- **Inteligentné riadenie aplikácií** (Smart App Control) na niektorých nových počítačoch s Windows 11 nepodpísanú aplikáciu nepustí vôbec a tlačidlo „Spustiť aj tak“ nemá. Vypínať ho neradíme. To isté platí pre školské a firemné počítače so zákazom inštalácie. Tam je na to webová verzia v Edge.
- Odtlačok SHA-256 je v prílohe behu vedľa súboru.

Názvy tlačidiel a správanie Smart App Control sú zo všeobecných znalostí, na slovenskom Windows sme ich nevideli.

## Lístky na ploche: čo overiť prototypom

Jadro smie bežať v zariadení len raz (0002 §4.1), lístok ho preto neotvára: údaje mu posiela a zápisy od neho berie hlavné okno, ktoré teraz žije aj skryté. Skôr než sa začne programovať, treba na skutočnom Windows zistiť:

1. **Pamäť:** desať okien WebView2 naraz, spolu najviac o 250 MB viac (M6). Majú spoločný proces prehliadača, každé však vlastné vykresľovanie. Ak sa to nezmestí, skúsiť jedno priehľadné okno so všetkými lístkami.
2. **Cesta medzi oknami:** úprava na lístku v hlavnom okne do 100 ms a späť, aj keď je hlavné okno skryté a jeho časovače sú spomalené. Cez Rust (kanál, aký má `pocuvaj`), nie cez spoločné úložisko, aby sa počítadlo zápisov nerozišlo.
3. **Rozpísaný text:** ten istý riadok naraz v poznámke aj na lístku; čo sa stane, keď sa hlavné okno obnoví.
4. **Vždy vzadu a Win + D:** či lístok po zobrazení plochy ostane, na Windows 10 aj 11, a či ho netreba lepiť k ploche spôsobom, ktorý Microsoft nesľubuje.
5. **Monitory a mierky:** poloha po odpojení monitora, presun medzi 100 a 200 %, spánok a zmena rozlíšenia.
6. **Práva:** okno lístka má dostať vlastný, menší zoznam príkazov a k úschove nesmie vôbec.
7. **Štart:** lístky na mieste do 5 s od prihlásenia, keď sa WebView2 ešte len rozbieha.

## Skúška

`windows.yml` beží na `windows-latest`, bez tajomstiev, na `vyvoj` a ručne: testy Rustu (plán, DPAPI, oznámenie, register), zostavenie, potom `skuska_windows.mjs` dvakrát. Pod novým účtom **bez práv správcu** prejde všetko, pod prihláseným účtom stroja to, na čo treba myš: ponuka pri hodinách a ťuknutie na oznámenie. Skúša sa presne ten inštalátor, ktorý je v prílohe behu; na stránku sa skúška pripája cez ladiace rozhranie WebView2, ktoré zapína premenná prostredia alebo politika stroja, nie zmena aplikácie. Prvý celý zelený beh je 51672028011: inštalátor má 5,7 MB, program 11,6 MB, pripomienka zaznela do pol sekundy a so zavretým oknom má aplikácia s prehliadačom vnútri asi 150 MB pamäte. Na stroji je počas skúšky vždy deň, inak by ju menili tiché hodiny. Čo sa v nej overuje, je v [zozname testov](../testy-jadra.md) (časť W). Čo sa overiť nedalo, je v závere [návodu](../prevadzka/windows-navod.md).
