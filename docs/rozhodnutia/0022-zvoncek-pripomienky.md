# 0022 – Zvonček pridelenej pripomienky

- Stav: urobené 30. 12. 2026. Keď mi niekto z rodiny pridelí pripomienku, telefón sa ozve, aj keď je aplikácia zavretá. Dovtedy som sa to dozvedel, až keď som ju otvoril (0009 B1 bod 5).
- Stavia na zvončeku nákupu (0019) a preberá z neho všetko, čo sa dá: zásadu, okná, lístky, stropy aj odovzdávanie. Tu je len to, čo je iné.

## Zásada

**Zariadenie si samo pripraví jednu pevnú vetu „Niekto z rodiny ti pridelil pripomienku“ a kto pridelí, pošle serveru len „zazvoň týmto členom“.** Nevie tak nikomu poslať vlastný text. O čo ide a kto to pridelil, je až v aplikácii.

Zvoní sa pri pridelení a pri zmene príjemcu, vždy len tomu, komu vec teraz patrí. Nezvoní sa tomu, kto pridelil, ani za premenovanie, zmenu času, vybavenie, zmazanie či „Beriem“. Platí to rovnako pre pripomienky aj termíny, lebo sú na tej istej obrazovke a prideľujú sa tým istým oknom.

## Čo sa navyše dozvie server

| Čo | Dá sa to zmenšiť? |
| --- | --- |
| **ktorý účet pridelil pripomienku ktorým účtom a kedy** (čísla účtov, mená nepozná) | Nie celkom: aby zazvonil správnemu telefónu, musí vedieť ktorému. Zmenšené je to takto: kto pridelil, si server nikam nezapíše; nedozvie sa, koľko vecí to bolo, ktoré to boli, ani či sú pre všetkých alebo len pre dospelých. |
| že sa človek na pridelené pozrel, a kedy | Pošle sa to, len keď bolo na čo sa pozrieť. |
| že zariadenie chce aj toto upozornenie | Adresu a tiché hodiny už pozná zo zvončeka nákupu. |

Kedy pribudla zmena v dokumente s pripomienkami, vidí server aj bez toho; po novom vie uhádnuť, ktorý z dokumentov to je. Obsah, názov ani mená nevidí. Zapísané ostane len to, čo pri nákupe: kedy naposledy a koľkokrát dnes zariadenie zvonilo.

**Čo sme zvážili a neurobili:** *Zazvoniť všetkým a nechať telefón, nech sa rozhodne sám*: príjemcu by to skrylo, ale prehliadač musí každé prijaté upozornenie ukázať, takže by zvonilo aj tým, ktorých sa to netýka. *Náhodné číslo namiesto čísla účtu*: server aj tak vie, ktorý telefón ku ktorému účtu patrí, nič by sa neskrylo. *Poslať s oneskorením*: nezmyselné pri veci, ktorá sa má ozvať hneď.

Výrobca prehliadača vidí to isté ako pri nákupe: že prišlo upozornenie a kedy. Text nevidí. Vidí však, ako dlho má upozornenie na vypnutý telefón čakať, a to je pri pridelenej pripomienke dlhšie než pri nákupe; vie teda uhádnuť, o ktoré z nich ide. Stránka o súkromí to hovorí.

## Ako to funguje

1. **Druhý zvonček zariadenia.** Vedľa zvončeka nákupu si zariadenie uloží druhý, rovnakého tvaru, s vlastnou vetou a vlastnými lístkami. Sú na sebe nezávislé: kto si vypne Nákupy, o pridelené nepríde, a naopak. Stojí to asi 10 kB raz za desať dní.
2. **Pridelenie.** Zariadenie, na ktorom človek vec pridelil, počká, kým ju server potvrdí, a pošle `pridelene` so zoznamom príjemcov. Pred odoslaním sa pozrie, komu vec patrí teraz: kto si to rozmyslel ešte bez internetu, zazvoní už len správnemu. Prežije to aj zavretie aplikácie.
3. **Zazvonenie** ide tou istou cestou ako pri nákupe: server počká minútu, aby viac pridelení naraz bolo jedno zvonenie, a nezvoní v tichých hodinách. Vypnutý telefón dostane upozornenie, keď sa zapne, do začiatku tichých hodín (pri nákupe len do štyroch hodín).
4. **Videné.** Kto pridelené vidí v otvorenej aplikácii, tomu už telefón nezazvoní. Platí to, len keď pri zariadení naozaj je; počítač, ktorý doma svieti, telefón neumlčí. Aj „videné“ pri pripomienke sa po novom zapíše až vtedy.
5. **V otvorenej aplikácii** je krátky oznam „Od: Mama: Kúpiť chlieb“ a pípnutie. Viac pridelení naraz je jeden oznam. V tichých hodinách je bez zvuku.
6. **Nastavenie** je jedno, na zariadenie, predvolene zapnuté. Vypnuté znamená bez zvonenia aj bez oznamu; bodka na lište pri Pripomienkach ostáva.
7. **Ťuknutie** na upozornenie otvorí Pripomienky. Opakovanie nie je.

## Kto smie komu zazvoniť

| Kto | Smie | Kto to stráži |
| --- | --- | --- |
| člen rodiny vrátane dieťaťa | každému inému členovi, rovnako ako mu smie pripomienku prideliť | server: obaja musia byť v rodine práve teraz |
| spoločné zariadenie rodiny | áno, tomu, komu sa na ňom vec pridelí; samo nezvoní nikdy | server, zariadenie |
| ktokoľvek sám sebe | nie | server |
| pri veci len pre dospelých | len dospelému; dieťaťu, ktoré by vec neotvorilo, sa nezvoní | zariadenie, ktoré prideľuje |
| odobratý člen, odpojené zariadenie | nie; zvonček aj adresa zmiznú hneď | server |

Že vec naozaj existuje, server overiť nevie. Upravená aplikácia člena tak vie zazvoniť naprázdno, nikdy však nie viac než pevnou vetou a v medziach stropov.

## Stropy

Tie isté ako pri nákupe a pre každý zvonček zvlášť, aby nákup nezjedol zvonenie pre pridelené: tomu istému zariadeniu najskôr po 10 minútach, najviac 20-krát za deň, od jedného zariadenia najviac 12 správ za minútu, na človeka najviac 5 zariadení, lístky na 30 dní. Jedno prebudenie servera odovzdá spolu najviac 40 upozornení oboch druhov, lebo bezplatný plán dovolí 50.

## Uloženie na serveri

- Zvonček pridelených je v `meta` rodiny pod `zvoncek-pripomienky:<zariadenie>`. Meno zámerne nezačína `zvoncek:`: verzia 0.3.0 berie všetko s tým začiatkom ako zvonček nákupu a zvonila by ním na nákup.
- Kedy zvoniť, je v tom istom riadku `zvonenia` ako pri nákupe, pod kľúčom `p:<zariadenie>`. **Budík objektu je preto stále jeden**, nastaví sa na najskoršiu z vecí a stráži ho to isté miesto v kóde. V jednom riadku je aj počítadlo zapísaných riadkov, takže denný rozpočet platí pre oba druhy spolu.
- **Rozpočet riadkov:** zvonček zariadenia dva riadky asi raz za desať dní, pridelenie najviac tri a zazvonenie najviac tri bez ohľadu na počet zariadení. Pridelenie, kým zvonenie čaká, nestojí nič.

## Rôzne verzie

Hlavičky správ sú prísne a neznáme pole je chyba, preto sa do správ z 0.3.0 nič nepridáva. Všetko nové sú **nové správy**: `zvoncek_pripomienky` (18), `pridelene` (19), `pridelene_videne` (20) a od servera `zvoncek_pripomienky_mam` (79). Aplikácia pošle nové správy, len keď sa jej server na tomto spojení ohlásil správou 79.

| Aplikácia | Server | Čo sa stane |
| --- | --- | --- |
| nová | nový | zvoní |
| nová | 0.3.0 | Správa 79 nepríde, aplikácia nič nové nepošle. Nákup zvoní ďalej, pridelené sa ukáže po otvorení ako doteraz. Čo čakalo na zazvonenie, sa po dočítaní zahodí. |
| nová | 0.2.1 a staršie | to isté, len nezvoní ani nákup (0019) |
| 0.3.0 | nový | Správu 79 nepozná a preskočí ju. Jej nákup zvoní. Keď pridelí ona, nezazvoní; keď pridelia jej, dozvie sa to po otvorení. |
| 0.2.1 a staršie | nový | to isté, len nepozná ani zvonček nákupu |
| pomocný skript 0.3.0 | – | Balík s vetou o pridelení mu mohol ostať po návrate webu. Ukáže ho ako bežné upozornenie a ťuknutie otvorí Pripomienky. |

**Návrat servera na 0.3.0:** riadky `zvoncek-pripomienky:` nečíta a nechá tak. V riadku `zvonenia` nájde kľúč `p:…`, ku ktorému nemá zvonček; zruší len to jedno čakajúce zvonenie a na nákup zvoní ďalej. **Návrat na 0.2.1:** nechá tak všetko (0019). **Po návrate na novú verziu** sa pred každým zvonením vyradí, koho medzitým odobrali alebo odpojili, a čomu vypršali lístky. Kým beží staršia verzia, adresa v týchto riadkoch ostane, aj keď by ju nová už zabudla; to isté platí pri 0019.

## Ochrana

| Riziko | Čo s ním |
| --- | --- |
| člen, ktorý zvoní naschvál | nič viac než pevná veta a stropy vyššie; dá sa vypnúť na zariadení |
| zvonenie na vec, ktorú medzitým zmazali, vybavili alebo dali inému | môže prísť, keď sa to stalo v tej minúte. Zrušiť cudzie zvonenie nevie nikto, aby ho nemohol nikto ani umlčať. |
| správa sa stratí pri odchode z aplikácie | čaká v zariadení a odíde pri ďalšom otvorení |
| nečitateľná alebo priveľká správa | odmietne sa, nezazvoní nikomu |

## Čo nevie

- **Aplikácia pre Android z APK** Web Push nemá, pridelené ukáže po otvorení (0009 B3, B4). Aplikácia pre Windows tiež.
- **Kto a čo pridelil, upozornenie nepovie.**
- **Od 0.3.0 a starších** sa nezvoní, kým sa neaktualizujú.
- Kto upozornenia zapnuté nemá, dozvie sa o pridelení po otvorení. Pri „Komu“ to aplikácia povie.

## Kde je to v kóde

| Časť | Súbor |
| --- | --- |
| správy | `packages/protokol/src/zvoncek.ts`, `spravy.ts` |
| oba zvončeky na serveri | `server/src/zvoncek.ts`, zapojenie v `priestor.ts` |
| vlastný zvonček zariadenia, spoločné pre oba druhy | `packages/jadro/src/pripomienky/zvoncek-servera.ts` |
| komu zazvoniť pri pridelení | `packages/jadro/src/pripomienky/zvoncek-pridelenych.ts` |
| oznam a pípnutie | `app/src/moduly/pripomienky/Pridelene.svelte`, spoločné s nákupom `app/src/lib/ohlas.ts` |
| upozornenie na zavretom telefóne | `app/zostavenie/sw.js` |

Strážia to testy R120 až R125 (`docs/testy-jadra.md`), `packages/protokol/test/zvoncek.test.ts`, celú cestu v prehliadači časť `y3` a prechod medzi verziami servera časť `j14` Skúšobne; s verziou 0.3.0, ktorá tento zvonček nepoznala, to pred vydaním 0.4.0 prešla časť `j15`.
