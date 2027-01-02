# 0031 – Mladý objaviteľ a Ako na to

- Stav: želanie vlastníka z 1. 1. 2027 (2:07 až 2:38), pracuje sa vo vetve verzie 0.7.0.
- Vlastník: „prefektné by bolo aj historik…“, „mladý genetik, prírodovedec, ornitológ, rastliny, huby“, „ako sa viaže kravata, motýlik, šatka“, „prvá pomoc ešte k Ako na to“, „aby tie vzdelávacie hry a všetky aktivity mali profesionálne urobenú grafiku“.

## Čo to je

Dve skupiny časti Oddych: **Ako na to** (`akonato`, rady krok za krokom) a **Mladý objaviteľ** (`objavuj`). Aktivita nie je učebnica: vždy je v nej niečo, čo človek robí rukami (spája, odkrýva, skladá, pozoruje), a fakt príde ako odmena za to, čo práve urobil. Najviac dve krátke vety naraz.

## Rám (`app/src/moduly/hry/objavy`)

| Súbor | Na čo je |
|---|---|
| `Obrazovka.svelte` | hlavička, posúvaný alebo pevný obsah, okno s návodom a zdrojmi, iskry; kým má aktivita `spat`, ide o úroveň vyššie aj tlačidlo späť v telefóne |
| `obsah.svelte.ts` | `new Obsah<T>('<id>')`: `priprav()` pred zobrazením, `teraz` je obsah v zvolenom jazyku |
| `zbierka.svelte.ts` | `zbierka.objav(id, vec)`, `zbierka.objavene(id)`; len v zariadení |
| `Kviz.svelte`, `kviz.ts` | kvíz; správna odpoveď je v obsahu prvá, zlá sa netrestá a vysvetlí |
| `dalej.ts` | `ukazDalej`: po odpovedi posunie obrazovku tak, aby bolo vidno tlačidlo Ďalej aj naležato |
| `rozrobene.ts` | rozrobená jama, slnečnica či nádoba počká, kým sa človek vráti; len v pamäti, do zariadenia sa nezapisuje |
| `../pohyb.ts` | `zivaSlucka`: stále animácie po minúte bez dotyku zaspia a prvým dotykom sa zobudia |

Aktivita je `samostatna: true`, jej kód je v `moduly/hry/<id>/Hra.svelte`. Názov, veta a návod sú v `texty/hry/<jazyk>.ts` (`hry.<id>`), krátke slová ovládania v `texty/hry/<jazyk>.ts` pod `<id>`, **dlhý obsah** v `obsah/objavy/obj-<id>-<jazyk>.json` (stiahne sa až s aktivitou).

## Fakty a zdroje

- Nič z pamäti. Každý fakt je overený v dôveryhodnom zdroji (úrad, múzeum, vedecká ustanovizeň, encyklopédia) a zdroj je v `obsah/objavy/obj-zdroje.json` s dňom overenia. Text je vlastný, nie prepísaný.
- Zdroj s `"overene": "neoverene"` ešte nikto nečítal: aplikácia ho neukáže a **pred vydaním nesmie ostať ani jeden**. Zoznam viet na overenie má vlákno A.
- Čísla, ktoré sa menia alebo sú sporné, sa píšu zaokrúhlene („asi 66 miliónov rokov“) alebo vôbec. Sporné udalosti dejín sa opisujú vecne.
- **Prvá pomoc** ide len podľa platných odporúčaní a pred vydaním ju číta vlastník. Huby: podľa aplikácie sa na jedenie nezbierajú, je to na každej obrazovke s hubami. Elektrina: do zásuvky sa nesiaha.
- Odkazy na zdroje otvorí človek sám; aplikácia z nich nič nesťahuje.

## Obrázky

Maľované obrázky prídu ako `hra-<id>.webp` (`docs/obrazky/harky.json`, hárky 85 až 100) a chytia sa samy cez `obrazokHry('<id>')`. Kým nie sú, má aktivita vlastnú kresbu v kóde, ktorá vyzerá hotovo. Kresba nesmie učiť nesprávny tvar.

## Elektrotechnik a Hydraulika

Obe sú stavebnice s úlohami a voľným stolom; zoznam úloh a lístok po splnení sú spoločné (`objavy/MapaUloh.svelte`, `objavy/Vyhra.svelte`). Hydraulika (`hydraulika/logika.ts`) počíta tlak v uzloch a prietok v hadiciach 60-krát za sekundu a piest sa posúva podľa toho, koľko oleja doň pritečie; tlak bremena je sila delená plochou piesta. Hadica vydrží 220 barov, poistný ventil sa otvára pri 150. Úloha je splnená, keď sa jej kroky naozaj odohrajú po poradí (zdvihni a spusti), nie keď je potrubie rovnaké ako riešenie. Deväť úloh má riešenie, ktoré skúška zapojí a prehrá.

## Genetik

`genetik/logika.ts` dedí naozaj: mláďa dostane z každej vlastnosti po jednej alele od oboch rodičov. Farba sa mieša (modrá a žltá dajú zelenú), pri ostatných jedna podoba prevláda a druhá je skrytá. Vlastnosti sú nezávislé, čo je zjednodušenie; aplikácia pri ľuďoch vždy hovorí, že rozhoduje mnoho génov aj prostredie. Desať želaní skúša v testoch „chovateľ“, ktorý vyberá pár podľa `najlepsiPar`, a musí ich splniť. Voľné stádo (najviac osem) ostáva v zariadení. V ruštine sa písmená DNA píšu azbukou (А, Т, Ц, Г), ako v tamojších učebniciach.

## Astronóm

Obloha je skutočná: `astronom/obloha.ts` ráta Slnko, Mesiac a planéty z dátumu (približné prvky JPL, hlavné členy Meeusovho radu, presnosť asi desatina stupňa) a testy ich porovnávajú so zatmeniami a stretnutiami planét, ktoré sa naozaj stali. Nič sa nesťahuje. Miesto je obec z Prehľadu (`m15.obec`), ak ju má človek vybranú; inak stred Slovenska. Obec sa len číta v zariadení. Slabé hviezdy medzi súhvezdiami sú ozdoba a nedá sa na ne ťuknúť; 130 jasných hviezd a 16 súhvezdí je z katalógu (`hviezdy.ts`). V slnečnej sústave sú smery planét pravdivé, veľkosti a vzdialenosti nie, a návod to hovorí. Pri zatmení Slnka kvíz pripomína okuliare.

## Historik

Štyri činnosti nad jedným zoznamom údajov (`historik/logika.ts`): Rieka času, Zoraď dejiny, Čo sem nepatrí a zbierka; kvíz je spoločný. Roky sú len v `logika.ts`, slová len v obsahu, test stráži, že sedia k sebe.

- **Rieka času** je obyčajný vodorovný posun prehliadača a pod ním plátno (`krajina.ts`), preto má zotrvačnosť ako všade inde. Každá zo 17 zastávok má svoju náladu (nebo, kopce, tráva, voda, závoj) a medzi nimi sa farby miešajú. Na plátne sú neviditeľné tlačidlá, aby fungovala klávesnica a čítačka.
- **Kresby** sú v `stavby.ts`, `ludske.ts` a `predmety.ts`: jedna vec, jedna funkcia, nohy na (0, 0). Tá istá kresba je na rieke, na karte udalosti, vo výjave aj v zbierke. Osobnosti sú len naznačené dobovým odevom, nie sú to podobizne; živí politici tu nie sú. Vlajky a znak majú pravdivé farby a pomery.
- **Ťažké obdobia** (`ticha`: vojna, 1968, vpády, bitky) nemajú iskry, konfety za ne ani veselý zvuk, v texte je len vec a dátum.
- **Zoraď dejiny:** sedem kôl s čoraz menším rozostupom rokov a hra bez konca s tromi chybami. Zle vložená karta si na svoje miesto preletí sama. Dve karty s tým istým rokom sa v kole nestretnú.
- **Čo sem nepatrí:** vec nepatrí, keď je jej `rok` väčší než rok výjavu. Plodiny a zvieratá z Ameriky majú rok príchodu do Európy, nie vzniku.
- Postup je v zariadení pod `m17.historik`. Id zastávok, vecí, udalostí, kôl a výjavov sa po vydaní nemenia.

## Prvá pomoc a Praktické rady (skupina Ako na to)

Obe sú kroky po jednom (`moduly/hry/kroky/Krokovanie.svelte`): obrázok, veľký text, vpred a späť, šípky na klávesnici a displej, ktorý nezhasne. Prvá pomoc a väčšina rád má maľované obrázky: v modrom je ten, komu sa pomáha, v oranžovom ten, kto pomáha. Uzly, skladanie látky, značky na visačkách a adresa sú údaje (`kroky/tvary.ts`, plátno 320 × 220), lebo tam musí sedieť každý ohyb; kravata, motýlik a šatka sa kreslia kódom na maľovanú postavu (`podViazanim`).

- **`prvapomoc`**: dvanásť situácií na úvode a ďalšie, do ktorých vedie odpoveď (oživovanie dospelého, dieťaťa a dojčaťa, defibrilátor, silný kašeľ, rana na trupe a na hrudníku, úpal, úraz). Postup sa **vetví podľa toho, čo človek vidí**: krok s otázkou nemá „Ďalej“, len odpovede (`VOLBY`, `ODBOCKY`, `DALEJ` v `prvapomoc/logika.ts`). Na každom kroku je tlačidlo „Nereaguje“, pri nereagujúcom „Začať oživovať“.
- **Čo sa nesmie pokaziť** a stráži `hry-prvapomoc.test.ts`: kto nedýcha normálne alebo lapá po dychu, ide na oživovanie, nikdy nie do stabilizovanej polohy; neistota znamená oživovať; po úraze sa človek neotáča; dojčaťu sa nestláča brucho; dieťa a dojča začínajú piatimi vdychmi; volá sa hneď na začiatku. Čísla a „najviac“ a „aspoň“ sú vo všetkých jazykoch rovnaké.
- **Odkiaľ to je:** európske odporúčania ERC 2025, tri kapitoly s úplnou citáciou a DOI (First Aid, Adult Basic Life Support, Paediatric Life Support); čo v nich nie je, je zo Slovenského Červeného kríža, zo záchrannej služby, od WHO, NHS a z príručky Merck Manual. Zdroje sú vidieť dole na úvodnej obrazovke. **Logá organizácií tam nedávame**, vyzeralo by to, že aplikáciu schválili; rovno je napísané, že ju nevydali ani neschválili. 2. 1. 2027 texty prešli krížovou kontrolou, ktorú dal urobiť vlastník, a potom ešte nezávislou kontrolou všetkých piatich jazykov proti originálom. Nie je to lekárske schválenie.
- **Zámerne tu nie je:** aspirín ani iný liek (rozhodne operátor), pomer 15 : 2 (patrí zdravotníkom), veľkosť popáleniny v percentách, číslo toxikologického centra (pri otrave hubami sa volá záchranka).
- Volá sa 112 (vo všetkých jazykoch) a 155 (len po slovensky a česky, platí v oboch krajinách). Tlačidlo je odkaz `tel:`, v Androide otvorí vytáčanie s číslom (`ACTION_DIAL`), zavolá vždy človek. **Kto zmení číslo alebo poradie krokov, musí ho znova overiť.** Metronóm má 110 úderov za minútu a beží aj na ďalších krokoch, kým ho človek nezastaví; kto netrafí vdychy, ťukne a hneď stláča ďalej.
- **Bez internetu:** kód a texty prvej pomoci sa stiahnu už s úvodom Oddychu (`prvapomoc/vopred.ts`), obrázky pri jej prvom otvorení. V aplikácii pre Windows a Android je všetko hneď v zariadení.
- **Úraz elektrinou nemá vlastnú situáciu**, v dovolených zdrojoch sme postup nenašli; spadnuté drôty a zapnuté spotrebiče sú v kroku o bezpečí.
- **`akonato`**: 29 rád v piatich skupinách (piata je „Do práce“), id rady je v zbierke „viem to“ a po vydaní sa nemení. Kravata, motýlik a šatky sú kreslené ako v zrkadle a dajú sa otočiť; vľavo a vpravo v texte je vždy z pohľadu toho, kto si ich viaže.
- **Uzol sa nekreslí od oka.** V `akonato/lano.ts` je krivka a zápis, ktorý prameň ide pri krížení navrchu; `hry-akonato.test.ts` z toho vypočíta Jonesov polynóm a porovná ho so správnym uzlom (osmička, ambulančný nie je babský). Skladanie látky (`skladanie.ts`) sa počíta z rozmerov.
- **Maľované kroky** (hárky 105 až 129) ukazuje `kroky/Malba.svelte`; ktorý obrázok patrí ku ktorému kroku a aké značky na ňom kreslí aplikácia, je v `prvapomoc/obrazky.ts` a `akonato/obrazky.ts`. Na obrázku nie je nikdy písmo, šípka ani číslo. Hárky rozstrihá `scripts/obrazky_kroky.py`; pri radách, kde obrázok nie je, sa ukáže kresba z kódu. Kto pridá obrázok prvej pomoci, porovná polohu rúk, hlavy a tela s textom kroku. Obrázky prvej pomoci sa stiahnu všetky hneď pri prvom otvorení, v núdzi nemusí byť signál.
- Maľované obrázky kartičiek sa chytia samy podľa `obrazok` v `akonato/kresby.ts` (hárky 87 a 88).
- **Adresa na obálke** je vzor z obsahu (`vzor` pri rade `adresa`: tri riadky príjemcu, tri odosielateľa), preto má každá reč miestne poradie a vymyslené meno a obec. PSČ zo samých núl nepatrí nikomu. Pri okne musí ostať poznámka, že vysoké okná umýva dospelý.
## Vykopávky (`vykopavky`)

Želanie vlastníka z 1. 1. 2027: „ten, čo robí vykopávky a nachádza dinosaurov, prehistorických človekov, tak by sa naučil všetky praveké prehistorické obdobia od najstarších na zemi“.

- **Obdobia** (`data.ts`) majú hranice z platnej medzinárodnej stupnice (International Chronostratigraphic Chart 2026-06); keď sa stupnica zmení, mení sa `data.ts` aj vety `kedy` v obsahu a skúška stráži, že sedia vo všetkých jazykoch. Hodiny hore prepočítavajú čas na jeden deň, pásik pod nimi je v správnom pomere.
- **Jama** (`logika.ts`, `platno.ts`): platne skaly vydržia dva údery kladivkom, piesok berie štetec po zrnkách, pod skalu sa nedostane. Kto neťahá prstom, čistí tlačidlom „Po kúskoch“. Nález sa nedá pokaziť, kladivko mimo skaly len poradí vziať štetec.
- **Kostry** (`kosti.ts`) sú vypočítané z kriviek a rozdelené na diely; živé zviera (`zvierata.ts`) je nakreslené na tých istých miestach, preto telo sadne na zložené kosti a tlačidlo Kosti ukáže oboje. Počty prstov, rohov, platní a ostňov stráži skúška; kto kresbu mení, overí ich v múzeu.
- **Obrázky:** `hra-nalez-nadoba`, `-klin`, `-jantar`, `-amonit`, `-stopa`, `-kladivko`, `-stetec` nahradia kresbu nálezu a nástroja, `hra-<zviera>` (hárok 89) pribudne na kartu v múzeu. V jame ostáva skamenelina a v scéne s kostrou kresba z kódu, lebo len tá sedí na kosti a je v mierke s človekom.
- **Moravianska venuša a Gánovce** sú opísané vecne; originál neandertálca je v Národnom múzeu v Prahe.
- Id nálezov a `kostra-<zviera>` sú v zbierke objavov a po vydaní sa nemenia. Kreslí sa SVG bez vložených štýlov, lebo ich stránka nepovoľuje.
## Robot

`robot` (želanie vlastníka z 1. 1. 2027: „či by sa tam aj robotika dala dať a programovanie, ale nenáročnou formou – objavovanie princípov programovania a príprava na programovacie jazyky“): robot na ostrovoch z políčok, 26 úloh s kockami, 10 na písanie a 10 na hľadanie chyby.

- **Vykonáva sa vždy text v Pythone.** Kocky sa premenia na text (`program.ts`) a ten číta a robí vlastný malý Python (`python.ts`). Kód vedľa kociek je preto naozaj to, čo robot robí; JavaScript je ten istý program inak zapísaný a len sa ukazuje. Nič nejde cez `eval`, `Function` ani vložený skript, beh má strop 1 500 krokov.
- **Čo vie:** volania, `for … in range()`, `while`, `if / elif / else`, `def` s parametrami a `return`, `break`, `continue`, celé čísla, porovnania, `and`, `or`, `not`. Reťazce, zoznamy a `import` nie; povie to vetou. Chyba má vždy číslo riadka, slová k nej sú v obsahu (`kod`).
- **Beh sa spočíta naraz** (`beh.ts`) a obrazovka ho prehráva, preto sa dá zastaviť, krokovať a vrátiť. Úloha je splnená, až keď program skončí a robot naozaj stojí v cieli.
- **Úlohy** sú v `urovne.ts`, mapa je pár riadkov znakov. Kde treba podmienku alebo premennú, má úloha viac ostrovov a ten istý program musí platiť na všetkých. Skúška každé riešenie vykoná a hľadaním všetkých ťahov overí, že bez nového pojmu sa do dovoleného počtu kociek nezmestí. Id úloh sa nemenia, sú v postupe `m17.robot`.
- **Hviezdy** sú za najkratšie známe riešenie, pri chybách za najmenej zmenených riadkov. Kto si dá ukázať riešenie, má jednu.
- **Obrázky:** `hra-robot-<dole|hore|vlavo|vpravo|strom|kaluz|kluc|brana|debna|ciel|nabijacka|suciastka>.webp` nahradia kresby z `postava.ts` na tom istom mieste (zem je 12 % od spodného okraja štvorca). S maľovaným robotom ostane pohyb, ale nie žmurkanie a výrazy očí.

## Meteorológ

Dielňa počasia (`meteorolog/pocasie.ts`) má jednoduché pravidlá, ktoré idú správnym smerom: oblak vznikne, keď vzduch stúpa, hmla a rosa, keď stojí; výška základne oblakov je 125 m na stupeň rozdielu teploty a rosného bodu. Návod hovorí, že je to zjednodušenie. Krajinu (`scena.ts`) kreslí plátno najviac 30-krát za sekundu; kto má obmedzený pohyb, tomu obloha neblýska. Dúha a slnko nie sú nikdy na jednom obrázku, lebo dúha je vždy oproti slnku. Oblaky (`mraky.ts`) sa počítajú zo šumu bod po bode, každý z desiatich druhov podľa znakov z atlasu. Rady do búrky pred vydaním prečíta vlastník.

## Remeselník

Tri dielne. Hrnčiar (`remeselnik/tocenie.ts`): nádoba je obrys so 48 polomermi, hlina sa nestráca (vyššia je užšia), kresba má skutočné osvetlenie a na pomalom telefóne sama zníži rozlíšenie. Predlohu splní podobnosť od 68 %, tri hviezdy od 86 %. Najviac dvanásť nádob ostáva na polici v zariadení. Tkáč (`tkanie.ts`): väzba 8 × 8 a farby osnovy a útoku; `drzi` nepustí väzbu, v ktorej by niť nebola previazaná. Kováč (`kovanie.ts`): železo sa dá tvarovať od 850 do 1250 °C, tyč sa ohýba po úsekoch. Mená nádob, látok a výrobkov (`h-`, `t-`, `k-`) sú uložené v zariadení a po vydaní sa nemenia.
## Rastliny a huby

`rastliny` (želanie vlastníka z 1. 1. 2027: „rastliny, huby“): prechádzka piatimi krajinami v štyroch ročných obdobiach, herbár (12 bylín a 8 stromov), atlas 10 húb, priraďovanie listu, plodu a kôry k stromom, život slnečnice a kvíz.

- **Bezpečnosť je v kóde, nie v nálade.** `PozorHuby.svelte` je na každej obrazovke, kde je huba (prechádzka, atlas, lístok, časti, dvojice, kvíz), a neposúva sa preč. Pri muchotrávke zelenej je navyše veta o smrteľnom jede a oneskorených príznakoch, číslo pomoci a cesta do Prvej pomoci. Slová „jedlé“ a dávky stráži skúška v piatich jazykoch; preto je kuriatko bez druhového mena. Dvojice učia rozdiel a končia vetou, že jeden znak nestačí; nie sú návodom na zber. Huby, ktoré sa pletú s jedovatými (kuriatko, bedľa, pečiarka, plávka), a podhríb to hovoria priamo v karte a stráži to skúška. Značku „jedovatý“ má aj mak vlčí, lebo jeho šťava je jedovatá. Veta o pomoci hovorí volať hneď, aj keď je človeku ešte dobre.
- **Kresba učí tvar.** `byliny.ts`, `stromy.ts` a `huby.ts` kreslia podľa skutočných znakov (štyri lupienky maku, ihlice borovice po dvoch, oblé laloky duba, rúrky a lupene, prsteň, pošva). Čo ktorá huba má, je v `ZNAKY`. Kto kresbu mení, nech porovná znaky, nie dojem.
- **Jedna kresba na všetko:** text SVG sa raz zmení na obrázok v pamäti (`obrazy.ts`) a použije sa v herbári, v lupe aj v krajine na plátne.
- **Krajina** (`krajina.ts`) sa maľuje raz do vrstiev, `scena.ts` ich len posúva, hýbe rastlinami vo vetre a lístím. Kreslí najviac 30-krát za sekundu a po minúte bez dotyku zaspí. Lístie a sneh sa dajú odhrnúť prstom; kto neťahá, ťukne dvakrát na obrys pod krajinou.
- **Kde čo rastie** je v `data.ts` (`RASTIE`); skúška stráži, že každý druh sa dá nájsť a nič nerastie vo vode. Po prvom náleze sa otvára ročné obdobie podľa dátumu.
- **Slnečnica** (`zivot.ts`): výrobu cukru určuje najslabšia z troch podmienok (svetlo, voda cez prieduchy, oxid uhličitý), dýcha stále, semienko klíči po tme. Čísla sú zjednodušené a návod to hovorí.
- Id druhov, `<miesto>-<obdobie>-<druh>`, `hotovo-…`, `strom-…`, `dvojica-…`, `casti-…` a `zivot` sú v zbierke objavov a po vydaní sa nemenia.
- **Obrázky:** spodná lišta má maľované obrázky z hárkov 63 až 65 a 86. Rastliny, stromy a huby kreslí kód, lebo pri jedovatých druhoch rozhodujú presné znaky.

## Ornitológ

`ornitolog` (želanie vlastníka z 1. 1. 2027: „mladý genetik, prírodovedec, ornitológ“, „pôžitok z farby a diania“): päť krajín, 24 našich druhov, pozorovanie ďalekohľadom, denník, hlasy, vták na mieru, kvíz a rady.

- **Vták je stavebnica** (`stetec.ts`): telo je rad gúľ na krivke, naň idú farebné polia, tieň násobením a stovky pierok, ktoré preberú farbu miesta, kde rastú. Krídlo, chvost, zobák, oko a nohy sú spoločné diely, `druhy.ts` je nákres druhu v číslach. Hlava je zvláštny list, preto sa vie otočiť, zobnúť aj bubnovať. Kto mení kresbu, porovná znaky s atlasom; nesmie učiť nesprávny znak.
- **Krajina** (`krajina.ts`) sa maľuje raz, rovno pre zväčšený pohľad, a do voľného oka sa len zmenší; na každom displeji má rovnakú plochu, preto sú vtáky všade rovnako veľké. Bidlá vracia tá istá funkcia, z ktorej sú nakreslené konáre, a skúška stráži, že má kde sadnúť každý druh.
- **Kto je kde a kedy** je vo `vtaky.ts` (po celých ročných obdobiach). Kŕmidlo so semienkami je len v zime, inak je tam napájadlo, lebo aj rada znie kŕmiť len v zime. Sovy cez deň sedia na svojom mieste.
- **Pozorovaný vták neodletí** a výhľad ho sám sleduje; tlačidlo Poraď mi nájde ďalšieho a po krajine sa dá chodiť aj šípkami. Zaostruje sa rozmazaním prvku, nie plátna, lebo filter plátna Safari nemá.
- **Hlasy** (`hlasy.ts`) sú zoznamy tónov a z toho istého zoznamu je zvuk aj obrázok, preto hru zvládne aj ten, kto nepočuje. Aplikácia všade hovorí, že sú to napodobeniny.
- **Obrázky:** maľovaných je všetkých 24 druhov (`hra-vtak-<id>.webp`, hárky 91, 102 a 103), preto ich ukazuje denník, hlasy aj vták na mieru; keby čo i len jeden chýbal, prepne sa všetko späť na kresbu. Karta ukáže aj vtáka v letku, na hladine, samičku alebo pierko (`INOKEDY` v `Dennik.svelte`). V krajine ostáva kresba z kódu, lebo len tá sa hýbe. Myšiarka ušatá je len v kvíze.
- Id druhov a `mieru-<id>` sú v zbierke objavov a po vydaní sa nemenia.
