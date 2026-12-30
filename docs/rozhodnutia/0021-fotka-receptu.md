# 0021 – Vlastná fotka pri recepte

- Stav: návrh z 30. 12. 2026, čaká na súhlas koordinátora. Kde zadanie nechalo voľnosť, rozhodol pomocník; také miesta sú v časti „Rozhodnuté bez vlastníka“.
- Nahrádza bod 1 v „Rozhodnuté bez vlastníka“ v 0012 („Fotka jedla nie je“). Stavia na 0017: fotka receptu je tá istá vec ako fotka v poznámke, len jej vlastníkom je recept.
- **Server ani protokol sa nemenia.**

## Čo človek dostane

- V otvorenom vlastnom recepte je na obrázku tlačidlo s fotoaparátom: **odfotiť** (na telefóne) alebo **vybrať fotku**, neskôr vymeniť, otočiť a odstrániť. Ťuknutie na fotku ju otvorí na celú obrazovku ako v poznámke, s priblížením a uložením.
- Fotka je namiesto maľovaného obrázka v recepte, v zozname receptov a v „Dnes varíme“ na Prehľade. **Kým nepríde alebo keď chýba, ostáva maľovaný obrázok.**
- Kto vidí recept, vidí aj fotku. Miesto, čas a model telefónu z nej zmiznú skôr, než sa uloží.
- Recepty zo zbierky sa meniť nedajú; vlastná kópia fotku mať môže a po jej odstránení má zase svoj maľovaný obrázok.
- Netlačí sa, rovnako ako maľovaný obrázok.

## Čo sa ukladá a kam

| Čo | Kde |
| --- | --- |
| záznam o fotke (typ, rozmer, otočenie, poradie, kľúč k väčšej verzii) | mapa `prilohy_info` v dokumente receptu, s tými istými poľami ako v poznámke |
| zmenšená fotka (do 1 600 bodov a 80 kB) | vlastný dokument druhu `fotka` v tom istom priestore; v poli `poznamka` má Id receptu |
| väčšia fotka (do 2 048 bodov a 1 MB) | len v zariadení, kde vznikla, zašifrovaná |

- Mapa `prilohy_info` je v dokumente receptu pripravená od verzie 0.2.0, aj s kopírovaním pri presune. Nové pole ani nový druh dokumentu nepribudol. Pole `priloha` v hlavičke receptu (0001 §5) ostáva vyhradené a prázdne.
- **Ktorá fotka platí:** posledná pridaná (najväčšie `pridane`) z tých, ktoré nikto neodstránil. Samostatný odkaz na hlavnú fotku nie je: pri súbehu by mohol ukazovať na odstránenú.

## Jedna fotka, dve len po súbehu

Aplikácia ponúka jednu. Jadro ich však dovolí viac a nezjednocuje ich: keď dvaja bez internetu vymenia fotku naraz, ostanú obe nové, všade je hlavná tá istá a na celej obrazovke sa dá prejsť na druhú a odstrániť ju. Vynútiť jedinú by znamenalo druhú zmazať bez toho, aby ju jej autor videl zmiznúť.

Výmena najprv uloží novú a až potom odstráni doterajšiu. Keď sa nová neotvorí alebo neuloží, doterajšia ostane.

## Rovnako ako v poznámkach

Platí všetko z 0017 a robí to ten istý kód (`packages/jadro/src/moduly/prilohy.ts`):

- **Presun** medzi „Len ja“ a rodinou a odchod z rodiny s kópiou: fotka ide s receptom. Kto ju z kópie odstráni, nezoberie ju ostatným.
- **Kôš:** recept sa vráti aj s fotkou. Po trvalom zmazaní receptu zmizne aj ona a miesto sa uvoľní, najneskôr do 60 dní.
- **Miesto:** spoločné s fotkami v poznámkach, polovica kvóty. Keď je plné, fotka ostane v zariadení, človek sa to dozvie a odíde sama, keď sa miesto uvoľní. Recepty a nákup idú vždy.
- **Záloha** má fotky receptov aj s otočením. Pri dovoze ide ostatným fotka vždy prekreslená.

## Čo sa kto dozvie

| Kto | Čo |
| --- | --- |
| kto vidí recept | zmenšenú fotku |
| server | veľkosť zašifrovanej fotky, čas a podľa neho asi aj to, ku ktorému dokumentu patrí (ako v 0017); čo na nej je ani že ide o recept, nevidí |
| tí, čo recept nevidia | nič; pri súkromnom recepte v spoločnom jedálničku vidia ako doteraz len jeho názov |

## Staršia verzia v tej istej rodine

| Verzia | Čo urobí s receptom, ktorý má fotku |
| --- | --- |
| 0.1.x | recepty ani fotky nepozná, len ich prenesie |
| 0.2.0 až 0.3.0 | ukáže maľovaný obrázok; pri úprave, koši aj presune fotku zachová, lebo fotky prenáša podľa záznamu a nie podľa toho, či patria poznámke |

- Skúšané so skutočným jadrom vydanej 0.3.0 v rodine s novou verziou: úprava, kôš a vrátenie, presun, 40 dní, reštart, dovoz zálohy oboma smermi a prechod toho istého zariadenia na novú verziu. Trvalú skúšku správania staršej verzie má R114.
- Po aktualizácii má človek fotky hneď, aj bez internetu; do zariadenia prišli už predtým.
- **Záloha, ktorú urobí staršia verzia, fotky receptov nemá.** Recepty v nej sú celé.

## Rozhodnuté bez vlastníka

1. Výmena sa pýta, lebo doterajšia fotka zmizne všetkým a nedá sa vrátiť. Pýta sa až po výbere novej, takže kto výber zruší, neodpovedá na nič.
2. Fotku smie pridať, vymeniť aj odstrániť každý, kto smie recept upraviť, teda aj dieťa. V poznámkach je to rovnako.
3. Fotka sa pridáva v otvorenom recepte, nie pri jeho písaní: nový recept ešte nemá kam fotku uložiť. Okno „Recept z fotky“ na to upozorní.
4. Schránka, pretiahnutie súboru a zdieľanie z inej aplikácie fungujú ďalej len v poznámkach.

## Známe medze

- Keď jeden recept presunie a druhý mu v tej chvíli bez internetu vymení fotku, presunutý recept ostane bez fotky a nová je pri pôvodnom v koši. V poznámkach to platí rovnako.
- Pri plnom mieste uvidia ostatní po výmene maľovaný obrázok, kým sa miesto neuvoľní. Doterajšia fotka sa neponecháva: jej odstránenie je to, čo miesto uvoľní.

## Neoverené

- Skutočný iPhone a telefón s Androidom (fotoaparát, HEIC); to isté pridávanie sa používa v poznámkach.
- Texty v angličtine, nemčine a ruštine neprečítal rodený hovoriaci.

## Kde je to v kóde

| Časť | Súbor |
| --- | --- |
| komu fotka patrí, doplnenie chýbajúcej | `packages/jadro/src/moduly/prilohy.ts` |
| zoznam fotiek receptu | `packages/jadro/src/moduly/recepty.ts` |
| záloha | `packages/jadro/src/moduly/zaloha.ts` |
| fotka v otvorenom recepte a jej ponuka | `app/src/moduly/recepty/FotkaReceptu.svelte`, `fotka.ts` |
| fotka v zozname a na Prehľade | `app/src/moduly/recepty/ObrazokJedla.svelte` |

Strážia to R110 až R116 (`packages/jadro/test/fotka-receptu.test.ts`, séria `SERIA=fotky-receptov` v `zbiehanie.test.ts`), `app/test/fotka-receptu.test.ts` a `fotka_receptu` v časti `v4` v `skusky/skusky.py`.
