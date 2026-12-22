# Skúšky celku: aplikácia, jadro a server spolu

- Dátum: 22. 12. 2026
- Predmet: webová aplikácia so skutočným jadrom proti skutočnému Workeru v miestnom workerd (Miniflare)
- Spustenie: `python3 skusky/skusky.py`, jedna časť napríklad `python3 skusky/skusky.py h`

## Záver

**Spojený celok funguje.** Posledný celý beh (commit `371d6c6`, 22. 12. o 21:47) prešiel v 18 z 18 častí, 139 overených viet. Časť e2 s tisíc poznámkami bežala zvlášť o hodinu skôr a prešla tiež. Cestou sa našlo 17 chýb a medzier, z toho 5 vážnych; všetky sú opravené a skúška, ktorá ich našla, ostala.

**Doplnenie z 22. 12. večer (commit `7acb6f6`):** prešlo 22 z 22 častí vrátane e2, 174 overených viet. Pribudli časti c3, e3 a g2 (tabuľka nižšie).

Neskúšalo sa nič na skutočnom telefóne ani na skutočnom Cloudflare. Čo z toho vyplýva, je v časti „Čo sa tu skúsiť nedá“.

## Ako sa skúšalo

- Každé zariadenie je samostatný profil prehliadača Chrome 158 s vlastným úložiskom, najviac tri naraz. Ovláda sa len cez obrazovku; do úložiska a databázy sa pozerá iba pri kontrole výsledku.
- Zostava je tá istá ako ostrá (`app/vite.config.ts`), iná je len adresa synchronizácie. Podáva sa s hlavičkami zo súboru `_headers`, teda aj s pravidlami CSP.
- QR kód sa číta z obrazu: odfotí sa obrazovka jedného zariadenia, mierne sa natočí a rozostrí a dostane ho náhradný fotoaparát druhého.
- Medzi zariadením a serverom je prostredník, ktorý vie spojenie odpojiť, ohlušiť alebo pretrhnúť po zadanom počte bajtov.
- Skúšky bežia len ručne a miestne, v CI nie sú.

## Výsledky

| Časť | Čo sa skúšalo | Výsledok |
| --- | --- | --- |
| a | prvé spustenie, zatvorenie, násilné ukončenie, otvorenie bez internetu, druhá karta | prešlo |
| b, b2, b3 | párovanie oboma smermi, zlý kód raz a trikrát, vypršaný kód, kód na iný úkon, dve zariadenia na jeden kód, zariadenie s vlastnými poznámkami | prešlo |
| c, c2 | rodina s dospelým a dieťaťom, spoločná poznámka, poznámka len pre dospelých, vstup s vlastnými poznámkami, odchod s kópiou, zrušenie rodiny | prešlo; dieťa z radu dospelých nedostalo zo siete nič, ani Id |
| c3 | spoločné zariadenie rodiny: pridanie oboma smermi, čo na ňom je, zápis z neho, odobratie, odpojenie a vymazanie | prešlo; z vecí pre dospelých na ňom nie je ani Id a po vymazaní neostane poznámka ani kľúč |
| d | nákup dvoch ľudí naraz a bez internetu, jeden telefón medzitým násilne ukončený | prešlo; nič sa nestratilo ani nezdvojilo |
| e, e2 | písanie do tej istej poznámky aj riadka, názov zmenený naraz, 190 kB poznámka, 1 000 poznámok | prešlo |
| e3 | prvé hľadanie v 1 000 poznámkach hneď po otvorení a po 20 s pokoja | prešlo; názvy sú hneď, priebeh vidno, písmená sa nestrácajú |
| f, f2 | päť pretrhnutí uprostred odosielania, hluché spojenie, šesť zabití počas písania, uspanie, pád a strata servera, denný limit a pokračovanie po polnoci | prešlo; zabitie nestálo ani písmeno |
| g | obnova záchranným kódom, zlý kód, odpojenie strateného zariadenia | prešlo; v odpojenom zariadení neostala poznámka ani kľúč |
| g2 | nový záchranný kód: bez internetu, výmena, starý kód, druhé zariadenie, prerušenie uprostred výmeny | prešlo; starý kód účet neotvorí, nový áno |
| h, h2 | odobratie člena, výmena kľúčov, člen bez internetu počas výmeny | prešlo; odobratý nové veci nedostal |
| i | export, dovoz, druhý dovoz, cudzí súbor, zmazanie účtu tu, na serveri aj na druhom zariadení | prešlo; na serveri ostal len podpísaný dôkaz o zmazaní |
| j | nová verzia pri rozpísanej poznámke, potom otvorenie bez internetu | prešlo |
| k | kanárik: texty, názvy, mená a 22 tajomstiev (kľúče účtu, zariadení aj rodiny, záchranný kód) sa hľadali v 127 rámcoch a požiadavkách, v 58 riadkoch databáz servera, v konzole a v záznamoch | nenašlo sa nič |
| l | každé okno, ktoré niečo mení, vrátane fotky, štítka a koša | prešlo |
| m | prvé otvorenie na pomalej sieti | len meranie |

## Nájdené chyby

| # | Čo sa stalo | Závažnosť | Stav |
| --- | --- | --- | --- |
| 1 | **Odobrať člena z rodiny a Odpojiť zariadenie neurobili nič.** Okno sa zavrelo skôr, než si aplikácia prečítala, koho sa to týka. | vážna | opravené |
| 2 | Z rovnakého dôvodu sa neuložila zmena mena a roly člena, názov zariadenia a zoznamu, neodstránila sa fotka a premenovanie zošita založilo druhý zošit. | vážna | opravené |
| 3 | Zmazanie účtu prebehlo na serveri, ale v zariadení ohlásilo chybu a poznámky v ňom ostali. | vážna | opravené v jadre |
| 4 | Zariadenie, na ktorom človek najprv ťukol na „Začať písať“, sa už nedalo pripojiť k jeho účtu. Jadro to vedelo, obrazovka to neponúkala. | vážna | pridaná voľba v časti Rodina |
| 5 | Poznámku len pre dospelých nebolo ako vytvoriť. | vážna | pridané „Ukázať len dospelým“ |
| 6 | Po pripojení k inému účtu aplikácia tvrdila, že je otvorená v inom okne. | stredná | opravené |
| 7 | Odobratý člen videl rodinu, akoby v nej stále bol, a zmeny končili všeobecnou chybou. | stredná | opravené; vidí vysvetlenie a môže si nechať kópiu |
| 8 | Odobratý člen natrvalo videl „Bez internetu“. | stredná | opravené v jadre |
| 9 | Po zmazaní účtu na inom zariadení sa aplikácia nespýtala, čo s miestnymi poznámkami. | stredná | opravené |
| 10 | Tá istá vec pridaná dvoma ľuďmi bez internetu bola na zozname dvakrát. | stredná | ukáže sa raz, v dátach ostávajú oba záznamy |
| 11 | Nové zariadenie s 1 000 poznámkami sa plnilo minútu a pol, lebo sa po každej prekreslil celý zoznam. | stredná | 94 s → 15 s |
| 12 | V úzkom okne sa prvé kliknutie na vec po pridaní inej stratilo (zoznam sa pod myšou posunul). | menšia | opravené |
| 13 | Rýchly zápis pri otvorenom zošite uložil poznámku mimo neho, takže z obrazovky zmizla. | menšia | opravené |
| 14 | Keď sa sieť vrátila do 10 s od posledného pokusu, čakalo sa na ďalší plánovaný (až 15 minút). | stredná | opravené v jadre |
| 15 | Pri prvom otvorení sa aplikácia sťahovala dvakrát naraz (raz pre človeka, raz do zásoby). | menšia | opravené |
| 16 | Hneď po otvorení Nákupov sa mohol na okamih vybrať vlastný zoznam namiesto rodinného. Ukázalo sa to po úprave č. 11. | stredná | opravené |
| 17 | Po obnovení stránky mohol prehliadač ešte zlomok sekundy držať zámok a aplikácia hlásila iné okno. Našiel to test na zaťaženom stroji. | menšia | opravené |

## Veľkosť a rýchlosť

Merané na stroji s dvoma jadrami, na ktorom súčasne pracovali ďalší pomocníci (zaťaženie 11 až 15). Na bežnom počítači budú časy kratšie, na starom telefóne môžu byť dlhšie; to ukáže až skutočné zariadenie.

| Čo sa sťahuje pri prvom otvorení | Stlačené |
| --- | --- |
| kód aplikácie | 184 kB |
| Loro (WebAssembly) | 997 kB |
| štýly a dve písma | asi 70 kB |
| editor (až pri prvej poznámke) | 71 kB |
| každý ďalší jazyk (len keď si ho človek zvolí) | 7 až 8 kB |

Prvá obrazovka na Loro nečaká, sťahuje sa na pozadí.

| Meranie | Čas |
| --- | --- |
| prvá obrazovka, 9 Mbit/s a 1,6 Mbit/s | 1,3 s a 2,4 s |
| dá sa písať, ak človek ťukne okamžite, 9 Mbit/s a 1,6 Mbit/s | 3 s a 8 s |
| ďalšie otvorenie (už zo zariadenia) | asi 1 s |
| vloženie 190 kB textu; písanie na jeho konci | 2,8 s; bez viditeľného zdržania |
| dovoz 1 000 poznámok zo súboru | 18 s |
| otvorenie aplikácie s 1 000 poznámkami | 3 až 5 s aj so spustením prehliadača |
| prvé hľadanie v 1 000 poznámkach; každé ďalšie | 3 až 9 s; do 0,15 s |
| odoslanie 1 000 poznámok na server | 8 minút (zámerný limit 120 za minútu) |
| nový telefón: stiahnutie 1 000 poznámok | 15 s |

## Čo ostáva

- **Náhodný test zbiehania S2** (test jadra, nie táto skúšobňa) večer niekoľkokrát zlyhal, raz aj na GitHube (`22eaee1`). Autor jadra našiel chybu v modeli testu a jednu stratenú správu v skúšobnej sieti. Na novších commitoch `5389f75` a `1b57a5b` na GitHube prešiel. Poistka proti stratenej správe (`c4b8121`) v čase tohto zápisu ešte nebola vo vetve `vyvoj`; po jej začlenení treba skúšky pustiť znova.
- **Prvé hľadanie** v tisícke poznámok hneď po otvorení ešte na chvíľu zdrží obrazovku (0,3 až 0,5 s na zaťaženom stroji, po úprave zoznamu; predtým 0,7 až 0,9 s). Napísané písmená sa nestratia.
- Plné miesto na serveri a priveľa členov sa skúšali len testami jadra a servera, nie cez obrazovku.

## Čo sa tu skúsiť nedá

| Čo | Prečo na tom záleží | Kto to overí |
| --- | --- | --- |
| iPhone a iPad | Safari má vlastné pravidlá pre úložisko, zámky a prácu na pozadí. Tu nebol ani jeho motor, len Chrome. | vlastník, `docs/prevadzka/skuska-vlastnik.md` |
| skutočný telefón s Androidom | klávesnica, slabší procesor, zabíjanie aplikácií systémom | vlastník; obal pre Android beží v emulátore zvlášť |
| skutočný fotoaparát | odlesky, chvenie, rozlíšenie obrazovky | vlastník, kroky 6 až 8 |
| skutočné Cloudflare | jurisdikcia EÚ, uspávanie, denné limity a čas procesora | `server/skuska/` pred prvým nasadením |
| mobilná sieť, školská sieť | prepínanie Wi-Fi a dát, siete, ktoré blokujú WebSocket | vlastník, krok 15; školská sieť po prázdninách |
| týždne používania | mazanie úložiska systémom, rast dát | skúšobná prevádzka v rodine |
