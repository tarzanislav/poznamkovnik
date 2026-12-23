# Keď je na serveri plno

Krátky postup pre vlastníka. Poznámky v zariadeniach sú vždy v poriadku; plný server znamená len to, že sa niečo zatiaľ neprenáša medzi zariadeniami. **Nikdy kvôli tomu nič nemažte.** Človek, ktorý sa pol roka neozval, sa môže vrátiť so záchranným kódom.

## Čo sa stalo

| Čo hlási aplikácia | Čo to znamená | Čo urobiť |
| --- | --- | --- |
| „Server dnes už nič viac neprijme“ | Minul sa denný rozpočet zápisov alebo čítania, celej služby alebo jedného účtu. Nový účet má prvý týždeň menší podiel, takže sa to môže ukázať tomu, kto si naraz prenesie viac než tisíc poznámok. | Nič. Zmeny odídu a chýbajúce sa stiahnu samy po polnoci svetového času (u nás v noci). Keď sa to opakuje viac dní, napíšte pomocníkovi. |
| „Miesto na serveri je plné“ u **jedného** človeka alebo rodiny | Minuli svoje miesto. | Napíšte pomocníkovi. |
| „Miesto na serveri je plné“ u **nových** ľudí | Naraz je živých 300 účtov alebo 300 rodín. | Zvýšte strop, postup nižšie. |

Prázdne účty prestanú miesto zaberať samy po dvoch dňoch a opustené po 90 dňoch. Pre jednu domácnosť alebo zvedavca s mnohými účtami teda netreba robiť nič.

## Ako zvýšiť strop účtov (2 minúty)

1. Cloudflare → **Workers & Pages** → `poznamkovnik-sync` → **Settings** → **Variables and Secrets**.
2. Pri `UCTY_MAX` prepíšte `300` na `600` a uložte. Platí to hneď.
3. Napíšte pomocníkovi, aby to isté číslo zapísal aj do repozitára. Inak ho najbližšie vydanie vráti na 300.

Vyššie číslo nič nestojí a nikoho neohrozí: miesto spolu stráži samostatný strop 4,5 GB a denné zápisy ďalší. Keď narazíte aj na tie, riešením je platený plán Cloudflare; o ňom rozhodnete vy.

## Prechod na platený plán (5 USD mesačne)

Na bezplatnom pláne sa pri prekročení limitu niečo na deň zastaví, ale nikdy sa neplatí. **Na platenom sa nezastaví nič a účtuje sa ďalej.** Preto najprv strop výdavkov, až potom vyššie čísla.

1. **Upozornenie e-mailom.** Cloudflare → **Manage Account** → **Billing** → **Billable Usage** → **Create budget alert**. Suma napríklad 10 USD, doplňte svoj e-mail. Upozornenie nič nezastaví.
2. **Strop výdavkov.** **Billing** → **Spend Management**: pri **Workers** aj pri **Durable Objects** zvlášť zvoľte **Edit the spending limit** a zadajte sumu, ktorú ste ochotní dať najviac. Synchronizácia potrebuje oboje, preto nastavte oba.
   - Po dosiahnutí stropu sa zastavia **všetky Workery účtu, aj iné vaše projekty**, kým strop nezvýšite alebo sa nezačne nové zúčtovacie obdobie. Poznámkovník vtedy beží bez synchronizácie, poznámky v zariadeniach ostanú.
   - Zastavenie mešká a uložené dáta sa účtujú ďalej, takže konečná suma môže byť o niečo vyššia.
3. **Zvýšte čísla** v **Workers & Pages** → `poznamkovnik-sync` → **Settings** → **Variables and Secrets** a napíšte pomocníkovi, aby ich zapísal aj do repozitára:

| Premenná | Bezplatný plán | Platený plán, začiatok | Čo stráži |
| --- | --- | --- | --- |
| `VELKOST_MAX_MB` | `4500` | `20000` | miesto spolu; nad 5 GB sa platí 0,20 USD za GB a mesiac |
| `UCTY_MAX` | `300` | `3000` | počet živých účtov |
| `RIADKY_MAX` | `80000` | `500000` | zápisy za deň; v cene je 50 miliónov mesačne |
| `CITANIE_MAX` | `4000000` | `100000000` | čítania za deň; v cene je 25 miliárd mesačne |

Tieto čísla nikdy nerušte ani nedávajte „pre istotu“ obrovské. Na platenom pláne sú prvou brzdou faktúry, strop výdavkov je až druhá. Ceny a postup sú podľa [cenníka](https://developers.cloudflare.com/workers/platform/pricing/), [upozornení](https://developers.cloudflare.com/billing/manage/budget-alerts/) a [stropu výdavkov](https://developers.cloudflare.com/billing/manage/spend-management/) z decembra 2026; pred prechodom si ich pozrite znova.

## Po strate údajov na serveri

Zariadenia nahrajú všetko znova samy. Server vtedy považuje všetky účty za nové a prvý týždeň by ich brzdil. Premennú `CERSTVE_DNI` preto na ten čas prepíšte zo `7` na `0` a potom vráťte späť.
