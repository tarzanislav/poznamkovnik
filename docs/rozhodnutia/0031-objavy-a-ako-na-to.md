# 0031 – Mladý objaviteľ a Ako na to

- Stav: želanie vlastníka z 1. 1. 2027 (2:07 až 2:38), pracuje sa vo vetve verzie 0.7.0.
- Vlastník: „prefektné by bolo aj historik…“, „mladý genetik, prírodovedec, ornitológ, rastliny, huby“, „ako sa viaže kravata, motýlik, šatka“, „prvá pomoc ešte k Ako na to“, „aby tie vzdelávacie hry a všetky aktivity mali profesionálne urobenú grafiku“.

## Čo to je

Dve skupiny časti Oddych: **Ako na to** (`akonato`, rady krok za krokom) a **Mladý objaviteľ** (`objavuj`). Aktivita nie je učebnica: vždy je v nej niečo, čo človek robí rukami (spája, odkrýva, skladá, pozoruje), a fakt príde ako odmena za to, čo práve urobil. Najviac dve krátke vety naraz.

## Rám (`app/src/moduly/hry/objavy`)

| Súbor | Na čo je |
|---|---|
| `Obrazovka.svelte` | hlavička, posúvaný alebo pevný obsah, okno s návodom a zdrojmi, iskry |
| `obsah.svelte.ts` | `new Obsah<T>('<id>')`: `priprav()` pred zobrazením, `teraz` je obsah v zvolenom jazyku |
| `zbierka.svelte.ts` | `zbierka.objav(id, vec)`, `zbierka.objavene(id)`; len v zariadení |
| `Kviz.svelte`, `kviz.ts` | kvíz; správna odpoveď je v obsahu prvá, zlá sa netrestá a vysvetlí |

Aktivita je `samostatna: true`, jej kód je v `moduly/hry/<id>/Hra.svelte`. Názov, veta a návod sú v `texty/hry/<jazyk>.ts` (`hry.<id>`), krátke slová ovládania v `texty/hry/<jazyk>.ts` pod `<id>`, **dlhý obsah** v `obsah/objavy/obj-<id>-<jazyk>.json` (stiahne sa až s aktivitou).

## Fakty a zdroje

- Nič z pamäti. Každý fakt je overený v dôveryhodnom zdroji (úrad, múzeum, vedecká ustanovizeň, encyklopédia) a zdroj je v `obsah/objavy/obj-zdroje.json` s dňom overenia. Text je vlastný, nie prepísaný.
- Zdroj s `"overene": "neoverene"` ešte nikto nečítal: aplikácia ho neukáže a **pred vydaním nesmie ostať ani jeden**. Zoznam viet na overenie má vlákno A.
- Čísla, ktoré sa menia alebo sú sporné, sa píšu zaokrúhlene („asi 66 miliónov rokov“) alebo vôbec. Sporné udalosti dejín sa opisujú vecne.
- **Prvá pomoc** ide len podľa platných odporúčaní a pred vydaním ju číta vlastník. Huby: podľa aplikácie sa na jedenie nezbierajú, je to na každej obrazovke s hubami. Elektrina: do zásuvky sa nesiaha.
- Odkazy na zdroje otvorí človek sám; aplikácia z nich nič nesťahuje.

## Obrázky

Maľované obrázky prídu ako `hra-<id>.webp` (`docs/obrazky/harky.json`, hárky 85 až 100) a chytia sa samy cez `obrazokHry('<id>')`. Kým nie sú, má aktivita vlastnú kresbu v kóde, ktorá vyzerá hotovo. Kresba nesmie učiť nesprávny tvar.

## Prvá pomoc a Praktické rady (skupina Ako na to)

Obe sú kroky po jednom (`moduly/hry/kroky/Krokovanie.svelte`): kresba, veľký text, vpred a späť, šípky na klávesnici a displej, ktorý nezhasne. Kresby sú údaje (`kroky/tvary.ts`, plátno 320 × 220), nie obrázky: postava je skladačka z hrubých oblých čiar, modrá je ten, komu sa pomáha, oranžová ten, kto pomáha.

- **`prvapomoc`**: desať situácií, volanie 112 (vo všetkých jazykoch) a 155 (len po slovensky a česky, platí v oboch krajinách). Tlačidlo je odkaz `tel:`, v Androide otvorí vytáčanie s číslom (`ACTION_DIAL`), zavolá vždy človek. Každá veta je z prečítaného odporúčania (ERC 2021 a 2025, Slovenský Červený kríž, Operačné stredisko ZZS SR, WHO); pri rozdiele platí ERC. Dávky liekov tu nie sú. **Kto zmení číslo alebo poradie krokov, musí ho znova overiť**; čísla stráži `hry-prvapomoc.test.ts`. Metronóm má 110 úderov za minútu a beží aj na ďalších krokoch, kým ho človek nezastaví.
- **Úraz elektrinou nemá vlastnú situáciu**, v dovolených zdrojoch sme postup nenašli; spadnuté drôty a zapnuté spotrebiče sú v kroku o bezpečí.
- **`akonato`**: 21 rád v štyroch skupinách, id rady je v zbierke „viem to“ a po vydaní sa nemení. Kravata, motýlik a šatky sú kreslené ako v zrkadle a dajú sa otočiť; vľavo a vpravo v texte je vždy z pohľadu toho, kto si ich viaže.
- **Uzol sa nekreslí od oka.** V `akonato/lano.ts` je krivka a zápis, ktorý prameň ide pri krížení navrchu; `hry-akonato.test.ts` z toho vypočíta Jonesov polynóm a porovná ho so správnym uzlom (osmička, ambulančný nie je babský). Skladanie látky (`skladanie.ts`) sa počíta z rozmerov.
- Maľované obrázky kartičiek sa chytia samy podľa `obrazok` v `akonato/kresby.ts` (hárky 87 a 88).
