# 0005 – Odkazy autorovi (nápad, chyba, pochvala)

- Stav: prijaté 23. 12. 2026, vlastník poveril koordinátora návrhom. Nahrádza spätnú väzbu e-mailom z plánu (M11, Z49).
- Zostavené a doplnené 23. 12. 2026: čo sa oproti prvej verzii zmenilo, je na konci
- 2. 1. 2027 (0.7.1): štvrtá voľba **Niečo chýba** (názov chcel vlastník taký, aby bolo jasné, že sem patrí, čo máme do aplikácie doplniť) a hybridná ochrana podľa 0026 §9; predošlý tvar sa nikdy nepoužil
- Súvisí: 0002 (server, limity), 0003 (kľúče, zapečatenie), 0004 (prevádzka)

## Čo človek zažije

V Nastaveniach je riadok **Napíš nám**. Otvorí jednu obrazovku:

1. Štyri voľby: **Mám nápad**, **Niečo nefunguje**, **Niečo chýba**, **Chcem pochváliť**. Každá zmení len pomocnú vetu v poli.
2. Jedno textové pole, najviac 2 000 znakov. Rozpísaný text ostane v zariadení, kým sa neodošle alebo nezmaže. Pochvala sa dá odoslať aj bez textu.
3. Pri voľbe „Niečo nefunguje“ prepínač **Pridať údaje o zariadení** (zapnutý, dá sa vypnúť). Pod ním je presný text, ktorý odíde: verzia, systém a prehliadač, jazyk, vzhľad, stav odosielania a posledné kódy chýb. Nikdy nie obsah, názvy, mená, čísla účtu, model telefónu ani text chyby (mohol by v ňom byť kus poznámky).
4. Tlačidlo **Odoslať**. Bez internetu sa odkaz uloží a odíde neskôr; človek to vidí.
5. Pod tým **Moje odkazy**: čo som poslal a odpoveď, keď príde. S novou odpoveďou sú hore, aby sa nemusela hľadať. Nová odpoveď sa ukáže bodkou pri Nastaveniach.

Na chybovej obrazovke je tlačidlo **Napísať o tom**, ktoré otvorí to isté s voľbou „Niečo nefunguje“. Funguje, aj keď sa jadro neotvorilo. Pád jednej obrazovky nezhodí celú aplikáciu: ukáže sa to isté a dá sa prejsť inam.

## Čo zažije vlastník

V jeho aplikácii je v Nastaveniach **Odkazy od ľudí**: zoznam rozdelený na nápady, chyby, čo doplniť a pochvaly, neprečítané hore. Odkaz si otvorí, môže naň odpísať, označiť ho za vybavený alebo zmazať. Vybavené a zmazané zmiznú zo servera; prečítané ostávajú v jeho zariadeniach.

## Ako to funguje

- **Kľúče vlastníka** sa odvodia z koreňa jeho účtu s vlastnými účelmi: `pn2-autor-kx` (X25519) a `pn2-autor-kem` (ML-KEM-768) na čítanie, `pn2-autor-podpis` (Ed25519) a `pn2-autor-podpis-pq` (ML-DSA-65) na výber zo servera. Otvoriť odkaz aj podpísať požiadavku vie len ten, kto má obe z dvojice. Vie ich preto každé jeho zariadenie a vráti ich aj jeho záchranný kód.
- **Verejná časť** je v `odkazy.json` v koreni repozitára: dve polovice oddelené bodkou, 1 216 bajtov na zapečatenie a 1 984 bajtov na overenie podpisu. Aplikácia dostane len prvú, vo vlastnom súbore mimo prvej obrazovky. Nie je tajná. Kým je prázdna, časť „Napíš nám“ sa v aplikácii neukáže a server odkazy odmieta.
- **Ako ju vlastník získa:** v časti O aplikácii sedemkrát ťukne na číslo verzie, ukáže sa **Som autor aplikácie** a text na skopírovanie. Ten pošle pomocníkovi, pomocník ho dá do žiadosti. Obrazovka „Odkazy od ľudí“ sa ukáže len v účte, ktorého kľúč sedí s `odkazy.json`.
- **Odkaz** sa zapečatí v zariadení verejným kľúčom vlastníka. Server vidí len zapečatený balík, jeho veľkosť a čas. Číslo účtu sa neposiela, takže server odkaz s účtom nespojí. Balíky sa dopĺňajú na pevné veľkosti (2 000, 5 000 a 13 200 bajtov), server preto pozná len to, do ktorej z troch veľkostí sa odkaz zmestil. Internetovú adresu server pri prijatí vidí ako pri každom spojení; ukladá len jej denný odtlačok na limit (0002 §9).
- **Odpoveď:** ku každému odkazu vznikne v zariadení jednorazový kľúč a náhodné tajomstvo na vyzdvihnutie. Id odkazu je odtlačok tajomstva, server si tajomstvo nepamätá. Odpoveď sa šifruje týmto kľúčom, a keďže je vnútri zapečateného odkazu, server ju nevie prečítať ani podvrhnúť. Aplikácia sa pýta najviac raz za deň a len kým na nejaký odkaz čaká; prestane, keď odpoveď príde alebo keď odkaz na serveri už nie je. Na všetky čakajúce odkazy sa pýta naraz, takže server vie, že sú z jedného zariadenia. Odpoveď zmaže zo servera až potvrdenie, že je v zariadení uložená.
- **Server:** vlastný objekt `odkazy` triedy `Schranka`, bez novej triedy a migrácie. Cesty `POST /o/odkaz`, `/o/odpovede`, `/o/prevzate`, `/o/vyzva` a `/o/autor`. V poslednej sú tri úkony autora (vybrať, odpovedať, zmazať); celú požiadavku podpisuje nad výzvou servera, ktorá platí raz a dve minúty. Presné bajty sú v `packages/protokol/src/odkazy.ts`.

## Limity a zneužitie

- Najviac 20 odkazov za deň z jednej internetovej adresy (rovnakým dočasným počítadlom a s rovnakým počtom ako pri nových priestoroch), najviac 500 uložených a 5 MB spolu. Keď je plno, aplikácia povie, že sa odkaz odošle neskôr, a nechá ho v zariadení.
- Prijaté odkazy majú vlastný denný podiel 2 000 zapísaných riadkov. Zmestí sa do rezervy medzi rozpočtom synchronizácie (80 000) a limitom Cloudflare (100 000), preto sa do rozpočtu synchronizácie neráta. Autor číta, odpovedá a maže aj vtedy, keď je podiel minutý.
- Odkaz, ktorý autor nevybavil, sa zmaže 90 dní po prijatí; odpoveď po vyzdvihnutí alebo 90 dní po napísaní. Stráži to budík objektu, nie ďalšia návšteva.
- Text odkazu je pre aplikáciu vlastníka cudzí vstup: zobrazí sa vždy ako obyčajný text, bez odkazov na ťuknutie, bez neviditeľných znakov a znakov, ktoré menia smer písania.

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

## Čo sa zmenilo pri stavbe

| Prvá verzia | Teraz | Prečo |
| --- | --- | --- |
| tabuľka v spoločnom objekte `brana` | vlastný objekt `odkazy` tej istej triedy | `brana` stráži rozpočet synchronizácie a je jedna pre všetkých; zahltenie odkazmi by ju zdržalo |
| 5 odkazov denne z jednej adresy | 20 | za jednou adresou je celá škola alebo rodina; rovnaký dôvod ako pri nových priestoroch (0002 §9). Proti zahlteniu stoja ostatné stropy. |
| odpoveď sa zmaže pri vyzdvihnutí | až po potvrdení | výpadok pri prenose by odpoveď zahodil a človek by sa o nej nedozvedel |
| aplikácia sa pýta najviac 90 dní | kým odkaz na serveri je; poistka 180 dní | autor môže odpovedať aj 89. deň; keď odkaz vybaví bez odpovede, aplikácia prestane hneď |
| – | druhý pokus o odoslanie pošle ten istý balík | stratené potvrdenie tak nevyrobí dva odkazy; autorova aplikácia si pamätá aj čerstvo zmazané |
