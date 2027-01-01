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
