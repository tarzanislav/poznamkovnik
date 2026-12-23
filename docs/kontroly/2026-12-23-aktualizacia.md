# Aktualizácia aplikácie: čo sa vyskúšalo

23. 12. 2026. Pravidlá a postup pre vlastníka sú v `docs/prevadzka/vydanie.md`, pravidlá zmeny dát v 0001 §7.

| Čo | Kde to bežalo | Výsledok |
| --- | --- | --- |
| Prechod úložiska prerušený pred každým zo 7 úkonov, chybou aj zrušením (A1 až A8) | testy jadra, náhrada IndexedDB | úložisko ostalo do posledného bajtu rovnaké |
| Dáta verzie 0.1.0 (6 zariadení, server, export, záchranný kód) otvorí, zmení a zosynchronizuje dnešná verzia (S7) | testy jadra, skutočný Worker v miestnom workerd | prešlo; premenovaný obchod `snimky`, pole `archivovana` aj `mnozstvo` v kóde test zhodili a vypísal presne, čo človeku chýba |
| Starší server nad tabuľkami, ktoré rozšírila novšia verzia (A9) | to isté | pred opravou neprijal nič (zápisy nemenovali stĺpce), po oprave prešlo |
| Sťahovanie novej verzie s výpadkom, chybou, skrátením a cudzím obsahom pri každom súbore, plné miesto v každom kroku | test pomocného skriptu | bežiaca verzia ostala celá |
| 22 stavov, ktoré sa nesmú prerušiť, s protiskúškami, že po ich skončení sa nová verzia použije (j2, j9) | skutočný Chrome | prešlo |
| Samočinné použitie na tom istom mieste, pri štarte, dve okná, pokazená a poškodená verzia (j3 až j6) | skutočný Chrome | prešlo |
| Tablet, ktorý ostáva otvorený: novú verziu nájde do štyroch hodín a len ju ponúkne (j10) | skutočný Chrome, posunuté hodiny | prešlo |
| Skúška vydania: stará verzia s dátami → nová s novším úložiskom → dve verzie naraz → návrat → oprava (j7); `aplikacia_min` a nečitateľné úložisko (j8) | skutočný Chrome a Worker | prešlo |
| Prvá inštalácia, samočinné použitie, štart, záchrana (`webkit.py verzia`) | WebKitGTK | prešlo |
| Aktualizácia APK na novšiu s rovnakým kľúčom RSA 4096, poznámka ostala | emulátor, Android 15 | 12 z 12 |
| Podpis a kontrola ostrej APK nanečisto, skript na kľúč vo Windows PowerShell 5.1 s `apksigner` | GitHub Actions | prešlo |
| Zverejnenie vydania s chybou v každom kroku | náhrada GitHubu | ľudia videli buď oba nové súbory, alebo staré vydanie |

Po druhej spoločnej kontrole (nálezy U1 až U11) pribudlo:

| Čo | Kde to bežalo | Výsledok |
| --- | --- | --- |
| Sťahovanie APK cez mobilné dáta cez obrazovku: priebeh vidno, aplikácia sa dá používať, súbor sa medzitým uloží, sťahovanie sa dá zrušiť a stiahnutá časť ostane (U1, U9) | emulátor, Android 15 | prešlo |
| Okno inštalácie, odchod na plochu, návrat ikonou: aplikácia nie je zmrazená a ďalšie ťuknutie okno otvorí znova (U2) | emulátor, Android 15 | prešlo |
| Pokračovanie po výpadku, poškodená časť, server bez pokračovania, plné miesto, zrušenie (U8) | `skuska_stahovania.kt` proti skutočnému HTTP serveru, bez telefónu | prešlo |
| Súhrn pred schválením: štyri prípady z kontroly a päť ďalších, „neviem“ pri chybe GitHubu (U3) | dočasné repozitáre, náhrada GitHubu; tvar odpovedí porovnaný so skutočným API | prešlo |
| Overenie webu po nasadení: každý súbor oproti odtlačku (U11a) a všetky hlavičky zo súboru `_headers` | skutočná zostava v miestnom workerd | web 54 a stránka 24 súborov, prešlo |
| Overenie servera po nasadení: spozná zostavu z iného commitu | miestny workerd | prešlo, iný commit odmietne |
| Prvé nasadenie podľa návodu, časti F až H: skúška, adresy, prvé ostré ručne, druhé samo | skutočný skript proti náhrade GitHubu | prešlo |
| Zostavenie APK s overovaním odtlačkov 740 súborov knižníc (U11f) | GitHub Actions | prešlo |

**Prečo v emulátore raz z 14 behov ostala stará verzia:** skúška čítala popis obrazovky zo súboru. Keď ho nástroj nestihol vytvoriť, ostal v súbore popis predošlého okna a skúška ťukla skôr, než sa nové okno ukázalo. Zodpovedá tomu, že po oprave sa popis dvakrát nevytvoril a aktualizácia aj tak prešla 12 z 12. Aplikácie sa to netýkalo.

**Raz z 12 aktualizácií spadol proces pri spustení počas výmeny balíka.** Vo výpise nie je náš kód, len Android (`handleBindApplication`); ďalšie spustenie prešlo.

**Nevyskúšané:** skutočný iPhone (kroky 15 a 16 v `skuska-iphone.md`), skutočný telefón s Androidom, tlačidlá Rollback a „Set as latest release“ (ani to, či ho nemennosť vydaní dovolí), schválenie v prostrediach `release` a `release-android`, prvé ostré vydanie z `main`.
