# 0024 – Dlaždice na lístku: odkazy, súbory a fotky so symbolmi

- Stav: od 31. 12. 2026 hotové vo vetve verzie 0.5.0 (okrem posielania na plochu počítača). Vlastník 31. 12. súhlasil s rozdelením (0.4.0 lístky, 0.5.0 odkazy, súbory a fotky na nich) a s kresbou na lístku. Plán na 1. až 4. 1. schválil.
- Želanie vlastníka: na lístku majú byť aj odkazy a súbory „s peknou ikonkou a názvom“ vo viacerých stĺpcoch.
- **Rozhodol vlastník:** symboly sa inštalujú s aplikáciou a medzi zariadeniami ide len meno symbolu. Súbory (PDF, Word, Excel) ostávajú len v počítači a neprenášajú sa. Kresba na lístku ostáva; keď dlaždíc pribudne, sama zmizne.
- **Rozhodol vlastník:** medzi zariadeniami ide len krátky text a odkaz na to, čo už v aplikácii je. Platí to pre symboly aj pre zvuky: keby pribudol výber zvonenia, zvuky budú v inštalácii a prenesie sa len meno zvuku.
- Rodinná Nástenka je niečo iné, má vlastný návrh ([0025](0025-nastenka.md)).

## Čo človek dostane

1. **Do poznámky sa dá pridať dlaždica**: odkaz na stránku, súbor v tomto počítači alebo fotka. Na lístku aj v poznámke stoja dlaždice pod textom.
2. **Pridanie:** vložiť (Ctrl + V), pretiahnuť myšou alebo napísať do poľa „Pridať“. Na telefóne „Zdieľať do Poznámkovníka“.
3. **Názov a symbol sa doplnia samy**, oboje sa dá zmeniť ťuknutím.
   - Názov odkazu: ten, ktorý prišiel s ním (pretiahnutie, zdieľanie), inak z adresy (`www.edupage.org` → „Edupage“). Aplikácia tú stránku nikdy neotvára ani nesťahuje jej logo.
   - Názov súboru: jeho meno bez prípony, podčiarkovníkov a slov ako „final2“. Prípona ostane malým písmom.
   - Symbol: podľa slov v názve a adrese, z tabuľky v aplikácii. Čo nepozná, dostane obyčajný odkaz alebo dokument.
4. **Stĺpce sa rátajú zo šírky.** Dva vzhľady: veľké symboly s názvom pod nimi a riadky s malým symbolom. Aj nákup má na širokom lístku dva stĺpce.
5. **Mazanie:** po jednej, alebo „Vybrať“ a viac naraz. Vrátiť sa dá ako všade inde.

## Údaje

| Vec | Kde | Prenáša sa |
| --- | --- | --- |
| odkaz | v poznámke, `hlavicka.odkazy`: mapa `id → { adresa, nazov, symbol, farba, poradie }` | áno, zašifrovaný spolu s poznámkou |
| fotka | ako dnes (0017) | áno |
| súbor | nastavenie zariadenia: `poznámka → { id, nazov, pripona, symbol, farba, poradie }`; cestu k nemu má len obal vo Windows | **nie**, ani názov |
| symbol | `symbol` je meno (`sova`), `farba` 0 až 7; obrázok je v aplikácii | len meno a číslo |

- **Prečo hlavička a nie text.** Nový druh bloku v texte by staršia verzia nepoznala a poznámku by otvorila len na čítanie (0001). Neznáme pole v hlavičke nechá tak a pri presune medzi mnou a rodinou ho skopíruje (`kopirujMapu`). Pred programovaním to potvrdí skúška so skutočnou 0.4.0.
- **Staršia verzia v rodine** odkazy neukáže, ale nestratí ich.
- **Mená symbolov sú natrvalo** ([nemenné hodnoty](../nemenne-hodnoty.md)). Symbol, ktorý verzia nepozná, sa ukáže ako obyčajný odkaz.
- Najviac 40 odkazov v poznámke, adresa do 2 000 znakov, názov do 120.

## Bezpečnosť

| Riziko | Čo s ním |
| --- | --- |
| odkaz, ktorý spustí niečo iné než stránku | len `https:`, `http:`, `mailto:` a `tel:`; overí to stránka aj obal, ktorý odkaz otvára (0015). Pri čísle smú byť len číslice, pri e-maile len adresa bez ďalších údajov. |
| cudzia stránka v okne aplikácie pre Android, ktoré nemá riadok s adresou | odkaz sa vždy otvorí v inej aplikácii (`src-tauri/src/lib.rs`) |
| odkaz od iného člena rodiny, ktorý sa tvári ako niečo iné | pod názvom je malým písmom skutočná doména a z dlhej vždy koniec, lebo ten hovorí, komu patrí |
| podstrčená cesta k súboru | stránka cestu nikdy nepozná ani neposiela, hovorí len `id`. Cestu si zapíše obal, keď ju človek sám pretiahne alebo vyberie v okne Windows. |
| súbor, ktorý je program | nepridá sa: `exe`, `bat`, `cmd`, `ps1`, `vbs`, `js`, `lnk`, `msi`, `scr` a podobné; zoznam je v obale |
| sieťová cesta (`\\server\…`), ktorá by poslala prihlásenie cudziemu počítaču | nepridá sa, len písmeno disku |
| logo stránky by prezradilo, čo má kto uložené | nikdy sa nesťahuje, aplikácia má vlastné symboly |

## Symboly

- 60 na zafarbenie (jeden súbor, osem farieb) a 60 farebných podľa hárkov 27 až 36, k nim 45 malých kresieb, ktoré už v aplikácii sú. Zadania sú v `docs/obrazky`.
- **Zafarbenie:** obrázok je bielosivý, pod ním je plocha vo zvolenej farbe orezaná maskou z toho istého súboru a obrázok sa na ňu vynásobí (`mix-blend-mode: multiply`). Farba musí byť dole, inak v noci ostane okolo symbolu svetlý lem. Tieň aj ťahy štetcom ostanú.
- **Veľkosť:** jeden má asi 6 kB, 120 je asi 0,75 MB. V prehliadači sa sťahuje, len ktorý treba; v Androide a vo Windows je v inštalácii.
- Logá firiem tu nie sú.

## Poslať na plochu počítača

V telefóne bude pri poznámke a zozname „Na plochu počítača“. Žiadosť je malý záznam v mojom súkromnom priestore: druh, Id a počítač. Počítač ju pri najbližšom spojení splní a zmaže. Bez počítača s Windows v účte sa nič neponúka.

## Čo sa pri programovaní zmenilo

- **Povolené sú len vymenované druhy súborov** (dokumenty, obrázky, zvuk, video, súbory školských programov) a priečinky. Zoznam zakázaných by obišiel každý nový druh skriptu.
- **Myšou sa dá pustiť súbor, nie odkaz z prehliadača.** Aby obal dostal cestu priamo od Windows a stránka ju nikdy nevidela, preberá ťahanie obal. Odkaz sa vloží (Ctrl + V) alebo napíše do poľa „Pridať riadok alebo odkaz“.
- **Jeden vzhľad namiesto dvoch:** veľké symboly vedľa seba, na úzkom lístku samé prejdú na riadky.
- **Mazanie:** po jednej v okne s ceruzkou alebo všetky naraz v ponuke lístka. Oboje sa pýta ešte raz. V aplikácii sa odobratý odkaz dá vrátiť.
- Súbory sú len na lístku, v okne poznámky ich nevidno.
- „Poslať na plochu počítača“ čaká; väčšinu z neho vyrieši Nástenka (0025).
- **Ťahanie označeného textu myšou** v lístku zrejme nejde, lebo ťahanie preberá obal. Vystrihnúť a vložiť ide.
- **Poznámka presunutá z rodiny späť ku mne na inom zariadení** stratí lístok aj jeho súbory: kam odišla, sa v rodine zámerne nezapisuje. Opačným smerom idú s ňou.

## Nerobí sa

- Prenos dokumentov medzi zariadeniami. Vlastník ho zatiaľ nechce a server by naň nemal miesto.
- Náhľad obsahu súboru ani stránky.
- Voľné ukladanie dlaždíc kamkoľvek; poradie sa mení ťahaním.
