# 0025 – Nástenka: spoločné miesto pre rodinu a pre triedu

- Stav: nápad vlastníka z 31. 12. 2026, hotová vo vetve verzie 0.5.0. Vlastník videl kresbu a 31. 12. schválil dokončenie.
- **Povedal vlastník:** Nástenka je samostatná časť aplikácie. Lístky na ploche Windows ostávajú, ako sú ([0023](0023-listok-na-ploche.md), [0024](0024-dlazdice-na-listku.md)).
- **Povedal vlastník:** má byť aj súhrnom toho, čo si rodina zdieľa. Nákupný zoznam sa zdieľa samostatne ako doteraz, ale dá sa pridať aj na Nástenku. Má slúžiť aj žiakom na projektore alebo interaktívnej tabuli cez notebook.

## Čo na nej je

1. **Odkaz** na stránku. Ťuknutím sa otvorí v prehliadači, na tabuli sa ukáže ako veľký QR kód. Pravidlá pre adresy sú z 0024.
2. **Kód:** QR (Wi-Fi, vstupenka) alebo čiarový (karta do obchodu; EAN-13, EAN-8, Code 128). Uložený je text kódu, nie obrázok; kód sa z neho nakreslí znova. Text QR kódu sa na obrazovke nevypisuje, lebo v kóde Wi-Fi je aj heslo.
3. **Oznam:** krátky text, prvý riadok je veľký.
4. **Pripnutá vec z aplikácie:** nákupný zoznam, poznámka, pripomienka alebo recept. Kartička je **odkaz na tú istú vec, nie kópia**: zmena na jednom mieste je hneď aj na druhom a odškrtnúť sa dá priamo na nej. Odobratie kartičky vec nezmaže.

Každá má symbol a farbu ako na lístku a môže mať posledný deň, po ktorom sa presunie medzi skončené. Čo z textu bude, rozozná aplikácia sama a dá sa to jedným ťuknutím zmeniť.

## Moja a Spoločná

- Prepínač **Moja – Spoločná**. Každá je v dokumente svojho priestoru (0001 §5, M16), takže o tom, kto ju prečíta, rozhoduje šifrovanie, nie obrazovka.
- Na Spoločnú sa z aplikácie pripne len to, čo vidí celá rodina. Pripnutie nikdy nič neodomkne: kartička nesie len druh a Id. Čo vidia iba dospelí, sa ponukou pri veci pripne na moju nástenku.
- Na mojej môžu byť aj rodinné veci (`vec_kde`).
- Rozdiel oproti Prehľadu: Prehľad skladá aplikácia sama a každý má svoj. Na Nástenke je len to, čo tam niekto dal, a vidia to všetci rovnako.
- Učiteľ si spraví viac násteniek, napríklad jednu na každú triedu.

## Ukázať na tabuli

- Celá nástenka: veľké kartičky na celú obrazovku; čím ich je menej, tým sú väčšie. Alebo jedna kartička s veľkým QR kódom. Žiak nepotrebuje účet ani aplikáciu.
- **Premieta sa len vybraná nástenka.** Ponuka, oznámenia, hlásenia a ostatné časti sú pri premietaní skryté. Pri Spoločnej sa aplikácia najprv opýta.
- Neskryjú sa oznámenia systému ani iných programov; to vie len samotný počítač.
- Obrazovka pri premietaní nezhasne, ak to prehliadač dovolí. Šípky prepínajú kartičky, Esc sa vracia.

## Zdieľanie z iných aplikácií

| Kde | Ako |
| --- | --- |
| aplikácia pre Android | „Zdieľať → Poznámkovník“ ako doteraz; pri odkaze je navrhnutá Nástenka |
| web pridaný na plochu v Androide | `share_target` v manifeste, `POST /zdielat` |
| iPhone | iOS to webovým aplikáciám nedovoľuje, ostáva Kopírovať a Prilepiť |

- `POST /zdielat` prevezme pomocný skript v zariadení (`app/zostavenie/sw.js`), text si odloží, otvorí aplikáciu a tá si ho raz vyzdvihne. Na server nejde. Preto `POST` a nie `GET`: pri `GET` by bol text v adrese, a keby skript ešte nebežal, videl by ho server.
- Rovnakú požiadavku môže poslať aj cudzia stránka. Výsledkom je len predvyplnený rýchly zápis, uložiť ho musí človek sám. Dĺžka je obmedzená.

## Lístok na ploche

Nástenka sa dá prilepiť na plochu Windows ako lístok (druh `nastenka`). Čo niekto pošle z telefónu, je na ňom o chvíľu. Lístok s poznámkou a jej odkazmi a súbormi sa tým nemení.

## Súkromie

- Server vidí ďalšiu obálku, nič viac: ani adresu, ani text kódu, ani názov.
- Aplikácia stránky z odkazov nikdy sama neotvára, nesťahuje ich názvy ani logá.

## Neskôr alebo vôbec

- Skupiny mimo rodiny (kamaráti, kolegovia): účet je dnes najviac v jednej rodine (0001), je to zásah do šifrovania.
- Samostatná aplikácia pre Android TV; dovtedy obraz z počítača.
- Odpočet na tabuli, fotka ako kartička, pripnutý dôležitý deň a jedálniček (údaje na to miesto majú).
- Prenos dokumentov PDF, Word a Excel: vlastník ho zatiaľ nechce.

## Overené

- Verzia 0.4.0 v rodine nový dokument nečíta, ale nezmaže ho; po jej aktualizácii sú kartičky na mieste (`skusky/prechod.py`, j13).
- Všetky tri druhy čiarových kódov prečítala nezávislá čítačka (512 náhodných a vybraných kódov, 31. 12.).
- Celá cesta medzi dvoma telefónmi vrátane skenovania z tabule: `skusky/skusky.py`, časť b5.
