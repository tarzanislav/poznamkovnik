# 0012 – Recepty a jedálniček

- Stav: návrh z 23. 12. 2026, čaká na súhlas koordinátora. Kde zadanie nechalo voľnosť, rozhodol pomocník RECEPTY; také miesta sú v časti „Rozhodnuté bez vlastníka“.
- Je to prvá časť M13. Hodnotenie, história varenia, plánovač a zdravie v nej nie sú a aplikácia o nich nič nehovorí. **O tom, či je jedlo pre niekoho vhodné, sa nevyjadruje.**

## Čo je na obrazovke

| Obrazovka | Čo ukáže |
| --- | --- |
| Recepty (`#/recepty`, vybraná časť `#/recepty/cast/…`) | karty po častiach a v nich podľa abecedy, hľadanie v názve aj surovinách vo všetkých častiach; prázdna má jeden krátky príklad |
| nový recept a úprava (`#/recepty/novy`, `#/recepty/<Id>/upravit`) | názov, suroviny po riadkoch, postup po riadkoch, porcie, odkaz na zdroj; „Vložiť celý recept“ a „Recept z fotky“ |
| recept (`#/recepty/<Id>`) | všetko na jednej stránke, suroviny sa dajú odškrtávať, plus a mínus pri porciách |
| Varíme (`#/recepty/<Id>/varit`) | jeden krok veľkým písmom, pri ňom suroviny, ktoré spomína, a bežiace časovače |
| Zbierka (recept `#/recepty/zb-…`) | hotové recepty; len po slovensky a po česky. Od 31. 12. 2026 je priamo na stránke Recepty pod vlastnými receptami, hľadanie a časti platia pre oboje; stará adresa `#/recepty/zbierka` vedie tam |
| Jedálniček (`#/recepty/jedalnicek`) | týždeň po dňoch, spoločný a môj, šípky na iné týždne |
| Prehľad | panel „Dnes varíme“, len keď je na dnes niečo napísané |

- **Nič sa nepýta.** Recept sa uloží aj odchodom inam, prázdny nevznikne. Po úprave je „Vrátiť“.
- **Súčasná úprava:** recept môžu upraviť dvaja naraz. Uloženie aj vrátenie mení len to, čoho sa človek dotkol; čo medzitým zmenil niekto iný, ostane.
- **Displej** pri varení nezhasne (tá istá funkcia ako v nákupe).
- **Tlač** z počítača: recept na A5 v práve zvolenom počte porcií, jedálniček na jednu stranu A4.

## Časti

Od 31. 12. 2026 (pokyn vlastníka: „teraz to je všetko na jednej kope“). Každý recept je práve v jednej časti; pravidlo pre zbierku je `castZbierky` v `zbierka.ts`, pre vlastné `kategorie.ts`.

| Časť | Zbierka | Podľa čoho |
| --- | --- | --- |
| Polievky | 16 | druh `polievka` |
| Jedlá s mäsom a rybou | 39 | druh `hlavne` bez značky `bez_masa` |
| Jedlá bez mäsa | 23 | druh `hlavne` so značkou `bez_masa` |
| Prílohy a šaláty | 14 | druh `priloha` |
| Raňajky a desiata | 22 | druh `ranajky` |
| Chlieb a pečivo | 8 | druh `pecivo` |
| Sladké | 30 | druh `sladke` |
| Ostatné | – | len vlastné: nie je z čoho odhadnúť, či v jedle mäso je |

- **Zmenené značky:** lokše sú príloha (medzi jedlami s mäsom boli len pre masť), šúľance s makom a banánový chlebíček sú sladké ako ovocné knedle a koláče.
- **Prvých pár a zvyšok:** z časti vidno na telefóne štyri recepty, na počítači dva rady. „Ukázať všetky (22)“ otvorí to isté čo tlačidlo časti hore, nerozbaľuje na mieste: na telefóne by 29 rozbalených kariet odsunulo ďalšie časti o päť obrazoviek nižšie, takto má človek pred sebou len to, čo si vybral, a Späť ho vráti presne tam, kde bol.
- **Rad tlačidiel:** Všetko, Moje, časti a naprieč nimi „Rýchle do 30 minút“ a „Vianoce a Veľká noc“. Vybrané je vždy jedno. Predošlý štítok „Bez mäsa“ (aj polievky a koláče) nahradila časť.
- **Hľadanie** ide cez všetky časti; výsledky sú pod nadpismi častí, prázdne sa neukazujú. Po zmazaní hľadaného je človek naspäť v časti, v ktorej bol.
- **Vlastné recepty** sú hore a delia sa od ôsmich, vo všetkých piatich jazykoch. Dovtedy sú jeden zoznam.
- **Kategóriu vlastného receptu** aplikácia odhadne z názvu a surovín a nepýta sa na ňu. Vo formulári ju človek zmení jedným ťuknutím; uloží sa až voľba, odhad nie. „Jedlá bez mäsa“ odhadne, len keď sú suroviny napísané a mäso v nich nespoznala; je to zaradenie do zoznamu, nie sľub, že v jedle mäso nie je.
- **Miesto v zozname** aj vybraná časť platia, kým sú Recepty otvorené; kto odíde inam a vráti sa, začína odznova.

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
- Názvy sú v prvom páde podľa slovníka nákupu a malej tabuľky v `nakup.ts`: „hladkej múky“ → „Hladká múka“. Voda sa nenakupuje.
- **Opakované odoslanie nič nezdvojí:** vec na zozname si pamätá, koľko pre ktorý recept (`z_receptov`). Nové číslo to staré nahradí a čo k nej pridal človek, ostane.

## Zbierka

`obsah/recepty`: `zbierka.json` (druh, porcie, čas, práca, bez mäsa, sviatky, `vyskusane`), `sk.json` a `cs.json` (názov, suroviny po riadkoch, kroky, rady). **152 receptov**: 16 polievok, 62 hlavných jedál, 14 príloh a šalátov, 8 chlebov a pečiva, 30 sladkých, 22 raňajok a desiat. 108 z nich je bez mäsa, 12 je na Vianoce a Veľkú noc. Prvých 104 je domáca kuchyňa, od 31. 12. 2026 pribúdajú jednoduché novšie jedlá (šakšuka, gyros, falafel, granola…).

- **Pôvod:** napísal ich vlastnými slovami jazykový model (Claude) z ustálených pomerov klasických jedál, nie sú prevzaté zo žiadnej kuchárky ani stránky. Licencia CC BY-SA 4.0, pri recepte je „Napísané pre Poznámkovník“.
- **Nikto podľa nich ešte nevaril.** Každý má označenie „Zatiaľ nevyskúšané“ s vetou, čo to znamená. Kto recept uvarí a sedí, zmení mu `vyskusane` na `true`.
- **Do rodiny sa nič neposiela**, kým si človek recept nepridá. „Pridať medzi moje“ aj „Dať do jedálnička“ urobia vlastnú kópiu (`kopia_z`, `zdroj_nazov`, `licencia`), druhý raz sa použije tá istá. Jedálniček tak vedie na recept aj u toho, kto má aplikáciu po nemecky. Rady idú v kópii za posledný krok.
- **Nie je v nej** zaváranie, huby z lesa, surové vajcia ani mäso. Hydina, mleté mäso, rezne a ryby majú v kroku, ako spoznať, že sú hotové, strukoviny namáčanie a varenie domäkka, ryža včasné chladenie.
- **Rozdelenie** je v „Časti“. Tlačidlá sú na telefóne v jednom riadku, ktorý sa posúva, na počítači vedľa seba.
- **Test** (`app/test/zbierka.test.ts`): každá surovina sa rozoberie a je v postupe a naopak, časy spozná časovač, sk a cs majú rovnaké množstvá, časy aj stupne, kysnuté cestá majú vodu, soľ a droždie v medziach, štítok „Bez mäsa“ sedí so surovinami, zakázané slová tam nie sú. Chuť a správnosť pomerov test nepovie.

### Chlieb

Šesť receptov pre toho, kto pečie prvý raz, bez robota a bez zvláštnych pomôcok, od najľahšieho. Pri každom je celkový čas a z neho práca, voda v ml aj gramoch, sušené droždie a prepočet na čerstvé (trikrát toľko), teplota s ventilátorom aj bez, skúška prstom, 96 °C v strede a „Keď sa nepodarí“. Kvások nie je. Pomery na 100 % múky:

| Chlieb | Voda | Soľ | Sušené droždie | Iné |
| --- | --- | --- | --- | --- |
| z hrnca bez miesenia (cez noc) | 72 | 2 | 0,2 | |
| jednoduchý z formy | 66 | 2 | 1,4 | olej 5 |
| pšenično-ražný s rascou | 68 | 2 | 1,4 | ražná múka 30, ocot 3 |
| zemiakový | 40 | 2 | 1,4 | zemiaky 50, olej 5; aj s vodou zo zemiakov asi 79 |
| žemle | 30 a mlieko 30 | 2 | 1,4 | maslo 6, cukor 1 |
| placky z panvice | 20 a jogurt 50 | 2 | 1 | olej 9 |

### Druhý prepočet (24. 12. 2026)

Všetky recepty prešli ešte raz ako pri kontrole: tekutina a múka, droždie a prášok, soľ na hmotnosť jedla, teplota a čas, veľkosť formy, porcie. V prvých 46 sa opravilo:

- **soľ:** viac v kuracom paprikáši, rizote, leče a šošovici na kyslo, menej v cesnakovej polievke a bryndzových haluškách;
- **šošovicová polievka** má 1,8 l vody namiesto 1,5; **ovsená kaša** polovicu škorice;
- **perník** má prášok do pečiva namiesto sódy, lebo v ňom nie je dosť kyslého, čo by ju spotrebovalo;
- **bábovka** sa pečie 50 minút, nie 45, a má uvedený objem formy; **bublanina a perník** veľkosť plechu;
- **celkový čas** je dlhší pri lokšiach, plackách, šúľancoch, bábovke, medovníčkoch, vanilkových rožkoch a lineckom, lebo sa pečú po častiach;
- pri **ryži** je, čo so zvyškom.

**Vynechané:** karbonara (vajcia by ostali polosurové), bravčové na rasci, strapačky, tvarohová štrúdľa, mazanec a rohlíky (veľmi blízke tomu, čo v zbierke už je), quiche, puding, orechový koláč a oriešky, parené buchty a ryžový nákyp (pomery alebo formy nie sú bez vyskúšania dosť isté). Domáca majonéza chýba pre surové vajcia.

## Čítanie nahlas

Pri kroku je „Prečítať nahlas“, druhé ťuknutie zastaví; „Čítať každý krok“ platí na jedno varenie. Jazyk je podľa písmen receptu (ř, ě, ů je čeština, ľ, ĺ, ŕ slovenčina), inak podľa aplikácie. **Použije sa len hlas, ktorý beží v zariadení**; hlas zo siete nikdy, lebo by mu odišiel text receptu. Keď taký nie je, aplikácia to povie aj s tým, kde sa pridáva. Zvonenie časovača čítanie stíši.

Obrazovka pozná len `platforma.hlas` (`citaj`, `zastav`), čím sa číta, je vec platformy:

| | Kde | Podľa čoho sa pozná hlas bez siete |
| --- | --- | --- |
| prehliadač | `platforma/web-hlas.ts`, `speechSynthesis` | `localService` |
| aplikácia pre Android | `Hlas.kt`, systémový `TextToSpeech` | `isNetworkConnectionRequired` je nepravda a hlas nie je označený ako nestiahnutý |

V aplikácii pre Android ďalej platí:

- **Žiadne nové povolenie.** V manifeste pribudla len otázka na služby hlasu (`TTS_SERVICE` v `queries`); bez nej Android 11 a novší tvrdí, že v telefóne žiadna nie je.
- Služba hlasu sa spustí až pri prvom čítaní, mimo hlavného vlákna, a pustí sa pri zavretí aplikácie, pri ceste do nastavení a keď hlas pre jazyk nemá. Po návrate z nastavení sa preto nový hlas nájde hneď.
- Pri chýbajúcom hlase má oznam tlačidlo **Nastavenia hlasu**. Otvára obrazovku systému `com.android.settings.TTS_SETTINGS`, ktorá nemá verejne sľúbené meno; keď ju telefón nepozná, otvoria sa nastavenia telefónu.
- Text receptu ani jeho časť sa do záznamov telefónu nedostane.

## Recept z fotky

**Aplikácia fotku sama nečíta.** V novom recepte je „Recept z fotky“: krátky návod, ako text skopírovať funkciou zariadenia, a tlačidlo na jeho vloženie. Ukáže sa návod pre toto zariadenie (iPhone, Android, Windows); kde nie je jasné, všetky tri. Pri Androide hovorí, že cez Objektív fotku spracuje Google. Posledná veta pripomína skontrolovať čísla.

### Prečo sa nečíta v zariadení

Vyskúšané bolo rozpoznanie priamo v zariadení (Tesseract vo WebAssembly, slovenský a český slovník) aj s opravou bežných zámen, oknom s fotkou vedľa textu a sťahovaním až pri prvom použití. Fungovalo, aj bez internetu a bez zmeny pravidiel stránky, ale **neprešlo hranicou zo zadania** (90 % slov a 95 % množstiev), preto zapnuté nie je. Zlé množstvo v recepte je horšie než žiadne.

| Vyrobené ostré fotky strán, podľa ktorých sa neladilo | Slová | Množstvá |
| --- | --- | --- |
| druhá sada, 10 fotiek | 98,5 % | 92,3 % (84 z 91) |
| tretia sada, 10 fotiek | 99,0 % | 90,8 % (79 z 87) |
| štvrtá sada, 12 fotiek, rozhodujúca | 96,5 % | 92,7 % (76 z 82) |

Po druhej a tretej sade sa opravili odrážky pred číslom. V štvrtej, podľa pravidla určeného vopred zmeranej raz, bolo 11 strán bez chyby v množstvách a na jednej sa zliali dva stĺpce, takže nesedelo žiadne. Skutočné kuchárky by dopadli skôr horšie.

Rozpracované je vo vetve `praca/hlasfoto-rozpoznanie` aj s meraním. Chýba vlastné rozdelenie strany na stĺpce, nová sada a skutočné fotky. Pri zapnutí by sa na webe stiahlo asi 5,7 MB a APK (teraz 22,7 MB) by narástla odhadom o 11 MB, lebo každý z dvoch procesorov má svoju kópiu.

## Dáta

Polia sú v 0001 §5 (M13). Čo sa oproti návrhu pridalo a prečo:

- **`mnozstvo.do`** pri surovine: horný koniec rozsahu „2 – 3“.
- **`nazov` pri jedle v jedálničku**: napísané jedlo („pizza“) a pri recepte jeho názov v tej chvíli. Súkromný recept v spoločnom jedálničku ostatní neotvoria, názov však vidia.
- **`stitky` receptu** (od 0.6.0): kategória ako `cast:<kľúč>`, napr. `cast:polievky`. Schéma sa nemení, pole je od začiatku množina textov a dovtedy bolo prázdne. 0.5.0 ho neukáže a pri úprave, presune, exporte aj dovoze ho nechá tak, ako je. Kópia zo zbierky ho dostane hneď. Keď dvaja naraz zvolia rôznu, platí všade tá, ktorá je v poradí častí skôr; ďalšia voľba ju nahradí. Iné štítky v poli ostanú.
- **`z_receptov` pri veci na zozname**: mapa Id receptu → `{ pocet, jednotka }` v gramoch, mililitroch alebo kusoch. Každý recept má vlastný kľúč, preto sa odoslania z dvoch telefónov bez spojenia sčítajú. Časť od človeka je v `mnozstvo.rucne` a **súčet sa ráta pri čítaní** (`packages/jadro/src/moduly/mnozstvo.ts`). `mnozstvo.pocet` je odpis súčtu pre 0.1.2; keď `rucne` chýba, množstvo naposledy zapísala 0.1.2 a jej číslo platí celé. Kto množstvo zmaže alebo vynuluje, tomu ďalší recept začne počítať odznova; čo poslali predošlé, už neplatí.
- **Zmena jednotky** (kg na g, aj v 0.1.2) súčet nepokazí, lebo príspevky majú vlastnú. Kusy, balenie a gramy sa sčítať nedajú, vtedy na zozname pribudne nová vec.
- **Tá istá vec z receptov dvakrát** (dvaja ju poslali bez spojenia) je na obrazovke jeden riadok: ten istý recept sa ráta raz a platí väčšie množstvo, rôzne recepty a časti od ľudí sa sčítajú. Nadbytočný záznam zmizne pri ďalšom odoslaní alebo úprave; ostáva vždy najstarší, aby dve zariadenia nezmazali každé iný. Vec napísaná rukou ostane zvlášť.
- **Známe medze:** kým vec po súbežnom odoslaní niekto v novej verzii nezmení, 0.1.2 pri nej ukazuje menšie množstvo. Keď jeden telefón vec už kúpil a druhý bez spojenia poslal ten istý recept, ostane druhá na zozname nekúpená: radšej vec navyše než skrytá. Keď dvaja naraz prepíšu ručné množstvo, platí jedno z nich, ako doteraz. Keď niekto nadbytočný záznam uprace a iný naň v tej chvíli bez spojenia pošle ďalší recept, treba ho poslať znova; zoznam ho ponúkne.
- Odškrtnuté suroviny, porcie a krok sú v nastavení zariadenia `m13.varenie` a platia 12 hodín. Časovače sú v `localStorage`.
- `kuchyna` sa zatiaľ nezakladá; hodnotenie a história varenia skončia kódom `este_nie_je`.

Export (aj ako texty), dovoz, spojenie účtov, odchod z rodiny s kópiou a kôš platia aj pre recepty a jedálniček. Zdieľanie dá receptu nové Id, preto sa jedálničky od minulého týždňa po osem týždňov dopredu prepíšu na nové.

## Rozhodnuté bez vlastníka

1. **Vlastnú fotku** si človek pridá v otvorenom recepte (od 30. 12. 2026, 0021). Dovtedy nebola: server prílohy neprijíma (V5) a ostala by len v jednom telefóne.
2. Modul je pod „Viac“, lišta sa nikomu nepohne. Dá sa vypnúť; s ním zmizne aj panel na Prehľade, údaje ostanú.
3. Kto má rodinu, tomu sa nový recept ponúkne pre ňu; „Len ja“ je jedno ťuknutie. Nový recept má štyri porcie.
4. Deň má raňajky, obed, večeru a iné, na každom mieste jedno jedlo. Prvé voľné sa vyberie samo: obed, potom večera.
5. Týždeň sa začína pondelkom vo všetkých jazykoch.
6. Tlač je len na počítači; na telefóne sa recept dá poslať ako text.
7. Recepty majú vlastné hľadanie, v spoločnom hľadaní v poznámkach zatiaľ nie sú.
8. Suroviny pri kroku nájde aplikácia podľa slov v texte. Keď si nie je istá, neukáže nič; celý zoznam je vždy na jedno ťuknutie.

9. Čítanie z fotky sa nezaplo, lebo neprešlo hranicou zo zadania; na jeho mieste je návod.
10. Každý recept má maľovaný obrázok (od 29. 12. 2026, `docs/obrazky/README.md`): zo zbierky a jeho kópia svoj vlastný, ostatné jeden zo štyroch všeobecných podľa názvu a surovín (`recepty/obrazok.ts`). Označenie „Zatiaľ nevyskúšané“ je len v zbierke, vlastná kópia je už recept toho, kto si ju upravuje.

## Neoverené

- **Recepty zo zbierky** nikto neuvaril.
- **Čítanie nahlas:** v aplikácii pre Android ho skúša emulátor so službou Google a jej anglickým hlasom v režime Lietadlo (začiatok, koniec, zastavenie, ticho po odchode) a s chýbajúcim slovenským hlasom až po otvorenie nastavení. **Slovenský a český hlas nepočul nikto** nikde: ani v telefóne s Androidom, ani na iPhone, vo Windows a v Chrome. Neskúšané sú služby hlasu iných výrobcov (Samsung). Či Chrome na Androide údaj `localService` hovorí pravdivo aj pri hlasoch Google, treba overiť na telefóne.
- **Návody na skopírovanie textu z fotky** (iPhone, Google Fotky, Windows 11) nikto neprešiel na zariadení a mená tlačidiel sa v nich môžu líšiť podľa verzie. Ako dobre tieto funkcie čítajú slovenčinu, nevieme.
- **Skutočný telefón:** zvuk časovača na iPhone (aj s prepínačom ticha) a na Androide a to, či displej naozaj nezhasne. Skúšané je to v Chrome na počítači.
- **Tlač v Safari a Firefoxe:** rozmery A5 a A4 sú overené v Chrome. Prehliadač, ktorý veľkosť strany z webu neberie, vytlačí recept na nastavený papier.
- **Rozbor** je skúšaný na vymyslených textoch podľa zvykov piatich jazykov, nie na väčšej zbierke skutočných stránok.
- **Jazyk:** texty v angličtine, nemčine a ruštine a skloňovanie surovín v češtine prečíta až rodený hovoriaci (`docs/slovnik.md`).

## Veľkosť

Prvá obrazovka sa nezmenila (strop 95 kB drží). Recepty pridali asi 45 kB, zbierka s čítaním 51 kB; ostatné časti majú spolu 633 kB a strop je 650. Modul aj jeho texty sa načítajú, až keď ho niekto otvorí; texty jedného jazyka aj s Prehľadom.

Strážia to časti `v`, `v2`, `v3` a `v4` v `skusky/skusky.py`, `app/test/recept-z-fotky.test.ts`, `src-tauri/nastroje/skuska_hlasu.mjs` v emulátore, testy R54 až R57 (`docs/testy-jadra.md`), `app/test/recepty.test.ts`, `app/test/zbierka.test.ts`, `app/test/kategorie-receptov.test.ts` a náhodná séria `SERIA=recepty`.
