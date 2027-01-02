# Podpisové kľúče pre Android a Windows

Robí sa raz, na vašom počítači s Windows, asi 20 minút. Skript sa skúša vo Windows PowerShell 5.1 a jeho kľúčmi sa naozaj podpíše APK aj verzia pre Windows. Kroky na stránkach GitHubu sú podľa dokumentácie.

**Prečo na tom záleží.** Telefón aj počítač s Windows prijmú novú verziu, len ak ju podpísal ten istý kľúč. Kľúče sú dva: prvý podpisuje aplikáciu pre Android aj Windows, druhý navyše len Windows, ktorý chce vždy oba podpisy. Skript vytvorí oba naraz a majú spoločné heslo, takže sa staráte o dva súbory a jedno heslo. Keď sa niektorý súbor alebo heslo stratí, ľudia by museli Poznámkovník odinštalovať a prišli by o poznámky, ktoré sú len v telefóne alebo v počítači. Keď ich získa niekto cudzí, vie podstrčiť falošnú verziu.

**Heslo ani súbory kľúčov nikdy nedávajte do rozhovoru s pomocníkom**, do e-mailu ani do repozitára. Pomocník potrebuje jedinú vec: dva riadky z kroku 9.

Pripravte si dva USB kľúče a správcu hesiel, alebo namiesto neho papier a dve obálky (časť „Bez správcu hesiel“). Skript je vo vetve `main` až po prvom zlúčení.

## Predtým: vlastné prostredie `release-android` (5 minút)

Podpisové kľúče nesmú byť v prostredí `release` pri kľúči od Cloudflare. Keby tam boli, schválením webu by ste sprístupnili aj ich.

1. Musí byť hotová **skúška zámku** ([návod pre vlastníka](navod-vlastnik.md), časť F, krok 4) s výsledkom, že pomocník schváliť nevie, a zapnutá nemennosť vydaní (časť E, krok 3).
2. Repozitár na GitHube → **Settings** → **Environments** → **New environment**. Názov presne `release-android` → **Configure environment**.
3. Nastavte to isté, čo má `release` (časť B, kroky 4 až 8): **Required reviewers** ste vy, **Prevent self-review** nezaškrtnuté, **Allow administrators to bypass** odškrtnuté, **Save protection rules**, povolená len vetva `main`.

Keď niečo z toho chýba, beh **Android a Windows (ostré vydanie)** to napíše a nič nevydá.

## Kľúče

1. **Stiahnite skript.** Otvorte [podpisovy-kluc.ps1](https://github.com/tarzanislav/poznamkovnik/blob/main/src-tauri/nastroje/podpisovy-kluc.ps1), vpravo nad textom kliknite na šípku nadol (**Download raw file**) a súbor presuňte do nového prázdneho priečinka.
2. **Otvorte v ňom PowerShell.** V Prieskumníkovi kliknite do riadka s cestou k priečinku, napíšte `powershell` a stlačte Enter.
3. **Spustite skript.** Vložte tento riadok a stlačte Enter:
   `powershell -ExecutionPolicy Bypass -File podpisovy-kluc.ps1`
4. **Uložte heslo.** Skript vymyslel silné heslo a dal ho do schránky. V správcovi hesiel založte záznam „Poznámkovník podpis“, vložte heslo (Ctrl+V), uložte a v skripte stlačte Enter.
5. **Overte, že je uložené.** Heslo skopírujte zo správcu hesiel a vložte do okna skriptu pravým tlačidlom myši. Nebude ho vidieť, to je v poriadku. Až potom vzniknú súbory `poznamkovnik-podpis.p12` (prvý kľúč) a `poznamkovnik-podpis2.enc` (druhý kľúč).
6. **Prvý kľúč do GitHubu.** Settings → Environments → `release-android` → **Add environment secret**. Skontrolujte, že v nadpise stránky je `release-android`. Názov presne `ANDROID_KLUC_BASE64`, do hodnoty Ctrl+V, **Add secret**, v skripte Enter.
7. **Druhý kľúč do GitHubu.** To isté ešte raz, názov presne `WINDOWS_KLUC_BASE64`, Ctrl+V, **Add secret**, Enter.
8. **Heslo do GitHubu.** A do tretice, názov presne `ANDROID_KLUC_HESLO`, Ctrl+V, **Add secret**, Enter. Skript potom schránku vymaže.
9. **Pošlite pomocníkovi verejné časti**, dva riadky z okna alebo zo súboru `poznamkovnik-verejne.txt`. Začínajú sa slovami `androidSha256` a `windowsSlhDsa`. Nie sú tajné, budú v každej vydanej aplikácii.
10. **Prvá záloha.** Oba súbory, `poznamkovnik-podpis.p12` aj `poznamkovnik-podpis2.enc`, skopírujte na USB kľúč priamo, nie do priečinka. Odložte ho doma. Mená súborov nemeňte.
11. **Druhá záloha.** Tie isté dva súbory na druhý USB kľúč, ktorý bude **inde** (napríklad u príbuzných). Heslo prepíšte aj na papier do zalepenej obálky a nedávajte ju k USB kľúču.
12. **Skúška obnovy.** Do okna napíšte riadok nižšie, `E:` nahraďte písmenom USB kľúča. Heslo vezmite zo správcu hesiel. Musí sa ukázať „V PORIADKU“ a tie isté dva riadky ako v kroku 9.
    `powershell -ExecutionPolicy Bypass -File podpisovy-kluc.ps1 -Over E:\`
13. **Upracte.** Oba súbory kľúčov z počítača zmažte a vysypte Kôš. Zálohy raz za rok otvorte krokom 12.

## Bez správcu hesiel

Heslo môže byť len na papieri. Postup je rovnaký, len na koniec riadka z kroku 3 aj z kroku 12 pridajte ` -Papier`:

`powershell -ExecutionPolicy Bypass -File podpisovy-kluc.ps1 -Papier`

- Namiesto krokov 4 a 5 skript ukáže heslo v okne, osem štvoríc veľkých písmen a číslic. Prepíšte ho **na dva papiere** a stlačte Enter, heslo z okna zmizne.
- Potom heslo opíšte z papiera späť do okna. Skript povie, ktorá štvorica nesedí; na slovo `ukaz` heslo ukáže znova. Kľúče vzniknú, až keď je na papieri správne.
- Každý papier dajte do zalepenej obálky: jeden doma, druhý inde. Nikdy nie k USB kľúču, kto má oboje, má aj kľúč.
- Okno s heslom nefoťte a heslo neprepisujte do počítača.

## Čo si zálohovať

Dva súbory (dvakrát, každý raz na inom mieste) a jedno heslo (v správcovi hesiel a na papieri, alebo na dvoch papieroch). Ak chýba čo len jedno z toho, nová verzia pre Windows sa podpísať nedá.

## Keď niečo nesedí

- **Skript píše, že súbor už existuje:** kľúče už máte. Skript ich nikdy neprepíše; overte ich krokom 12.
- **Skúška píše, že záloha nie je celá:** na USB kľúči je len jeden z dvoch súborov. Skopírujte naň aj druhý.
- **Treba znova vložiť hodnoty do GitHubu:** spustite krok 12 a na konci napíšte `ano`. GitHub uložené hodnoty späť neukáže, preto nie je zálohou.
- **Niektorý kľúč alebo heslo videl niekto cudzí:** hneď napíšte pomocníkovi, že kľúč unikol (kľúč neposielajte) a v prostredí `release-android` všetky tri hodnoty zmažte. Kým nie je prvé vydanie medzi ľuďmi, stačí vytvoriť nové kľúče.
