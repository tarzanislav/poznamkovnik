# Podpisový kľúč pre Android a Windows

Robí sa raz, na vašom počítači s Windows, asi 20 minút. Skript je vyskúšaný vo Windows PowerShell 5.1 a jeho kľúčom sa naozaj dá podpísať APK. Kroky na stránkach GitHubu sú podľa dokumentácie.

**Prečo na tom záleží.** Telefón aj počítač s Windows prijmú novú verziu, len ak ju podpísal ten istý kľúč. Je jeden pre obe aplikácie, druhý netreba. Keď sa kľúč alebo heslo stratí, ľudia by museli Poznámkovník odinštalovať a prišli by o poznámky, ktoré sú len v telefóne. Keď ho získa niekto cudzí, vie podstrčiť falošnú verziu.

**Heslo ani súbor kľúča nikdy nedávajte do rozhovoru s pomocníkom**, do e-mailu ani do repozitára. Pomocník potrebuje jedinú vec: odtlačok z kroku 8.

Pripravte si správcu hesiel a dva USB kľúče. Skript je vo vetve `main` až po prvom zlúčení.

## Predtým: vlastné prostredie `release-android` (5 minút)

Podpisový kľúč nesmie byť v prostredí `release` pri kľúči od Cloudflare. Keby tam bol, schválením webu by ste sprístupnili aj jeho.

1. Musí byť hotová **skúška zámku** ([návod pre vlastníka](navod-vlastnik.md), časť F, krok 4) s výsledkom, že pomocník schváliť nevie, a zapnutá nemennosť vydaní (časť E, krok 3).
2. Repozitár na GitHube → **Settings** → **Environments** → **New environment**. Názov presne `release-android` → **Configure environment**.
3. Nastavte to isté, čo má `release` (časť B, kroky 4 až 8): **Required reviewers** ste vy, **Prevent self-review** nezaškrtnuté, **Allow administrators to bypass** odškrtnuté, **Save protection rules**, povolená len vetva `main`.

Keď niečo z toho chýba, beh **Android a Windows (ostré vydanie)** to napíše a nič nevydá.

## Kľúč

1. **Stiahnite skript.** Otvorte [podpisovy-kluc.ps1](https://github.com/tarzanislav/poznamkovnik/blob/main/src-tauri/nastroje/podpisovy-kluc.ps1), vpravo nad textom kliknite na šípku nadol (**Download raw file**) a súbor presuňte do nového prázdneho priečinka.
2. **Otvorte v ňom PowerShell.** V Prieskumníkovi kliknite do riadka s cestou k priečinku, napíšte `powershell` a stlačte Enter.
3. **Spustite skript.** Vložte tento riadok a stlačte Enter:
   `powershell -ExecutionPolicy Bypass -File podpisovy-kluc.ps1`
4. **Uložte heslo.** Skript vymyslel silné heslo a dal ho do schránky. V správcovi hesiel založte záznam „Poznámkovník podpis“, vložte heslo (Ctrl+V), uložte a v skripte stlačte Enter.
5. **Overte, že je uložené.** Heslo skopírujte zo správcu hesiel a vložte do okna skriptu pravým tlačidlom myši. Nebude ho vidieť, to je v poriadku. Až potom vznikne súbor `poznamkovnik-podpis.p12`.
6. **Kľúč do GitHubu.** Settings → Environments → `release-android` → **Add environment secret**. Skontrolujte, že v nadpise stránky je `release-android`. Názov presne `ANDROID_KLUC_BASE64`, do hodnoty Ctrl+V, **Add secret**, v skripte Enter.
7. **Heslo do GitHubu.** To isté ešte raz, názov presne `ANDROID_KLUC_HESLO`, Ctrl+V, **Add secret**, Enter. Skript potom schránku vymaže.
8. **Pošlite pomocníkovi odtlačok**, 64 znakov z okna alebo zo súboru `poznamkovnik-odtlacok.txt`. Nie je tajný, je v každej vydanej aplikácii.
9. **Prvá záloha.** Súbor `poznamkovnik-podpis.p12` skopírujte na USB kľúč a odložte ho doma.
10. **Druhá záloha.** Ten istý súbor na druhý USB kľúč, ktorý bude **inde** (napríklad u príbuzných). Heslo prepíšte aj na papier do zalepenej obálky a nedávajte ju k USB kľúču.
11. **Skúška obnovy.** Do okna napíšte riadok nižšie, `E:` nahraďte písmenom USB kľúča. Heslo vezmite zo správcu hesiel. Musí sa ukázať „V PORIADKU“ a ten istý odtlačok.
    `powershell -ExecutionPolicy Bypass -File podpisovy-kluc.ps1 -Over E:\poznamkovnik-podpis.p12`
12. **Upracte.** Súbor kľúča z počítača zmažte a vysypte Kôš. Zálohy raz za rok otvorte krokom 11.

## Keď niečo nesedí

- **Skript píše, že súbor už existuje:** kľúč už máte. Skript ho nikdy neprepíše; overte ho krokom 11.
- **Treba znova vložiť hodnoty do GitHubu:** spustite krok 11 a na konci napíšte `ano`. GitHub uložené hodnoty späť neukáže, preto nie je zálohou.
- **Kľúč alebo heslo videl niekto cudzí:** hneď napíšte pomocníkovi, že kľúč unikol (kľúč neposielajte) a v prostredí `release-android` obe hodnoty zmažte. Kým nie je prvé vydanie medzi ľuďmi, stačí vytvoriť nový kľúč.
