# 0034 – Cvičná predajňa: stavba, dopĺňanie a samostatná aplikácia

- Stav: rozhodnuté 2. 1. 2027, pracuje sa vo vetve `praca/predajna`. Čo predajňa vie, je v [0032](0032-mlady-pokladnik.md).
- **Povedal vlastník:** „urob apku tak, aby sa dalo do nej aj dopĺňať niečo, ak bude treba, resp. aby sa z nej dala urobiť klasická androidová aplikácia… apk, na tom začni pracovať tiež.“ Čítame to tak, že z cvičnej predajne má byť aj vlastná APK, ktorá nepotrebuje Poznámkovník.

## Vrstvy

| Vrstva | Kde | Čo smie |
| --- | --- | --- |
| logika | `packages/predajna` | čistý TypeScript: tovar, zásoby, doklad, platby, DPH, smena, príjem, inventúra, úlohy, hodnotenie. Nepozná prehliadač, jadro, úložisko ani čas; čas a náhoda prídu zvonku. |
| obsah | `obsah/predajna/*.json` | tovar, dodávatelia, pravidlá s dňom overenia, úlohy, texty piatich jazykov. Žiadny kód. |
| obrazovky | `app/src/moduly/hry/pokladnik` | Svelte nad logikou; úložisko dostanú ako rozhranie `Pamat` |
| obal v Poznámkovníku | Oddych, `hry/pokladnik` | `Pamat` nad nastaveniami zariadenia |
| samostatná stránka | `app/predajna.html`, `app/src/predajna` | bez účtu, jadra, servera a internetu; `Pamat` nad IndexedDB |
| aplikácia pre Android | `predajna-android` | malý projekt v Kotline bez Ruste a Tauri: jedno okno s WebView, súbory zo svojho balíka |

Jeden kód, tri miesta: Poznámkovník, samostatná stránka (interaktívna tabuľa s prehliadačom) a APK.

## Samostatná APK

- **Nemá povolenie na internet.** Súbory podáva `WebViewAssetLoader` z balíka aplikácie; iná adresa sa nenačíta. Preto nemôže nič odoslať ani omylom a netreba k nej nijaký server.
- Id `app.poznamkovnik.predajna`, skúšobná zostava `app.poznamkovnik.predajna.skuska`. Ostré Id sa po prvom vydaní nemení.
- Závislosti len tie, ktoré už máme pre Android (`androidx.webkit`, `appcompat`, `activity`), rovnaké verzie a overené odtlačky.
- Súbory dnu a von cez výber súboru systému, tlač cez tlač systému. Nijaké povolenie na úložisko.
- Ostrú verziu podpíše ten istý podpisový kľúč v tom istom prostredí `release-android` so schválením vlastníka. Nový kľúč sa nerobí.
- Aktualizuje sa ručne novou APK; sama sa pýtať nemôže, lebo nemá internet. Aplikácia ukáže svoju verziu a adresu, kde je novšia.

- Zostavuje ju `.github/workflows/predajna.yml`; Gradle aj odtlačky knižníc sú spoločné s Poznámkovníkom, aby sa neudržiavali dvakrát.
- **Odkaz v Poznámkovníku** (vlastník 2. 1. 2027: „mohol by byť odkaz na apku v tej aplikácii na Poznámkovníku?“): pri cvičnej predajni v Oddychu je „Stiahnuť ako samostatnú aplikáciu“ a QR kód na premietnutie, aby si ju žiaci stiahli do telefónu bez účtu. Adresa vedie na jedno konkrétne schválené vydanie, nie na „posledné“, a je v `adresy.json` (`predajna`). Kým je prázdna, tlačidlo sa neukáže.

## Dopĺňanie

1. **Nami:** nový tovar, úloha či pravidlo je nový riadok v JSON a obrázok v priečinku, kód sa nemení. Stráži to skúška, ktorá obsah overí tým istým overovačom, aký má aplikácia.
2. **Učiteľom v aplikácii (Dielňa):** vlastný tovar (názov, cena, DPH, kód alebo číslo na váhu, teplota, záruka, fotka) a vlastná úloha (stanica, tovar, koľko zákazníkov, čo sa má pokaziť).
3. **Súborom `.predajna`:** doplnok sa vyvezie a na inom počítači či tablete dovezie. Je to ZIP s `doplnok.json` a obrázkami WebP alebo JPEG. **Nikdy v ňom nie je kód ani stránka;** čo overovač nepozná, odmietne celé a povie prečo. Stropy: 5 MB, 300 kusov tovaru, 100 úloh, obrázok 200 kB.
4. Doplnok nič zo základu neprepíše: má vlastné Id (`<Id doplnku>/<Id veci>`) a dá sa odobrať jedným ťuknutím.

Každý obsah má číslo tvaru (`tvar: 1`). Novší tvar staršia aplikácia odmietne s vetou, že treba novšiu verziu.

## Zásady logiky

- Peniaze sú celé centy, hmotnosť celé gramy, DPH v celých percentách. Nijaké desatinné čísla.
- **Jeden denník pohybov zásob.** Každá zmena (príjem, predaj, vrátenie, odpis, oprava inventúrou) je riadok s časom, tovarom, šaržou, množstvom a dôvodom; stav je ich súčet. Preto sa pri inventúre dá dohľadať, kde rozdiel vznikol.
- **Skutočnosť a evidencia sú dve veci.** Úloha vie dať rozdiel medzi ne (krádež, zámena kódu, zabudnutý odpis) a žiak ho hľadá.
- Doklad je automat so stavmi; čo sa v stave nedá, vráti dôvod, nie výnimku.
- Úloha vzniká z čísla (`zadanie(cislo)`), takže trieda má na každom počítači to isté.
- Hodnotí sa po činnostiach (presnosť, postup, rýchlosť, hygiena, prístup k zákazníkovi), nikdy jedným číslom.
