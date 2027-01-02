# Odkazy od ľudí: ako ich zapnúť a čítať

Pre vlastníka. Zapnutie trvá asi päť minút a robí sa raz. Ako to funguje vnútri, je v rozhodnutí 0005.

Kým to nezapnete, časť „Napíš nám“ sa nikomu neukáže a server žiadne odkazy neprijme.

## Zapnutie

Potrebujete aplikáciu **aspoň vo verzii 0.7.1** a v nej účet, ktorý budete naozaj používať. **Najprv si odložte jeho záchranný kód.** Bez neho a bez zariadení by odkazy už nikto neprečítal.

1. V aplikácii otvorte **Nastavenia** a zíďte celkom dole, na riadok **Verzia**.
2. Ťuknite na číslo verzie sedemkrát za sebou.
3. Otvorí sa okno **Som autor aplikácie** s veľmi dlhým textom (vyše 4 000 znakov). Ťuknite na **Skopírovať**, celý ho vidieť netreba.
4. Text pošlite pomocníkovi do rozhovoru.

**Tento text tajný nie je.** Je to verejný kľúč: dá sa ním odkaz len zamknúť, nie otvoriť. Bude aj vo verejnom repozitári. Pravidlo z návodu na Cloudflare platí ďalej pre všetko ostatné: heslo, kľúč Cloudflare ani záchranný kód nikomu neposielajte.

Pomocník ho vloží do súboru `odkazy.json` (pole `kluc`) a pripraví žiadosť. Začne platiť po najbližšom vydaní, keď ho dostane server aj aplikácia. Potom v Nastaveniach uvidíte **Odkazy od ľudí** a všetci ostatní **Napíš nám**.

Skúška: pošlite si odkaz z iného telefónu. V Nastaveniach sa ukáže do hodiny, alebo hneď po otvorení **Odkazy od ľudí**.

## Čítanie a odpovede

- Odkazy sú rozdelené na nápady, chyby, čo doplniť a pochvaly. Nové sú hore a pri Nastaveniach svieti bodka.
- **Odpovedať** sa dá na každý odkaz raz. Človek odpoveď uvidí pri najbližšom otvorení aplikácie, najviac o deň neskôr. Kým si ju jeho aplikácia neprevzala, môžete ju opraviť.
- **Označiť ako vybavené** odkaz zmaže zo servera a nechá vám ho v zariadení. **Zmazať** ho zmaže všade.
- Čo nevybavíte, zmizne zo servera samo po 90 dňoch.
- Kto odkaz poslal, neviete, ak sa sám nepodpísal. V odkaze je len to, čo napísal, a pri chybe údaje o zariadení.
- Nikdy sa nepýtajte na záchranný kód a nikomu neposielajte odkazy na prihlásenie. Kto by sa vydával za vás, robil by presne toto.

## Keď niečo nesedí

| Čo sa deje | Prečo | Čo s tým |
| --- | --- | --- |
| „Odkazy od ľudí“ nevidno | Ste v inom účte, než z ktorého je kľúč, alebo ešte nevyšlo vydanie s kľúčom. | V okne **Som autor aplikácie** má byť dole veta „Tento kľúč už v aplikácii je.“ Ak nie je, pošlite pomocníkovi nový text. |
| Nový telefón alebo počítač | Kľúč patrí účtu, nie zariadeniu. | Pripojte ho k účtu ako každé iné zariadenie. |
| Stratený účet | Kľúč vráti záchranný kód. | Bez kódu si založte nový účet a zopakujte zapnutie. Staré neprečítané odkazy sa už otvoriť nedajú. |
| „Nedá sa prečítať“ | Odkaz je poškodený, z novšej verzie, alebo zapečatený starým kľúčom. | Aktualizujte aplikáciu. Ak to nepomôže, zmažte ho. |
| Veľa nezmyselných odkazov | Niekto to skúša zahltiť. Poznámkam a ich odosielaniu to neublíži: odkazy majú vlastný malý strop. | Napíšte pomocníkovi. Prázdny kľúč v `odkazy.json` časť v ďalšom vydaní vypne. |

## Súkromné hlásenie bezpečnostnej chyby

Súbor `SECURITY.md` posiela odborníkov na súkromný formulár GitHubu. Ten treba raz zapnúť: v repozitári **Settings**, v časti „Security and quality“ **Advanced Security**, pri **Private vulnerability reporting** tlačidlo **Enable** ([GitHub, 3. 12. 2026](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository)). Kým to nie je zapnuté, odkaz v `SECURITY.md` nefunguje.
