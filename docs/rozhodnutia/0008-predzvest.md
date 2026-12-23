# 0008 – Predzvesť: „niekde sú zmeny, ktoré sem ešte neprišli“

- Stav: prijaté 23. 12. 2026 na pokyn vlastníka: „keď je pomalé pripojenie, nech sa odošle aspoň zopár bitov ako výstraha, že niečo je, ale ešte sa to nezaktualizovalo… aby v inom zariadení vedel, že to nie je zosynchronizované, napr. preto, že počítač, kde to robil, je vypnutý… séria výstražných kódov.“ Úsporná podoba podľa nezávislej kontroly z toho istého dňa (nálezy P6 až P9).
- Doplnok k 0006 (dávky). Súvisí: 0002 §4, zásady súkromia (`obsah/stranka/sukromie.html`).

## Zásada

**Pošle sa skoro, ukáže sa neskoro.** Server má vedieť o neodoslaných zmenách skôr, než počítač zmizne. Človek však uvidí výstrahu, len keď zmeny naozaj meškajú. Bežné zbieranie dávky (0006: 5 s až 3 minúty) neukáže nič, nikde. Keď zmeny prídu, výstraha zmizne sama.

Predzvesť je **len informácia od servera, ktorá sa nedá overiť**: neposúva kurzor, nič nemaže ani neoznačuje za odoslané. Klamúci server ňou vie nanajvýš zbytočne ukázať alebo zatajiť výstrahu. Že žiadna nie je, neznamená, že je všetko všade; aplikácia to nikde netvrdí.

## Čo človek uvidí

- **Nad nákupným zoznamom**, ktorého sa to týka: „Na zariadení Počítač sú zmeny, ktoré sem ešte neprišli. Tento zoznam preto nemusí byť celý. Čakajú od 14:32.“ a čo s tým. Vtedy tam nie je „Aktuálne“.
- **Všetko ostatné len pri obláčiku**: bodka a po ťuknutí tá istá veta. V časti Rodina je pri mojom zariadení „má neodoslané zmeny od…“.
- **Na zariadení, ktoré neodoslalo**, dôvod a kód pri obláčiku.
- Nikdy to nie je okno, ktoré treba zavrieť. Po 14 dňoch ticha ostane len riadok v časti Rodina, po 30 dňoch na zariadenie zabudne aj server.
- Pri zariadení iného člena je meno člena; názov jeho zariadenia aplikácia nepozná a server nemá komu prezradiť.

## Kódy

Príčina sa povie, len keď ju niekto naozaj pozná. Inak je tam veta bez príčiny a bez čísla. Číslo je malé na konci, aby sa dalo napísať do „Napíš nám“.

| Kód | Príčina | Kto ju zistil | Kedy sa ukáže |
| --- | --- | --- | --- |
| – | nevie sa (zariadenie je pripojené, zmeny neprišli) | – | po lehote |
| 1 | pomalé pripojenie | zariadenie: dávka trvala nad 2 s a niesla menej než 20 kB/s, alebo jej nestačil čas | po lehote |
| 2 | odpojilo sa skôr, než všetko odoslalo | server: spojenie sa zavrelo a predzvesť trvala | hneď |
| 3 | server dnes viac neprijme (denný podiel) | zariadenie: odpoveď `preplnene`. Po odpojení sa zmení na 2, lebo vypnuté zariadenie v noci nič nepošle | hneď |
| 4 | stará verzia aplikácie | len na samotnom zariadení; server také zariadenie nepustí, takže to nemá kto povedať | – |
| 5 | v zariadení došlo miesto a rozpísaný text je len v pamäti | zariadenie: zápis zlyhal; skúša sa znova každých 30 s, kým sa nepodarí | hneď |
| 6 | chýba kľúč, čaká sa na toho, kto rodinu spravuje | zariadenie | hneď |
| 7 | server zmeny odmietol (aj plné miesto na serveri) | zariadenie | hneď |

Číslo, ktoré staršia aplikácia nepozná, sa ukáže bez príčiny.

## Ako

1. **`caka { okruh, doky, pocet, vek, este, kod }`** (klient → server, asi 100 bajtov, bez odpovede). `vek` a `este` sú trvania, takže nezáleží na hodinách zariadenia; server z nich spraví `od` a `do` podľa svojich. `este` je, za aký čas majú zmeny prísť, keď je všetko v poriadku:
   - **zbiera sa dávka** a po 10 s je jasné, že potrvá ešte aspoň 10 s: najneskorší čas dávky podľa 0006 a 15 s;
   - **odchádza veľká dávka** (nad 20 kB) alebo je sieť pomalá: oznam ide **pred** dávkou, inak by na pomalej sieti ostal za ňou; 10 s;
   - **zariadenie najprv dlho číta** (nad 2 s): 10 s;
   - **prekážka** (kód 3, 5, 6, 7): 0.
2. **Server ju drží v prílohe spojenia**: prežije uspatie a nestojí zápis. Rozošle `predzvesti { zoznam }` všetkým, čo majú na okruh právo. Prijímateľ ju ukáže, keď uplynie `do`, alebo hneď pri kóde od 2.
3. **Prijatá dávka ju zruší sama**, ak odosielateľ nepovie `posli.zostava` (ďalšie zmeny ešte čakajú). Potom pošle nový oznam s vekom a lehotou toho, čo naozaj ostalo; so starou lehotou by výstraha pri striedavom upravovaní viacerých poznámok svietila, hoci zmeny chodia načas (D3).
4. **Keď sa spojenie zavrie a predzvesť trvá**, zapíše sa jeden riadok (`meta`, kľúč `caka:<zariadenie>:<okruh>`) s kódom 2. Zmizne, keď zariadenie zmeny pošle, keď ho odoberú alebo odpoja, alebo po 30 dňoch. Ak sa to isté zariadenie medzitým pripojilo znova, nezapíše sa nič.
5. **Zariadenie po prihlásení povie aj nulu.** V `predzvesti` dostane aj svoje vlastné; keď k nim nič nemá (zmenu medzitým odoslalo iné zariadenie, dokument sa zmazal), pošle `pocet: 0`. Výstraha tak nemôže ostať visieť.
6. Zmena kódu ide najviac raz za 30 s; server prijme najviac 30 oznamov zariadenia za minútu, zvyšok ticho zahodí.
7. **Odškrtnutie v obchode sa neohlasuje.** Odíde do 1,5 až 6 s v jednom malom balíku; oznam by šiel tou istou cestou v tej istej chvíli, takže by nič nezachránil a zdvojnásobil by počet správ.

### Rozhodnuté otvorené otázky

- **Kedy výstrahu ukázať, keď poznámka zámerne čaká až 45 s (alebo 3 minúty)?** Rozhoduje odosielateľ, lebo len on vie, čo je preň ešte normálne; pošle to ako `este`. Prijímateľ preto nemusí poznať triedy z 0006 a keď sa tie časy raz zmenia, staršia aplikácia sa nezačne mýliť. Lehota beží u prijímateľa, takže výstraha príde aj vtedy, keď odosielateľ zamrzol a server si to ešte nevšimol.
- **Rozšíriť `vitaj`, alebo nová správa?** Nová správa. Dekodér je prísny (0002 §7), nové pole vo `vitaj` by staršiu aplikáciu odstavilo; neznámu správu ignoruje. Tá istá správa slúži po prihlásení aj pri zmene. A keďže príde po každom prihlásení, aj prázdna, je zároveň dôkazom, že server predzvesti pozná: skôr klient `caka` ani `zostava` nepošle.

### Čo z nálezov kontroly sa urobilo inak

- **P7, Id dokumentov len pri triede „hneď“:** nie, posielajú sa Id **všetkých** čakajúcich dokumentov (najviac 10). Keby ich mali len zoznamy, server by sa dozvedel, ktoré obálky sú zoznamy, a zásady súkromia sľubujú opak. Id vidí na obálkach tak či tak. Že je to zoznam, spozná až prijímateľ. Keď čaká viac než desať vecí, výstraha nad zoznamom môže chýbať a ostane len pri obláčiku.
- **P7, na iPhone by bola výstraha bežný stav:** v tejto podobe nie, lebo odškrtnutie sa neohlasuje (bod 7). Zmerané (E9): sedem spôsobov zmrazenia telefónu 50 ms až 5 s po odškrtnutí, výstraha ani raz. Na skutočnom iPhone neoverené.
- **P9, kód 5 vypustiť:** ostal, lebo ho má kto poslať: zariadenie, ktorému zlyhal zápis, je spravidla pripojené.

## Cena

Riadky navyše: 0 pri bežnej práci (E9 zmerané: 22 obálok s predzvesťami aj bez nich), najviac 4 pri každom zmiznutí s neodoslanými zmenami (zápis, zmazanie a počítadlo dňa; rátajú sa do podielu priestoru). Správy navyše: najviac jedna na dávku poznámky, ktorá sa zbiera nad 10 s; pri zoznamoch žiadna.

## Veľmi pomalá sieť

Pri skúške sa ukázalo, že na sieti pod 20 kB/s sa väčšia dávka neodoslala a veľký účet nestiahol **nikdy**: odpoveď do 10 s nestihla prísť, spojenie sa zavrelo a to isté sa začalo odznova. Preto:

- čaká sa 10 s a k tomu len toľko, koľko trvá prenos: keď neprejde dávka od 5 kB alebo sťahovanie, o ktorom server povedal, že je čo sťahovať, skúsi sa najprv menšia dávka v tom istom čase, a až potom sa počíta so štvrtinovou rýchlosťou (najviac 80 s navyše);
- **malá správa sa nepredlžuje nikdy.** Odškrtnutie, na ktoré do 10 s nepríde odpoveď, znamená mŕtve spojenie, nie pomalú sieť. V obchode sa preto aj tretí tichý výpadok za sebou spozná rovnako rýchlo ako prvý: položka je u druhého do 13 s (E15);
- po rýchlej dávke, po troch rýchlych odpovediach alebo po 10 minútach sa všetko vráti na začiatok;
- na pomalej sieti sa posiela po 20 kB a rovnako sa aj pýta (`daj.najviac`), takže každý pokus niečo prinesie;
- jedna zmena sa nedelí; taká, čo sa za 90 s neprenesie, počká na lepšiu sieť (pri 1 kB/s asi 80 kB).

## Čo sa nedá

Zariadenie, ktoré od zmeny nemalo internet vôbec, nepošle ani tých pár bajtov a ostatní sa to dozvedieť nemôžu. To isté platí pre zmenu mladšiu než 10 s a pre odškrtnutie, ktoré systém zmrazil skôr, než odišlo. Vtedy pomôže len pravda na druhej strane: zoznam ukazuje, z kedy je (0006), a pri mojich zariadeniach je „naposledy aktívne“.

## Skúšky

E7 až E10 v `docs/testy-jadra.md`, S2 (po zosynchronizovaní nikto netvrdí, že niečo chýba), skúška `p` v prehliadači.
