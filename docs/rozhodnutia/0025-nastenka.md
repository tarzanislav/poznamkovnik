# 0025 – Nástenka: spoločné miesto pre rodinu

- Stav: nápad vlastníka z 31. 12. 2026, návrh. Poradie verzií ešte nie je potvrdené; pred programovaním treba kresbu a potvrdenie vlastníka.
- **Povedal vlastník:** Nástenka je samostatná časť aplikácie. Lístky na ploche Windows ostávajú, ako sú ([0023](0023-listok-na-ploche.md), [0024](0024-dlazdice-na-listku.md)).
- **Povedal vlastník:** má byť aj súhrnom toho, čo si rodina zdieľa. Nákupný zoznam sa zdieľa samostatne ako doteraz, ale dá sa pridať aj na Nástenku.

## Čo na nej môže byť

1. **Vlastné kartičky:** odkaz, QR alebo iný kód (Wi-Fi, vernostná karta), krátky oznam s dátumom, po ktorom zmizne, fotka. Symbol a farba ako na lístku.
2. **Pripnuté veci z aplikácie:** nákupný zoznam, poznámka, pripomienka, dôležitý deň, recept, jedálniček. Kartička je **odkaz na tú istú vec, nie kópia**: zmena na jednom mieste je hneď aj na druhom a odškrtnúť sa dá priamo na nej. Odopnutie vec nezmaže.

## Čo z toho vyplýva

- Prepínač **Moja – Spoločná**. Na Spoločnú ide len to, čo vidí celá rodina; pri súkromnej veci sa aplikácia opýta, či ju chce človek s rodinou zdieľať.
- Rozdiel oproti Prehľadu: Prehľad skladá aplikácia sama a každý má svoj. Na Nástenke je len to, čo tam niekto dal, a vidia to všetci rovnako.
- **Povedal vlastník:** má slúžiť aj žiakom, na projektore alebo interaktívnej tabuli cez notebook. Preto **Ukázať na tabuli** v dvoch podobách:
  - celá vybraná nástenka: veľké kartičky na celú obrazovku, ťuknutím sa odkaz otvorí,
  - jedna kartička: veľký názov a QR kód, ktorý si žiaci odfotia. Žiak nepotrebuje účet ani aplikáciu.
- **Na premietaní nikdy nie je nič rodinné:** ukazuje sa len vybraná nástenka, bez ponuky, oznámení a ostatných častí. Spoločná rodinná sa premietnuť dá, len keď to človek výslovne vyberie.
- Učiteľ si spraví viac vlastných násteniek, napríklad jednu na každú triedu alebo hodinu.
- Zdieľanie z iných aplikácií: Android a web na Androide áno, iPhone len cez Kopírovať a Prilepiť.
- Adresy odkazov a obsah kódov idú cez server len zašifrované ako všetko ostatné. Pravidlá pre odkazy platia z 0024.

## Neskôr alebo vôbec

- Skupiny mimo rodiny (kamaráti, kolegovia): účet je dnes najviac v jednej rodine (0001), je to zásah do šifrovania.
- Samostatná aplikácia pre Android TV; dovtedy obraz z počítača.
- Prenos dokumentov PDF, Word a Excel: vlastník ho zatiaľ nechce.

## Treba overiť pred programovaním

- Čo spraví verzia 0.4.0 s novým druhom dokumentu, aby sa nič nestratilo ani nezamklo.
