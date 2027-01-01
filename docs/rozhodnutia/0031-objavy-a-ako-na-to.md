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
- Čísla, ktoré sa menia alebo sú sporné, sa píšu zaokrúhlene („asi 66 miliónov rokov“) alebo vôbec. Sporné udalosti dejín sa opisujú vecne.
- **Prvá pomoc** ide len podľa platných odporúčaní a pred vydaním ju číta vlastník. Huby: podľa aplikácie sa na jedenie nezbierajú, je to na každej obrazovke s hubami. Elektrina: do zásuvky sa nesiaha.
- Odkazy na zdroje otvorí človek sám; aplikácia z nich nič nesťahuje.

## Obrázky

Maľované obrázky prídu ako `hra-<id>.webp` (`docs/obrazky/harky.json`, hárky 85 až 100) a chytia sa samy cez `obrazokHry('<id>')`. Kým nie sú, má aktivita vlastnú kresbu v kóde, ktorá vyzerá hotovo. Kresba nesmie učiť nesprávny tvar.

## Vykopávky (`vykopavky`)

Želanie vlastníka z 1. 1. 2027: „ten, čo robí vykopávky a nachádza dinosaurov, prehistorických človekov, tak by sa naučil všetky praveké prehistorické obdobia od najstarších na zemi“.

- **Obdobia** (`data.ts`) majú hranice z platnej medzinárodnej stupnice (International Chronostratigraphic Chart 2026-06); keď sa stupnica zmení, mení sa `data.ts` aj vety `kedy` v obsahu a skúška stráži, že sedia vo všetkých jazykoch. Hodiny hore prepočítavajú čas na jeden deň, pásik pod nimi je v správnom pomere.
- **Jama** (`logika.ts`, `platno.ts`): platne skaly vydržia dva údery kladivkom, piesok berie štetec po zrnkách, pod skalu sa nedostane. Kto neťahá prstom, čistí tlačidlom „Po kúskoch“. Nález sa nedá pokaziť, kladivko mimo skaly len poradí vziať štetec.
- **Kostry** (`kosti.ts`) sú vypočítané z kriviek a rozdelené na diely; živé zviera (`zvierata.ts`) je nakreslené na tých istých miestach, preto telo sadne na zložené kosti a tlačidlo Kosti ukáže oboje. Počty prstov, rohov, platní a ostňov stráži skúška; kto kresbu mení, overí ich v múzeu.
- **Obrázky:** `hra-nalez-nadoba`, `-klin`, `-jantar`, `-amonit`, `-stopa`, `-kladivko`, `-stetec` nahradia kresbu nálezu a nástroja, `hra-<zviera>` (hárok 89) pribudne na kartu v múzeu. V jame ostáva skamenelina a v scéne s kostrou kresba z kódu, lebo len tá sedí na kosti a je v mierke s človekom.
- **Moravianska venuša a Gánovce** sú opísané vecne; originál neandertálca je v Národnom múzeu v Prahe.
- Id nálezov a `kostra-<zviera>` sú v zbierke objavov a po vydaní sa nemenia. Kreslí sa SVG bez vložených štýlov, lebo ich stránka nepovoľuje.
