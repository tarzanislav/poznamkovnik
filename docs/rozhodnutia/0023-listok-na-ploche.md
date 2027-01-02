# 0023 – Lístky na ploche Windows

- Stav: schválené 31. 12. 2026. Želanie vlastníka: „lístok s poznámkou na ploche Windows, to chcem“.
- Odpovedá na otázky z 0015 („Lístky na ploche: čo overiť prototypom“). Drží sa 0002 §4.4 (jadro beží raz) a 0003 §8 (úschova).
- **Len Windows.** Na webe ani v Androide z toho nie je ani kód, ani text.

## Čo človek dostane

| Lístok vie | Lístok nevie |
| --- | --- |
| ukázať jednu poznámku, jeden nákupný zoznam, pripomienky alebo dôležité dni | dve veci naraz, zošit; recept, jedálniček a časti aplikácie pribudli v 0.7.1 ([0033](0033-cokolvek-na-nastenku-a-plochu.md)) |
| písať do poznámky v tom istom editore ako v aplikácii, odškrtávať úlohy, krok späť | zmeniť názov, zošit a štítky, ukázať fotky; lístok povie, že fotky sú v aplikácii, a otvorí ju |
| na nákupe odškrtnúť vec a pridať ďalšiu; čo pridal niekto z rodiny, má štítok s menom, kým sa človek lístka nedotkne | meniť množstvo, mazať, vyprázdniť kúpené |
| pri pripomienkach a termínoch ukázať zmeškané a najbližších sedem dní, vybaviť ich (šesť sekúnd sa to dá vrátiť) a jedným riadkom pridať novú; bez dňa je na dnes | odložiť, zmeniť čas, prideliť; vec pridelená niekomu inému tu nie je |
| pri dôležitých dňoch ukázať najbližších 60 dní, najviac dvanásť | zapísať nový deň, darčeky |
| posunúť sa myšou za hlavičku alebo šípkami, zmeniť veľkosť, jednu z ôsmich pastelových farieb, vo všetkých vzhľadoch rovnakých; vo voľnom mieste pod textom kresba, ktorú si človek zmení alebo vypne; poznámka dostane náhodnú z tých, ktoré na ploche ešte nie sú | priehľadnosť a obrázok pod textom: text je vždy na nepriehľadnom papieri s kontrastom ako inde, kresba sa mu uhne a napokon zmizne |
| ostať na ploche so zavretým hlavným oknom aj po Windows + D | ostať, keď človek Poznámkovník ukončí; vtedy zmiznú aj lístky |

Prilepí sa cez tri bodky pri poznámke, zozname, v Pripomienkach a v Dôležitých dňoch: „Prilepiť na plochu“, najviac osem. Od 0.7.1 je všetko aj na jednom mieste: Nastavenia → Pridať na plochu, a v ponuke každého lístka (0033). Nový lístok dostane náhodnú farbu, ktorá na ploche ešte nie je. Krížik, Alt + F4 a „Odlepiť z plochy“ ho odlepia, poznámka ostane. „Odlepiť všetky lístky“ je v ponuke každého lístka. Dole má každý pole „Pridať“: na nákupe pridá vec, v poznámke ďalší riadok (po položke zoznamu ďalšiu položku). Kto prilepí prvý a nemá zapnuté „Spúšťať s Windows“, dostane ponuku zapnúť to; bez toho by lístky po zapnutí počítača neboli.

## Ako to funguje

1. **Lístok je samostatné okno s vlastnou malou stránkou** (`app/listok.html`, `app/src/listok`). Jadro, úložisko, kľúče ani internet nemá.
2. **Obsah mu posiela hlavné okno a ono aj ukladá.** Správy idú cez Rust (`listky.rs`), ktorý ich len podáva a nečíta. Tvar správ je v `app/src/listok/spravy.ts`.
3. **Poznámka:** lístok má vlastnú kópiu dokumentu, do nej píše obyčajný editor a zmeny posiela hlavnému oknu. To ich dá uložiť jadru (`OtvorenaPoznamka.prijmi`) a až potom ich potvrdí. Kým potvrdenie nepríde, lístok posiela znova všetko, čo potvrdené nie je, a po štyroch sekundách to povie.
4. **Ten istý riadok na dvoch miestach naraz:** zlúči sa ako z dvoch zariadení, oba texty ostanú. Krok späť na lístku berie späť len to, čo sa napísalo na lístku.
5. **Nákup, pripomienky a dni:** lístok dostane hotové riadky aj so slovami v jazyku aplikácie a pýta sa len „odškrtni“ a „pridaj“.
6. **Spojenie.** Na lístok na ploche sa niekto pozerá, aj keď je hlavné okno zavreté. Kým je tam aspoň jeden, skryté okno preto spojenie so serverom nezatvára a zmena z telefónu je na lístku do pár sekúnd. Nečinné spojenie `ping` servera nebudí (0002) a raz za štvrť hodiny sa opýta, či mu nič neušlo, teda asi stokrát za deň; ostatné zariadenia rodiny však vedia, že niekto je pripojený, a posielajú zmeny skôr (0006). Bez lístkov ostáva návšteva raz za štvrť hodiny.
7. **Upozornenie.** Kým hlavné okno nevidno, o novej veci v nákupe a o pridelenej pripomienke povie oznámenie Windows, raz (`ohlas-na-pozadi.ts`, to isté ako v Androide); kto si zapol opakovanie, dostane ho raz za pol hodiny. Platia preň tiché hodiny aj voľby z Pripomienok. Na lístku má nové štítok s menom a papier každých sedem sekúnd jemne blikne, kým sa ho človek nedotkne.
8. **Bez zvuku.** Oznámenia na počítači sa predvolene len ukážu, aj pripomienky; zvuk si človek zapne v Nastaveniach alebo v ponuke lístka. Želanie vlastníka: „učiteľka má hodiny a nebolo by vhodné, aby sa to dialo“. Nové na lístku bliká vždy, bliká aj pripomienka, na ktorú práve prišiel čas. Časovač v recepte, ktorý si človek sám pustil, zaznie. Čo sa na hodine nemá ani ukázať, na to sú tiché hodiny a ich dni.

## Práva okna

| Vec | Rozhodnutie |
| --- | --- |
| príkazy | štyri vlastného doplnku `listok`: pripojiť sa, povedať správu hlavnému oknu, ťahať a posunúť **seba**. Z hlavného okna nič, ani úschovu; overuje to test na skutočnom Windows. |
| adresa | vlastná, `https://listok.localhost`. Preto nevidí databázu, `localStorage` ani stránku hlavného okna. |
| pravidlá stránky | žiadny internet, žiadne cudzie súbory; Rust mu vydá len `listok.html` a `/assets` |
| čo smie žiadať | hlavné okno mu neverí: správu overí a urobí ju len s vecou, ktorá je na tom lístku. Lístok nemôže povedať, ktorej poznámky sa zmena týka. |
| názov okna | „Lístok na ploche“; vidia ho aj iné programy, preto v ňom názov poznámky nie je |

**Prečo nie jednoduchšie okno, do ktorého kreslí priamo hlavná stránka.** Bolo postavené a zmerané prvé: desať lístkov malo navyše len 82 MB a nebolo treba posielať nič. Windows však jeho volania nevie odlíšiť od hlavného okna: **príkaz na čítanie úschovy z lístka prešiel.** To je proti 0015 bod 6, preto sa nepoužilo.

## Čo sa stane, keď…

Kde lístok leží, si pamätá len toto zariadenie (`m12.listky` medzi nastaveniami zariadenia, [nemenné hodnoty](../nemenne-hodnoty.md)). Nejde na server ani do iných zariadení. Miesto sa ukladá v bodoch bez mierky od rohu monitora spolu s jeho názvom od Windows, a to len vtedy, keď lístok posunie človek.

| Situácia | Čo sa stane |
| --- | --- |
| odpojený monitor, menšie rozlíšenie, iná mierka | lístok prejde na hlavný monitor alebo sa posunie tak, aby ho bolo vidno celý. Uložené miesto sa nemení, preto sa po návrate monitora vráti. |
| zavreté hlavné okno | lístky ostanú a dá sa v nich pracovať. Hlavné okno beží skryté pri hodinách a ostáva pripojené k serveru. |
| „Ukončiť“ | lístok najprv odovzdá posledné písmená (najviac 1,5 s), potom zmizne. Po ďalšom spustení je späť. |
| nová verzia programu | to isté ako pri ukončení; po výmene sa lístky otvoria znova |
| pád alebo násilné ukončenie | ostane všetko, čo bolo uložené, teda text do zlomku sekundy po napísaní |
| hlavná stránka sa načíta znova | lístky sa zavrú a otvoria raz, na tom istom mieste |
| odhlásenie účtu, zablokované zariadenie | lístky sa zavrú hneď. Zoznam lístkov sa zmaže spolu s ostatnými údajmi zariadenia. |
| poznámka v koši | lístok zmizne, po „Vrátiť“ je späť na mieste |
| poznámka presunutá do iného priestoru | lístok ide s ňou |
| ten istý riadok v poznámke aj na lístku | zlúči sa, oba texty ostanú |
| uloženie zlyhá | lístok to po štyroch sekundách povie, text drží a skúša znova |

## Ako ostane na zobrazenej ploche

Lístok nie je prilepený k ploche spôsobom, ktorý Microsoft nesľubuje. Je to obyčajné okno bez miesta na paneli úloh: iné okná ho prekryjú. Keď človek stlačí Windows + D, aplikácia zbadá, že je vpredu plocha, a lístky dá navrch; keď prejde do iného okna, vráti ich pod neho. Kto ich chce vidieť bez toho, má pri hodinách „Ukázať lístky“.

## Namerané

Skutočný Windows na GitHube (Windows Server 2025, WebView2 158, jeden monitor 1024 × 768, mierka 100 %), 30. a 31. 12. 2026. Otázky sú z 0015.

| Otázka | Výsledok |
| --- | --- |
| pamäť, päť lístkov najviac o 400 MB viac | 232 až 270 MB viac v štyroch behoch, desať bez kresieb o 457 MB, teda asi 50 MB na lístok. Pôvodný strop 250 MB a päť lístkov vlastník 31. 12. zdvihol: „treba mať stropy, ale nie také, že sú neprekročiteľné“. So zavretým hlavným oknom a dvomi lístkami má aplikácia spolu 215 až 233 MB, bez lístkov okolo 150 MB. |
| cesta z lístka do skrytého hlavného okna, do 100 ms | 29, 38 a 42 ms v troch behoch |
| ten istý riadok naraz | zlúči sa, kurzor ostane na mieste (test vo vitest a miestne v Chrome) |
| Windows + D | lístky na ploche ostanú; po návrate okien nezavadzajú |
| menšie rozlíšenie a návrat | lístok vidno celý, potom je presne na svojom mieste |
| práva | úschova, príkazy hlavného okna, databáza aj internet sú z lístka odmietnuté |
| po prihlásení, do 5 s | dva lístky aj s textom za 0,8 až 1,6 s od spustenia programu; klávesnicu nikomu nevezmú |

**Čo sa tu zmerať nedalo** a čaká na skutočný počítač: Windows 10 a bežný Windows 11, dva monitory a presun medzi nimi, lístok pri mierke 150 a 200 % (počíta ju test v Ruste, na obrazovke ho nikto nevidel), spánok počítača, čítačka obrazovky a čas po naozajstnom zapnutí, keď sa naraz spúšťa všetko. Skúška program po „prihlásení“ len spustí s tým istým prepínačom, aký používa Windows.

## Rozhodnuté bez vlastníka

- Najviac päť lístkov, kvôli pamäti. Zdvihnúť strop sa dá jedným číslom na dvoch miestach; skôr než sa to urobí, treba ušetriť pamäť. Neoverený nápad je spoločný proces na kreslenie pre všetky lístky.
- Lístok nie je stále navrchu, správa sa ako obyčajné okno.
- V poznámke je ten istý editor ako v aplikácii, len bez lišty; kód editora sa nezdvojil.
- Na lístku je názov poznámky len na čítanie. Mení sa v aplikácii.
- Pri prvom lístku sa aplikácia raz opýta, či ju má Windows spúšťať po prihlásení.
