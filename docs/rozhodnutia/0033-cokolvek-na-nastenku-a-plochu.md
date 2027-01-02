# 0033 – Čokoľvek na nástenku a na plochu, premietanie a televízor

- Stav: želanie vlastníka z 2. 1. 2027, hotové vo vetve verzie 0.7.1. Na skutočnom televízore to ešte nikto neskúšal.
- **Povedal vlastník:** na nástenku sa má dať pridať „čokoľvek, čo je v aplikácii, akákoľvek časť, kategória“, aj z Oddychu; nástenka má mať verziu pre projektor a má sa dať premietnuť na Android TV; na plochu Windows sa má dať pridať čokoľvek, nielen pripomienky.
- Nahrádza vetu z 0025 „lístky na ploche ostávajú, ako sú“.

## Časť aplikácie ako kartička

- Nový druh kartičky `cast`. Nesie len **adresu obrazovky** (`hry/sach`, `hry/skupina/objavuj`, `hry/akonato/kravata`, `recepty/cast/polievky`, `rozpocet`), nič z obsahu. Jadro prijme len malé písmená, čísla a pomlčky najviac v štyroch častiach (`jeAdresaCasti`), takže adresa nikdy nevedie von z aplikácie.
- Čo sa dá pripnúť, hovorí `app/src/moduly/casti/katalog.ts`: zapnuté časti, časti receptov, skupiny a všetky aktivity Oddychu, praktické rady a situácie prvej pomoci. Nová aktivita je v ňom sama. Nástenka, rodina a nastavenia v ňom nie sú.
- Názov ukazuje každý vo svojom jazyku; uložený je len náhradný. Preto sa taká kartička nedá premenovať.
- Na Spoločnú sa neponúka časť, ktorú má každý len pre seba (rozpočet, dôležité dni, nápady). Pripnutie nikomu nič neukáže ani neodomkne: každý si otvorí svoju.
- Staršia verzia ju ukáže ako oznam s názvom a symbolom. Adresu, ktorú táto verzia nepozná, neotvorí a povie, že treba novšiu.

## Premietanie

- Tlačidlo **Premietať** je na nástenke vždy, aj v telefóne a aj keď je prázdna. Predtým bolo len pri širokej obrazovke a neprázdnej nástenke, a vlastník ho nenašiel.
- Okno povie všetko naraz: celá obrazovka, striedanie kartičiek, televízor bez kábla. Pri Spoločnej je hneď hore, čo všetko bude vidno; samostatná otázka odišla.
- **Pripnutá aktivita sa z tabule otvorí a premieta sa ďalej:** obrazovka ostáva celá, bez ponuky a oznámení, hore je pás „Späť na nástenku“. Časť, v ktorej má človek svoje veci (poznámky, rozpočet), sa najprv opýta; Oddych a časti receptov nie.
- **Striedanie** po 10, 30 alebo 60 sekundách (`m16.striedat`): kartička po kartičke, potom celá nástenka. Kto sa tabule dotkne, má minútu pokoj. Časti aplikácie sa samy neukazujú.

## Televízor bez kábla

Obraz posiela samo zariadenie po domácej sieti. Na náš server nejde nič a aplikácia sa k nemu nedostane.

| Kde | Ako |
| --- | --- |
| aplikácia pre Android | „Vybrať televízor“ otvorí výber v telefóne: Smart View pri Samsungu, inak prenos obrazovky (Google Cast alebo Miracast) |
| aplikácia pre Windows | „Vybrať televízor“ otvorí zoznam bezdrôtových obrazoviek Windows (to isté ako Windows + K); ten vie Miracast, nie Google Cast |
| prehliadač na počítači | návod: ponuka Chrome alebo Edge → Prenášať; ide to na každý Android TV a Google TV |
| telefón v prehliadači, iPhone | návod: prenos obrazovky, resp. Zrkadlenie obrazovky (len televízor s AirPlay) |

- **Prečo nie vlastný prenos z aplikácie.** Presentation API vie v Chrome na počítači poslať stránku na Cast bez zrkadlenia, ale otvorí ju v čistom prehliadači bez účtu, takže by nástenka musela prísť po kúskoch správami do zvláštnej stránky. Vo WebView (Android aj Windows) to nie je vôbec. Zrkadlenie robí to isté všade.
- Na televízore je vidno celú obrazovku aj s oznámeniami iných aplikácií; okno to povie.
- Ďalší krok, ak ho vlastník bude chcieť: aplikácia priamo v Android TV ako spoločné zariadenie rodiny, ktoré nástenku ukazuje samo, bez telefónu.

## Plocha Windows

- **Pridať na plochu** v Nastaveniach a v ponuke každého lístka: nákupy, pripomienky, dôležité dni, nástenky, jedálniček, recepty, poznámky a vedľa toho Oddych a všetky časti aplikácie. Predtým boli v Nastaveniach len dva prepínače a na nákup sa prišlo cez tri bodky, čo vlastník nenašiel.
- Nové druhy lístka: `recept` a `jedalnicek` (len na čítanie, najbližších sedem dní), `casti` (jeden spoločný lístok s dlaždicami, ktoré vybranú obrazovku otvoria v hlavnom okne; zoznam je v `m12.casti`).
- Strop osem lístkov ostáva, preto sú časti aplikácie spolu na jednom.
- Lístok aj tu o adrese nerozhoduje: pošle Id dlaždice a hlavné okno otvorí len to, čo na tom lístku naozaj je.

## Čím je to kryté

- Adresa, zápis, podvrhnutá hodnota: `packages/jadro/test/nastenka.test.ts`, N10. Katalóg (jedinečné adresy, názov, obrázok, symbol, otvorenie): `app/test/casti.test.ts`. Striedanie: `app/test/nastenka.test.ts`. Zoznam častí na ploche: `app/test/listky.test.ts`.
- Pripnutie, otvorenie z tabule, návrat cez viac úrovní, otázka pri vlastných veciach, striedanie a koniec premietania v skutočnom prehliadači: `skusky/skusky.py`, časť b6.
