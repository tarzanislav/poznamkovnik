# Testovacie vektory

`sifrovanie-v1.json` drží výstupy prvej verzie formátu. Kľúče v ňom sú **testovacie** (samé nuly alebo opakovaný bajt) a nikomu nepatria.

Vektor `balik` bol 22. 12. 2026 raz obnovený, keď balík dostal pole `vznik`; vtedy ešte aplikáciu nikto nepoužíval (`docs/nemenne-hodnoty.md`).

Odkedy ju niekto používa, súbor sa nemení. Ak ho nejaká zmena kódu zhodí, zmena rozbíja kľúče alebo dáta, ktoré ľudia už majú v zariadeniach. Nový formát dostane nový súbor (`-v2`) a kód musí čítať oba.
