# 0012 – Recepty a jedálniček

- Stav: návrh z 23. 12. 2026, čaká na súhlas koordinátora. Kde zadanie nechalo voľnosť, rozhodol pomocník RECEPTY; také miesta sú v časti „Rozhodnuté bez vlastníka“.
- Je to prvá časť M13. Hodnotenie, história varenia, plánovač a zdravie v nej nie sú a aplikácia o nich nič nehovorí. **O tom, či je jedlo pre niekoho vhodné, sa nevyjadruje.**

## Čo je na obrazovke

| Obrazovka | Čo ukáže |
| --- | --- |
| Recepty (`#/recepty`) | karty podľa abecedy, hľadanie v názve aj surovinách; prázdna má jeden krátky príklad |
| nový recept a úprava (`#/recepty/novy`, `#/recepty/<Id>/upravit`) | názov, suroviny po riadkoch, postup po riadkoch, porcie, odkaz na zdroj; „Vložiť celý recept“ a „Recept z fotky“ |
| recept (`#/recepty/<Id>`) | všetko na jednej stránke, suroviny sa dajú odškrtávať, plus a mínus pri porciách |
| Varíme (`#/recepty/<Id>/varit`) | jeden krok veľkým písmom, pri ňom suroviny, ktoré spomína, a bežiace časovače |
| Zbierka (`#/recepty/zbierka`, recept `#/recepty/zb-…`) | hotové recepty s hľadaním a štítkami; len po slovensky a po česky |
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
- Názvy sú v prvom páde podľa slovníka nákupu a malej tabuľky v `nakup.ts`: „hladkej múky“ → „Hladká múka“. Voda sa nenakupuje.
- **Opakované odoslanie nič nezdvojí:** vec na zozname si pamätá, koľko pre ktorý recept (`z_receptov`). Nové číslo to staré nahradí a čo k nej pridal človek, ostane.

## Zbierka

`obsah/recepty`: `zbierka.json` (druh, porcie, čas, práca, štítky, `vyskusane`), `sk.json` a `cs.json` (názov, suroviny po riadkoch, kroky, rady). **104 receptov** domácej kuchyne: 13 polievok, 43 hlavných jedál, 8 príloh a šalátov, 8 chlebov a pečiva, 20 sladkých, 12 raňajok a desiat. 70 z nich je bez mäsa, 12 je na Vianoce a Veľkú noc.

- **Pôvod:** napísal ich vlastnými slovami jazykový model (Claude) z ustálených pomerov klasických jedál, nie sú prevzaté zo žiadnej kuchárky ani stránky. Licencia CC BY-SA 4.0, pri recepte je „Napísané pre Poznámkovník“.
- **Nikto podľa nich ešte nevaril.** Každý má označenie „Zatiaľ nevyskúšané“ s vetou, čo to znamená. Kto recept uvarí a sedí, zmení mu `vyskusane` na `true`.
- **Do rodiny sa nič neposiela**, kým si človek recept nepridá. „Pridať medzi moje“ aj „Dať do jedálnička“ urobia vlastnú kópiu (`kopia_z`, `zdroj_nazov`, `licencia`), druhý raz sa použije tá istá. Jedálniček tak vedie na recept aj u toho, kto má aplikáciu po nemecky. Rady idú v kópii za posledný krok.
- **Nie je v nej** zaváranie, huby z lesa, surové vajcia ani mäso. Hydina, mleté mäso, rezne a ryby majú v kroku, ako spoznať, že sú hotové, strukoviny namáčanie a varenie domäkka, ryža včasné chladenie.
- **Štítkov** je deväť a jeden recept môže mať viac. Na telefóne sú v jednom riadku, ktorý sa posúva, na počítači vedľa seba.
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

V novom recepte je „Recept z fotky“. V slovenčine a češtine sa tlačená strana prečíta **v zariadení**, fotka ani text ho neopustia a fotka sa ani neuloží. V každom jazyku je v tom okne aj návod, ako text skopírovať funkciou zariadenia (iPhone, Android, Windows); podľa zariadenia sa ukáže ten jeho. Pri Androide hovorí, že cez Objektív fotku spracuje Google.

- **Nič sa neuloží samo.** Text ide do poľa vedľa fotky s vetou „Skontroluj čísla podľa fotky.“ Do receptu sa rozdelí až tlačidlom Rozdeliť; zavretie okna ho zahodí.
- **Otáznik namiesto hádania.** Slovníky nepoznajú znaky ½, ¼, ¾. Kde sa zlomok nedá určiť, napíše sa „? lyžičky“ a okno povie, že ho treba doplniť. Rozbor taký riadok berie ako surovinu bez množstva.
- **Oprava zámen** (`fotka/oprav.ts`, čistá funkcia) mení len to, čo inak nedáva zmysel: „11 vody“ → „1 l vody“, „5OO g“ → „500 g“, „14 lyžičky“ → „¼ lyžičky“ (pri štrnástich by bolo „lyžičiek“), „180 "C“ → „180 °C“. Spája aj vety zalomené na strane a vynechá číslo strany.
- **Keď sa text nenájde,** okno to povie a ponúkne návod; nezmysel nevloží.
- **V aplikácii pre Android sa odfotiť priamo nedá,** len vybrať fotku. Obal by práve odfotenú fotku nechal v priečinku aplikácie, a okno hovorí, že sa neukladá.

### Čím sa číta

`tesseract.js-core` 7.0.0 (Tesseract preložený do WebAssembly) a slovníky `slk` a `ces` z `@tesseract.js-data`, všetko Apache-2.0. Nová závislosť je potrebná: prehliadač rozpoznanie textu nemá a služba na internete by fotku videla. Celý `tesseract.js` netreba, jeho časť (stiahnuť, spustiť, prečítať) je v `fotka/tesseract-robotnik.ts` na asi sto riadkoch a bez ďalších deviatich balíkov.

- Oba slovníky sa použijú naraz. Presnosť aj čas sú rovnaké ako s jedným správnym a človeka sa netreba pýtať, v akom jazyku je kuchárka.
- **Web:** asi 5,7 MB sa stiahne z vlastnej adresy, až keď niekto vyberie prvú fotku; okno to vopred povie. Potom ich drží pomocný skript (zoznam `NA_VYZIADANIE`) a čítanie funguje bez internetu.
- **Android:** súbory sú v APK. Každý z dvoch procesorov má svoju kópiu, preto by APK narástla z 22,7 MB odhadom o 11 MB (nemerané).
- **Pravidlá stránky (CSP) sa nemenili.** Vlákno aj WebAssembly sú z vlastnej adresy a to už povoľovali.
- Pred čítaním sa vyrovná svetlo (tieň ruky, tmavý kraj) a natočenie. Bez vyrovnania natočenia sa stĺpce pomiešajú: slov bolo správne 89 %, s ním 98 %. Skúša sa aj viac naklonená a hore nohami otočená strana.

### Namerané

**Stav: vypnuté, hranicu zo zadania (90 % slov a 95 % množstiev) to neprešlo.** Čítanie je len v tejto vetve (`praca/hlasfoto-rozpoznanie`), v aplikácii je namiesto neho návod.

Meraná je celá cesta v Chrome na 50 vyrobených fotkách (12 Mpx, natočenie do 5°, perspektíva, tieň, prehnutá strana, šum, JPEG). Množstvo je správne, keď ho aplikácia po rozdelení priradí k správnej surovine. Podľa prvej sady vznikli opravy, preto o hranici nehovorí nič; ostatné tri sú zmerané vždy skôr, než sa podľa nich čokoľvek zmenilo.

| Sada | Fotiek | Slová | Množstvá | Čo pokazilo množstvá |
| --- | --- | --- | --- | --- |
| prvá, ladiaca | 14 | 98,8 % | 96,9 % (124 zo 128) | znak ½ |
| druhá | 10 | 98,5 % | 92,3 % (84 z 91) | odrážka pred jednotkou, surovina zalomená v zátvorke |
| tretia | 10 | 99,0 % | 90,8 % (79 z 87) | odrážka prečítaná ako „=“ alebo „»«“ |
| štvrtá, rozhodujúca | 12 | 96,5 % | 92,7 % (76 z 82) | jedna strana, na ktorej sa zliali dva stĺpce; ostatných 11 bolo bez chyby |
| horšie fotky (rozmazané, 6 až 8°) | 4 | 70,2 % | 73,0 % (27 z 37) | jedna sa neprečítala vôbec, potom opravené |

**Čo chýba:** vlastné rozdelenie strany na stĺpce pred čítaním (Tesseract ho robí sám a raz z dvanástich zle), potom nová sada a skutočné fotky z kuchárok. Meranie je v `skusky/recept-z-fotky`.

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

9. Rozpoznanie z fotky je len v tejto vetve, lebo neprešlo hranicou zo zadania.
10. Zbierka nemá obrázky; vlastné recepty ich tiež nemajú. Označenie „Zatiaľ nevyskúšané“ je len v zbierke, vlastná kópia je už recept toho, kto si ju upravuje.

## Neoverené

- **Recepty zo zbierky** nikto neuvaril.
- **Čítanie nahlas:** v aplikácii pre Android ho skúša emulátor so službou Google a jej anglickým hlasom v režime Lietadlo (začiatok, koniec, zastavenie, ticho po odchode) a s chýbajúcim slovenským hlasom až po otvorenie nastavení. **Slovenský a český hlas nepočul nikto** nikde: ani v telefóne s Androidom, ani na iPhone, vo Windows a v Chrome. Neskúšané sú služby hlasu iných výrobcov (Samsung). Či Chrome na Androide údaj `localService` hovorí pravdivo aj pri hlasoch Google, treba overiť na telefóne.
- **Recept z fotky** je zmeraný na vyrobených fotkách. Skutočná kuchárka (lesklý papier, ozdobné písmo, obrázok pod textom, prehnutá strana pri väzbe) môže dopadnúť horšie. Rýchlosť a pamäť v skutočnom telefóne a čítanie v Safari na iPhone nie sú overené. Návody pre iPhone, Google Fotky a Windows 11 sú napísané podľa ich opisu, nie prejdené na zariadení; ako dobre tieto funkcie čítajú slovenčinu, nevieme.
- **Skutočný telefón:** zvuk časovača na iPhone (aj s prepínačom ticha) a na Androide a to, či displej naozaj nezhasne. Skúšané je to v Chrome na počítači.
- **Tlač v Safari a Firefoxe:** rozmery A5 a A4 sú overené v Chrome. Prehliadač, ktorý veľkosť strany z webu neberie, vytlačí recept na nastavený papier.
- **Rozbor** je skúšaný na vymyslených textoch podľa zvykov piatich jazykov, nie na väčšej zbierke skutočných stránok.
- **Jazyk:** texty v angličtine, nemčine a ruštine a skloňovanie surovín v češtine prečíta až rodený hovoriaci (`docs/slovnik.md`).

## Veľkosť

Prvá obrazovka sa nezmenila (strop 95 kB drží). Recepty pridali asi 45 kB, zbierka s čítaním 51 kB; ostatné časti majú spolu 633 kB a strop je 650. Modul aj jeho texty sa načítajú, až keď ho niekto otvorí; texty jedného jazyka aj s Prehľadom.

Čítanie z fotky má v zostave vlastný strop 5 800 kB (skutočnosť 5 667) a do žiadnej obrazovky sa samo nestiahne.

Strážia to časti `v`, `v2`, `v3` a `v4` v `skusky/skusky.py`, `app/test/recept-z-fotky.test.ts`, `src-tauri/nastroje/skuska_receptov.mjs` v emulátore, testy R54 až R57 (`docs/testy-jadra.md`), `app/test/recepty.test.ts`, `app/test/zbierka.test.ts` a náhodná séria `SERIA=recepty`.
