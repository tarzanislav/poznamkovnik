# 0005 – Odkazy autorovi (nápad, chyba, pochvala)

- Stav: prijaté 23. 12. 2026, vlastník poveril koordinátora návrhom. Nahrádza spätnú väzbu e-mailom z plánu (M11, Z49).
- Súvisí: 0002 (server, limity), 0003 (kľúče, zapečatenie), 0004 (prevádzka)

## Čo človek zažije

V Nastaveniach je riadok **Napíš nám**. Otvorí jednu obrazovku:

1. Tri voľby: **Mám nápad**, **Niečo nefunguje**, **Chcem pochváliť**. Každá zmení len pomocnú vetu v poli.
2. Jedno textové pole, najviac 2 000 znakov. Rozpísaný text ostane v zariadení, kým sa neodošle alebo nezmaže. Pochvala sa dá odoslať aj bez textu.
3. Pri voľbe „Niečo nefunguje“ prepínač **Pridať údaje o zariadení**. Pod ním je presný text, ktorý odíde: verzia, systém a prehliadač, jazyk, vzhľad, stav odosielania a posledné kódy chýb. Nikdy nie obsah, názvy, mená ani čísla účtu.
4. Tlačidlo **Odoslať**. Bez internetu sa odkaz uloží a odíde neskôr; človek to vidí.
5. Pod tým **Moje odkazy**: čo som poslal a odpoveď, keď príde. Nová odpoveď sa ukáže bodkou pri Nastaveniach.

Pri páde alebo chybovej obrazovke je tlačidlo **Napísať o tom**, ktoré otvorí to isté s voľbou „Niečo nefunguje“.

## Čo zažije vlastník

V jeho aplikácii je v Nastaveniach **Odkazy od ľudí**: zoznam rozdelený na nápady, chyby a pochvaly, neprečítané hore. Odkaz si otvorí, môže naň odpísať, označiť ho za vybavený alebo zmazať. Vybavené a zmazané zmiznú zo servera; prečítané ostávajú v jeho zariadeniach.

## Ako to funguje

- **Kľúče vlastníka** sa odvodia z koreňa jeho účtu s vlastným účelom (nový, oddelený od ostatných): X25519 na čítanie a Ed25519 na výber zo servera. Vie ich preto každé jeho zariadenie a vráti ich aj jeho záchranný kód.
- **Verejná časť** je v `odkazy.json` v koreni repozitára. Nie je tajná. Kým je prázdna, časť „Napíš nám“ sa v aplikácii neukáže a server odkazy odmieta.
- **Ako ju vlastník získa:** v časti O aplikácii sedemkrát ťukne na číslo verzie, ukáže sa **Som autor aplikácie** a text na skopírovanie. Ten pošle pomocníkovi, pomocník ho dá do žiadosti. Obrazovka „Odkazy od ľudí“ sa ukáže len v účte, ktorého kľúč sedí s `odkazy.json`.
- **Odkaz** sa zapečatí v zariadení verejným kľúčom vlastníka. Server vidí len zapečatený balík, jeho veľkosť a čas. Číslo účtu sa neposiela, takže server odkaz s účtom nespojí. Balíky sa dopĺňajú na pevné veľkosti (1, 4 a 12 kB), aby veľkosť nič neprezradila.
- **Odpoveď:** ku každému odkazu vznikne v zariadení jednorazový pár kľúčov a náhodné tajomstvo na vyzdvihnutie. Odpoveď je zapečatená pre tento pár. Aplikácia sa na ňu pýta najviac raz za deň a len kým na nejaký odkaz čaká, najviac 90 dní.
- **Server:** tabuľka v globálnej schránke (`Schranka`), bez novej triedy a migrácie. Cesty: poslať odkaz, vyzdvihnúť odpoveď, vybrať zoznam, odpovedať, zmazať. Posledné tri podpisuje vlastník nad výzvou servera s krátkou platnosťou.

## Limity a zneužitie

- Najviac 5 odkazov za deň z jednej internetovej adresy (rovnakým dočasným počítadlom ako pri nových priestoroch), najviac 500 uložených a 5 MB spolu. Keď je plno, aplikácia povie, že sa odkaz odošle neskôr, a nechá ho v zariadení.
- Odkazy majú vlastný malý denný podiel zápisov, aby ich zahltenie nezastavilo synchronizáciu.
- Neprečítaný odkaz sa po 90 dňoch zmaže, odpoveď po vyzdvihnutí alebo po 90 dňoch.
- Text odkazu je pre aplikáciu vlastníka cudzí vstup: zobrazí sa vždy ako obyčajný text, bez odkazov na ťuknutie.

## Čo to nie je

- Nie je to rozhovor naživo ani miesto pre naliehavú pomoc. Obrazovka povie: „Píše to jeden človek vo voľnom čase, odpoveď môže chvíľu trvať.“
- Bezpečnostnú chybu môže odborník nahlásiť súkromne cez GitHub (`SECURITY.md`). Verejné hlásenia na GitHube ostávajú pre tých, čo ho používajú.

## Testy

| Id | Čo dokazuje |
| --- | --- |
| O1 | server ani nikto bez kľúča vlastníka odkaz neprečíta; v požiadavke nie je číslo účtu ani zariadenia |
| O2 | vybrať, odpovedať a zmazať vie len vlastník; cudzí podpis a zopakovaná požiadavka neprejdú |
| O3 | odpoveď prečíta len ten, kto odkaz poslal; vyzdvihnúť ju vie len s tajomstvom |
| O4 | bez internetu, pri plnej schránke a po reštarte sa odkaz nestratí a neodošle dvakrát |
| O5 | stropy platia a zahltenie odkazmi nezastaví synchronizáciu |
| O6 | údaje o zariadení neobsahujú obsah, názvy, mená ani čísla účtu, a odíde presne to, čo človek videl |
| O7 | bez kľúča v `odkazy.json` sa časť neukáže a server odkazy odmieta |
