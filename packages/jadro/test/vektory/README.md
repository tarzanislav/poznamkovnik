# Testovacie vektory

`sifrovanie-v1.json` drží výstupy prvej verzie formátu. Kľúče v ňom sú **testovacie** (samé nuly alebo opakovaný bajt) a nikomu nepatria.

Vektor `balik` bol 22. 12. 2026 raz obnovený, keď balík dostal pole `vznik`; vtedy ešte aplikáciu nikto nepoužíval (`docs/nemenne-hodnoty.md`).

Časť `parovanie` pribudla 23. 12. 2026 spolu s čerstvými kľúčmi v prvých správach (0003 §5.2), tiež pred prvým nasadením.

Odkedy ju niekto používa, súbor sa nemení. Ak ho nejaká zmena kódu zhodí, zmena rozbíja kľúče alebo dáta, ktoré ľudia už majú v zariadeniach. Nový formát dostane nový súbor (`-v2`) a kód musí čítať oba.

`opakovanie.json` drží dátumy opakovania na tri roky a okamihy miestnych časov. Vypočítala ich 23. 12. 2026 iná knižnica (`python-dateutil` 2.9.0 a `zoneinfo`), nie kód jadra; pravidlá sú v súbore vypísané, takže sa dajú kedykoľvek prepočítať aj ručne.

`sviatky.json` drží dni voľna na Slovensku, v Česku, Nemecku a Rakúsku pre roky 2026 až 2030. Sú z balíka `holidays` pre Python, nie z kódu jadra. Keď sa zmení zákon, prepočítajú sa a zmena sa zapíše do `docs/rozhodnutia/0010-prehlad.md`.

`fips-203-204.json` je výber z úradných skúšobných vektorov NIST pre ML-KEM-768 a ML-DSA-65 (`usnistgov/ACVP-Server`, stiahnuté 31. 12. 2026). Overuje knižnicu, nie náš formát.

`sifrovanie-v2.json` drží kľúče a výstupy formátu 2 (0026): kartu, osvedčenie, pečate, prihlásenie, reťaz rodiny, ktorá prešla, balík, výroky a prepis zálohy. Vznikla 1. 1. 2027 tesne pred prvým vydaním, ktoré formát 2 pozná, a odvtedy sa nemení, platí pre ňu to isté čo pre `-v1`.
