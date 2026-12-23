# Podklady pre nezávislú bezpečnostnú kontrolu jadra

Napísal autor jadra (`packages/jadro`), 22. 12. 2026. Je to mapa, nie posudok: čo kde je, čo má platiť, ktorý test to skúša a kde si sám nie som istý. Návrh je v `docs/rozhodnutia/0001` až `0003`, zoznam testov v `docs/testy-jadra.md`.

## Ako to spustiť

| Čo | Príkaz |
| --- | --- |
| typy | `pnpm run typy` |
| všetky testy | `pnpm run test` |
| jeden súbor | `pnpm exec vitest run packages/jadro/test/rodina.test.ts --reporter=verbose` |
| náhodné zbiehanie, 50 semienok | `SEMIENOK=50 pnpm exec vitest run packages/jadro/test/zbiehanie.test.ts` |
| jadro proti skutočnému Workeru | `pnpm exec vitest run packages/jadro/test/skutocny-server.test.ts` |

Útočníka na serveri hrá `test/pomocky/server.ts`: `filter` (zdržať, zahodiť, zdvojiť, zmeniť rámec), `upravSpravu` (zmeniť správu servera), `podvrhni` a `vloz` (obálka bez kontroly). Upraveného člena hrá `podvrhnuta()` v `test/pomocky/scenare.ts`: má platný podpis zariadenia a ľubovoľný obsah.

## Ktorý súbor robí čo

Cesty sú od `packages/jadro/src/`.

| Súbor | Úloha |
| --- | --- |
| `sifrovanie/primitiva.ts` | jediné miesto, ktoré volá `@noble/*`; prísne overenie podpisu |
| `sifrovanie/kluce.ts` | odvodenie kľúčov účtu z `koren`, odvodené Id dokumentov |
| `sifrovanie/obalky.ts` | zabalenie a otvorenie obálky, text náhrobku |
| `sifrovanie/zapecat.ts` | zapečatenie pre jedného príjemcu |
| `sifrovanie/karta.ts`, `vyroky.ts` | karta člena, osvedčenie zariadenia, výroky o zablokovaní a zmazaní |
| `sifrovanie/retaz.ts` | overenie reťaze členstva a práv |
| `sifrovanie/balik.ts` | balík kľúča okruhu; `posudBalik` rozhoduje, či kľúč prijať |
| `sifrovanie/parovanie.ts` | QR kód, záväzok, kontrolné kódy, kanál |
| `sifrovanie/zachrana.ts`, `ucet/zachrana.ts` | záchranný kód a jeho záloha na serveri |
| `ucet/relacia.ts` | poradie správ párovania; kedy smú odísť tajomstvá |
| `ucet/pripojenie.ts` | čo sa odovzdáva a prijíma; prechod na iný účet |
| `ucet/stav-rodiny.ts` | reťaz a kľúče rodiny v zariadení |
| `ucet/klucenka.ts`, `ucet/dokument.ts` | kľúče rodiny a zapečatený záchranný kód v dokumente `ucet` |
| `ucet/zariadenie.ts`, `ulozisko/uschova.ts` | čo je v úschove; zabalenie pre web |
| `siet/spojenie.ts` | jeden WebSocket, ping, čas na odpoveď |
| `siet/priestor.ts` | stavový automat synchronizácie; `#krok()` jediný rozhoduje, čo poslať |
| `siet/prijimac.ts` | overenie prijatých obálok, epochy, odložené obálky, trvalé zmazanie |
| `dokumenty/spravca.ts`, `verzie.ts` | dokumenty Loro, zápis, obnova po chybe, čo ešte treba poslať |
| `ulozisko/databaza.ts` | IndexedDB a transakcie |
| `moduly/*` | poznámky, zoznamy, fotky, hľadanie, export; kontrola práva zapisovať je v `kontext.ts` |
| `jadro.ts`, `otvor.ts` | zloženie, členstvo, zmazanie účtu a zariadenia |

`nahrada.ts` je ukážka v pamäti bez šifrovania; vydaná aplikácia ju nepoužíva.

## Čo má platiť a čo to skúša

| Tvrdenie | Testy | Kde v kóde |
| --- | --- | --- |
| Server nevidí obsah, mená ani názvy | K8 (časť) nad tabuľkami skutočného Workera a všetkými rámcami | `obalky.ts`, `zapecat.ts` |
| Zmenená obálka sa neotvorí a rad nezastaví | K3, S35, V2 | `prijimac.ts` `#prijmi` |
| Podpis na jeden účel neplatí na iný ani v inej rodine | K10 | `packages/protokol`, `primitiva.ts` |
| Kľúč dostane len ten, komu patrí podľa reťaze; tvrdenie servera nestačí | R4, R5, R20 | `stav-rodiny.ts` `prijemcovia`, `balikyPre` |
| Podvrhnutý alebo zastaraný balík kľúča sa neprijme | R9 | `balik.ts` `posudBalik` |
| Po odobratí alebo znížení sa kľúč vymení, aj po páde a pri dvoch hlavných účtoch naraz | R6, R8, R11, R12, R14 | `priestor.ts` `#riadenie` |
| Nikdy sa nešifruje starším kľúčom, než mám overený | S29, R7 | `priestor.ts` `#stavKluca` |
| Stará epocha v rade za novou neprinesie nič nové | S30 | `prijimac.ts` `epochaPred`, `zacniEpochu` |
| Dieťa a spoločné zariadenie nemajú z okruhu dospelých obálky, kľúč ani semienko | R2 (časť), R3, R21, S20 | server; `kontext.ts` |
| Prechod na iný účet nič nestratí ani nezdvojí | P14, P16, test „pád v ľubovoľnom okamihu…“ | `pripojenie.ts` `#zmenUcet` |
| Účet sa neodovzdá bez opísania kódu a súhlasu druhej strany | P2, P4, P5, P6, P15 | `relacia.ts` `potvrd`, `#skusOdovzdat` |
| Kto má QR kód aj celý záznam komunikácie, `koren` neprečíta | P2 | `zapecat.ts`, `parovanie.ts` |
| Bez platného výroku alebo náhrobku sa v zariadení nič nezmaže | P12, P11, S17, R19 | `vyroky.ts`, `prijimac.ts` `#natrvalo` |
| Reťaz sa nedá skrátiť ani nahradiť | R4, R5 | `stav-rodiny.ts` `prijmiZaznamy` |
| Čo je potvrdené ako uložené, prežije pád; po páde sa odošle | U1, U3, S10, S24, S31 (časť) | `spravca.ts`, `databaza.ts` |
| Zariadenia sa zhodnú a nič pridané sa nestratí | S1, S3 až S6, S14, S15, S36, S37, U14 | celé `siet/`, `dokumenty/` |
| Presun do rodiny neprezradí text, ktorý človek predtým zmazal | R17 | `polia.ts` `kopirujMapu` |
| Pokazený dokument od iného člena nezhodí ostatné | `zly-obsah.test.ts` | `polia.ts`, `projekcie.ts`, `telo.ts` |
| Export neobsahuje žiadny kľúč | U6 (časť) | `zaloha.ts` |
| Zrušený záchranný kód už nikdy neplatí | P9, testy „zrušený záchranný kód sa nikdy neoživí…“ a „starý záchranný kód sa zruší, aj keď sieť vypadla…“ | `jadro.ts` `#overZalohu`, `#vymenKod`, `#zrusStareZalohy` |
| Nečitateľná úschova nie je prázdne zariadenie | test „nečitateľná úschova je chyba…“ | `otvor.ts`, `zariadenie.ts` |

## Zlyhania S2: vysvetlené a opravené (23. 12. 2026)

Náhodná skúška S2 občas zlyhala bez známej príčiny. Riadené plánovanie (`test/pomocky/plan.ts`) urobilo priebeh opakovateľným a ukázalo tri skutočné chyby jadra. Žiadna nebola len chybou testu.

1. **Falošné `synchronizovane`** (4 zariadenia, semienka 3, 39 a 1 na GitHube). Spojenie skončilo, kým sa prijatá dávka ešte ukladala. Nové spojenie si stav vynulovalo hneď, stará úloha však dobehla až potom a zapísala doň „rad dočítaný“. Nové spojenie sa preto na zmeny nikdy neopýtalo. V pôvodnom S2 to nastalo 21-krát v 32 semienkach, zvyčajne to zahojila ďalšia správa. Obsah sa nestratil, ale zariadenie o ňom nevedelo a tvrdilo opak. Oprava: stav sa nuluje v rade úloh; rad smie vyhlásiť za dočítaný len odpoveď na najnovšiu otázku; tiché spojenie sa overí po 15 minútach. Testy S36, S37.
2. **Stratený text z editora.** `zatvor()` čakalo na koniec zápisu, nie na jeho úspech. Pri plnom úložisku alebo páde ohlásilo úspech a text po reštarte chýbal. Skoršie overenie autora to neodhalilo, lebo jeho umelé zlyhanie prišlo hneď, nie až pri potvrdení transakcie. Test U12.
3. **Natrvalo rozdielny obsah po zlyhanom zápise** (nová chyba). Zmena odišla z pamäte na server, jej miestny zápis zlyhal, kurzor však obálku preskočil, takže ju zariadenie už nikdy nedostalo. Druhá podoba: dokument sa vydal editoru, kým sa ešte len mal načítať znova. Testy U13, U14 a režim S2 „zlyhávajúce úložisko“.

## Kde som si najmenej istý

1. **`siet/priestor.ts`: súbeh správ.** Je to najzložitejší súbor. Skúšky v ňom našli päť chýb, ktoré som pri čítaní nevidel: dva hlavné účty s rôznym kľúčom tej istej epochy; zatvorenie spojenia predbehlo spracovanie správ; prázdny zberný čas roztočil odosielanie dookola; trvalá chyba pripájala zariadenie každú sekundu; stratené oznámenie na otvorenom spojení si zariadenie nevšimlo. Šiestu (stav starého spojenia v novom) našlo riadené plánovanie S2. Prosím hľadať ďalšie poradie, v ktorom `#riadenieVLete`, `#trebaOdovzdat` alebo `#vLete` ostanú visieť alebo sa zrušia predčasne.
2. **Hranica epochy (`zacniEpochu`).** Obálku starej epochy za hranicou klient natrvalo odloží ako poškodenú. Hranicu určuje poloha kurzora pri správe `nova_epocha`. Nečestný server vie správy preusporiadať tak, aby klient odmietol aj poctivú staršiu obálku. Beriem to rovnako ako zatajenie obálky, ktoré server vie vždy, ale na rozdiel od zatajenia sa to po návrate k poctivému serveru samo neopraví: obsah príde znova, len ak ho niektoré zariadenie pošle novou epochou.
3. **`posudBalik`: starší kľúč od terajšieho hlavného účtu.** Balík nižšej epochy smie vzniknúť pred posledným odobratím, ak ho podpísal účet, ktorý je hlavný aj teraz. Slúži len na čítanie. Overte, že sa takýto kľúč nikdy nestane najvyšším (`prijmiBaliky` balíky triedi podľa epochy).
4. **Obsah od člena s platným kľúčom.** `zly-obsah.test.ts` skúša dokumenty s náhodne pokazeným tvarom, vnorením 3 000 úrovní a 60 000 položkami: ostatné poznámky, export aj synchronizácia bežia ďalej. Neskúšal som ručne upravený binárny zápis Loro (knižnica je WebAssembly) ani úmyselné vyčerpanie pamäte. Člen rodiny tak možno vie inému členovi aplikáciu spomaliť alebo zhodiť.
5. **Podpis obálky klient neoveruje** (vedomé rozhodnutie N2). Autorstvo zmeny v rámci rodiny preto dokazuje len server. `vytvoril` a `pridal` sú obyčajné polia a upravený klient ich vie napísať na iného.
6. **Webová úschova.** Kľúč AES-GCM sa nedá vyexportovať, ale kód bežiaci v pôvode aplikácie ho vie použiť. Nechráni pred XSS ani pred zmeneným kódom od servera s aplikáciou.
7. **Prechod na iný účet a obnova z kódu.** Prechod na iný účet je skúšaný pádom v 60 rôznych okamihoch (test „pád v ľubovoľnom okamihu prechodu na iný účet“). Vstup do rodiny je skúšaný pádom v 20 okamihoch pre zariadenie s účtom aj bez neho. Známy zvyšok: keď spadne **čisté** zariadenie medzi zápisom člena do reťaze a uložením svojho účtu, jeho identita zanikne a v rodine po ňom ostane člen, ktorého treba odobrať. Obnova záchranným kódom takto skúšaná nie je; do úschovy zapisuje jediným zápisom.
8. **Editor.** Väzba `loro-prosemirror` pri zmene druhu bloku (odsek na nadpis) blok nahradí novým. Text, ktorý doň v tej istej chvíli píše iné zariadenie, sa stratí. Je to vlastnosť knižnice, nie jadra.

## Čo v prvej verzii nie je a testy to nepokrývajú

- Recepty, rozpočet, zdravie, pripomienky a termíny; preto ostávajú `caka` riadky R16, R18, R22, S22, S23, S33, S34 a U10 a časti K8, R2, R15, S21, S31 a U6.
- Prílohy na serveri: S28, S32, V4 a druhá časť V5. Fotka ostáva v zariadení, kde vznikla.
- Okamžité zmazanie (`hned`) v jadre je, ale zapne ho až modul zdravia.
- S7 (dve vydané verzie) nemá predošlé vydanie, s ktorým by sa porovnávala.
- Jurisdikciu EÚ miestny Worker nepozná; overí ju až skúšobný program v Cloudflare.
