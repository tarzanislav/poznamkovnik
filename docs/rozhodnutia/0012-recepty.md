# 0012 – Recepty a jedálniček

- Stav: návrh z 23. 12. 2026, čaká na súhlas koordinátora. Kde zadanie nechalo voľnosť, rozhodol pomocník RECEPTY; také miesta sú v časti „Rozhodnuté bez vlastníka“.
- Je to prvá časť M13. Hodnotenie, história varenia, zbierka receptov, plánovač a zdravie v nej nie sú a aplikácia o nich nič nehovorí. **O tom, či je jedlo pre niekoho vhodné, sa nevyjadruje.**

## Čo je na obrazovke

| Obrazovka | Čo ukáže |
| --- | --- |
| Recepty (`#/recepty`) | karty podľa abecedy, hľadanie v názve aj surovinách; prázdna má jeden krátky príklad |
| nový recept a úprava (`#/recepty/novy`, `#/recepty/<Id>/upravit`) | názov, suroviny po riadkoch, postup po riadkoch, porcie, odkaz na zdroj; „Vložiť celý recept“ |
| recept (`#/recepty/<Id>`) | všetko na jednej stránke, suroviny sa dajú odškrtávať, plus a mínus pri porciách |
| Varíme (`#/recepty/<Id>/varit`) | jeden krok veľkým písmom, pri ňom suroviny, ktoré spomína, a bežiace časovače |
| Jedálniček (`#/recepty/jedalnicek`) | týždeň po dňoch, spoločný a môj, šípky na iné týždne |
| Prehľad | panel „Dnes varíme“, len keď je na dnes niečo napísané |

- **Nič sa nepýta.** Recept sa uloží aj odchodom inam, prázdny nevznikne. Po úprave je „Vrátiť“.
- **Súčasná úprava:** recept môžu upraviť dvaja naraz. Uloženie aj vrátenie mení len to, čoho sa človek dotkol; čo medzitým zmenil niekto iný, ostane.
- **Displej** pri varení nezhasne (tá istá funkcia ako v nákupe).
- **Tlač** z počítača: recept na A5 v práve zvolenom počte porcií, jedálniček na jednu stranu A4.

## Rozbor textu

Čisté funkcie v `app/src/moduly/recepty`, všetkých päť jazykov naraz (jazyk receptu nemusí byť jazyk aplikácie):

- **Riadok suroviny** (`suroviny.ts`): množstvo alebo rozsah, miera, názov, poznámka v zátvorke alebo za čiarkou, meno časti („Cesto:“). Čomu nerozumie, to je celé názvom.
- **Celý text** (`text-receptu.ts`): názov, porcie, suroviny, postup, odkaz. Text vložený do prázdneho formulára sa rozdelí sám. **Každý riadok niekam patrí:** čo sa zaradiť nedá, je na začiatku postupu.
- **Čas v kroku** (`cas.ts`): „45 minút“, „1 a pol hodiny“, „1 h 20 min“. Pri „10 – 15 minút“ ide časovač na kratší čas. „O 12 hodine“ čas nie je.

## Prepočet porcií

| Miera | Zaokrúhlenie |
| --- | --- |
| g, ml | nad 100 na desiatky, od 20 na päťky, inak na celé; od 1 000 v kg a l |
| kusy | na celé; na polovice, len keď je polovica už v recepte |
| lyžica, lyžička | na polovice; menej než pol lyžice sa zmení na lyžičky |
| hrnček, pohár | aj tretiny a štvrtiny, od troch na polovice |
| štipka, podľa chuti, bez čísla | neprepočítava sa |

Nikdy nevyjde nula. Pôvodný počet porcií ukáže presne to, čo človek napísal. Zvolené porcie sa neukladajú do receptu. Pri pečení je pod nimi veta, že čas a veľkosť formy sa menia inak.

## Časovače

Bežia na každej obrazovke, prežijú obnovenie stránky, majú meno receptu a kroku; zazvonia tónom, vibrovaním a oznamom, najviac dve minúty. **Zazvonia, len kým je aplikácia otvorená**, a obrazovka to povie hneď, ako niektorý beží. Systémový budík sa nepoužíva ani na Androide: pripomienky majú vlastný plán a miešať doň minútky by ho ohrozilo.

## Suroviny do nákupu

- Najprv zoznam so zaškrtnutými vecami; čo je doma, človek odškrtne. Čo sa kúpilo za posledné tri dni, je odškrtnuté vopred.
- Rovnaké suroviny sa sčítajú: g s kg, ml s dl a l. Pre každý recept sa zaokrúhli **nahor**, nad 100 g alebo ml na desiatky. „200 g“ a „2 kusy“ sú dva riadky.
- Kuchynské miery (lyžica, hrnček, štipka) sa nekupujú, idú do poznámky.
- Názvy sú v prvom páde podľa slovníka nákupu: „hladkej múky“ → „Hladká múka“.
- **Opakované odoslanie nič nezdvojí:** vec na zozname si pamätá, koľko pre ktorý recept (`z_receptov`). Nové číslo to staré nahradí a čo k nej pridal človek, ostane.

## Dáta

Polia sú v 0001 §5 (M13). Čo sa oproti návrhu pridalo a prečo:

- **`mnozstvo.do`** pri surovine: horný koniec rozsahu „2 – 3“.
- **`nazov` pri jedle v jedálničku**: napísané jedlo („pizza“) a pri recepte jeho názov v tej chvíli. Súkromný recept v spoločnom jedálničku ostatní neotvoria, názov však vidia.
- **`z_receptov` pri veci na zozname**: Id receptu → množstvo, v jednotke veci. Pri ručnej zmene jednotky sa zahodí.
- Odškrtnuté suroviny, porcie a krok sú v nastavení zariadenia `m13.varenie` a platia 12 hodín. Časovače sú v `localStorage`.
- `kuchyna` sa zatiaľ nezakladá; hodnotenie a história varenia skončia kódom `este_nie_je`.

Export (aj ako texty), dovoz, spojenie účtov, odchod z rodiny s kópiou a kôš platia aj pre recepty a jedálniček. Zdieľanie dá receptu nové Id, preto sa jedálničky od minulého týždňa po osem týždňov dopredu prepíšu na nové.

## Rozhodnuté bez vlastníka

1. **Fotka jedla nie je.** Server prílohy zatiaľ neprijíma (V5) a fotka by ostala len v jednom telefóne.
2. Modul je pod „Viac“, lišta sa nikomu nepohne. Dá sa vypnúť; s ním zmizne aj panel na Prehľade, údaje ostanú.
3. Kto má rodinu, tomu sa nový recept ponúkne pre ňu; „Len ja“ je jedno ťuknutie. Nový recept má štyri porcie.
4. Deň má raňajky, obed, večeru a iné, na každom mieste jedno jedlo. Prvé voľné sa vyberie samo: obed, potom večera.
5. Týždeň sa začína pondelkom vo všetkých jazykoch.
6. Tlač je len na počítači; na telefóne sa recept dá poslať ako text.
7. Recepty majú vlastné hľadanie, v spoločnom hľadaní v poznámkach zatiaľ nie sú.
8. Suroviny pri kroku nájde aplikácia podľa slov v texte. Keď si nie je istá, neukáže nič; celý zoznam je vždy na jedno ťuknutie.

## Neoverené

- **Skutočný telefón:** zvuk časovača na iPhone (aj s prepínačom ticha) a na Androide a to, či displej naozaj nezhasne. Skúšané je to v Chrome na počítači.
- **Tlač v Safari a Firefoxe:** rozmery A5 a A4 sú overené v Chrome. Prehliadač, ktorý veľkosť strany z webu neberie, vytlačí recept na nastavený papier.
- **Rozbor** je skúšaný na vymyslených textoch podľa zvykov piatich jazykov, nie na väčšej zbierke skutočných stránok.
- **Jazyk:** texty v angličtine, nemčine a ruštine a skloňovanie surovín v češtine prečíta až rodený hovoriaci (`docs/slovnik.md`).

## Veľkosť

Prvá obrazovka sa nezmenila (strop 95 kB drží). Recepty pridali asi 45 kB; spolu s Dôležitými dňami majú ostatné časti 535 kB a strop je 550. Modul aj jeho texty sa načítajú, až keď ho niekto otvorí; texty jedného jazyka aj s Prehľadom.

Strážia to časti `v` a `v2` v `skusky/skusky.py`, testy R54 až R57 (`docs/testy-jadra.md`), `app/test/recepty.test.ts` a náhodná séria `SERIA=recepty`.
