# Keď je na serveri plno

Krátky postup pre vlastníka. Poznámky v zariadeniach sú vždy v poriadku; plný server znamená len to, že sa niečo zatiaľ neprenáša medzi zariadeniami. **Nikdy kvôli tomu nič nemažte.** Človek, ktorý sa pol roka neozval, sa môže vrátiť so záchranným kódom.

## Čo sa stalo

| Čo hlási aplikácia | Čo to znamená | Čo urobiť |
| --- | --- | --- |
| „Dnes je server plný“ | Minul sa denný rozpočet zápisov alebo čítania, celej služby alebo jedného účtu. | Nič. Zmeny odídu a chýbajúce sa stiahnu samy po polnoci svetového času (u nás v noci). Keď sa to opakuje viac dní, napíšte pomocníkovi. |
| „Miesto na serveri je plné“ u **jedného** človeka alebo rodiny | Minuli svoje miesto. | Napíšte pomocníkovi. |
| „Miesto na serveri je plné“ u **nových** ľudí | Naraz je živých 300 účtov alebo 300 rodín. | Zvýšte strop, postup nižšie. |

Prázdne účty prestanú miesto zaberať samy po dvoch dňoch a opustené po 90 dňoch. Pre jednu domácnosť alebo zvedavca s mnohými účtami teda netreba robiť nič.

## Ako zvýšiť strop účtov (2 minúty)

1. Cloudflare → **Workers & Pages** → `poznamkovnik-sync` → **Settings** → **Variables and Secrets**.
2. Pri `UCTY_MAX` prepíšte `300` na `600` a uložte. Platí to hneď.
3. Napíšte pomocníkovi, aby to isté číslo zapísal aj do repozitára. Inak ho najbližšie vydanie vráti na 300.

Vyššie číslo nič nestojí a nikoho neohrozí: miesto spolu stráži samostatný strop 4,5 GB a denné zápisy ďalší. Keď narazíte aj na tie, riešením je platený plán Cloudflare; o ňom rozhodnete vy.
