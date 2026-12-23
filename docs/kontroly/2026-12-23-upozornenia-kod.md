# KONTROLA-6: hotový kód upozornení pri zavretej aplikácii

23. 12. 2026, nezávislá kontrola (Fable). Commit `58decc7`, rozsah `git diff 9a70f95..HEAD`. Dočasné skúšky kontroly v repozitári nie sú (čo robili, je na konci); trvalé testy k opravám sú v `docs/testy-jadra.md`.

**Doplnené po oprave (23. 12. 2026):** K1 až K10 sú vyriešené, ako a čo to stráži, je pri každom z nich. K2 je vyriešený pravdivou vetou, nie zdieľaním odberov v rodine. Čo sa v časti „Čo som neoveril“ týka skutočných služieb, iPhonu a Cloudflare naživo, platí ďalej.

Označenia: **[skúška]** = overené spustenou skúškou, **[kód]** = prečítané v kóde, **[odhad]** = odvodené, nespustené, **[pamäť]** = fakt o cudzej službe z pamäti.

## Verdikt

**Smie ísť do ďalšej verzie s vypnutým doručovaním cez server (tak, ako je teraz), keď sa najprv doplní pravdivá veta z K2; `UPOZORNENIA` na serveri zapnúť až po oprave K1 a po overení bodov z 0009 B6.**

Kód je urobený poctivo: server naozaj nevidí obsah ani kľúče odberu, stropy sú na serveri, aplikácia sľubuje až po potvrdení. Vážnu chybu (strata údajov, únik obsahu) som nenašiel. Našiel som dve stredné veci a osem malých.

## Nálezy podľa závažnosti

### K1 – stredná – jedno odpojené alebo serveru neznáme zariadenie zhodí zoznamy všetkých mojich zariadení

- **Platí:** až po zapnutí `UPOZORNENIA` (web a iPhone).
- **Miesto:** `server/src/budiky.ts:112` (správa sa odmietne celá kódom `bez_prava`), `packages/jadro/src/pripomienky/dorucovanie.ts:182-188` (po odmietnutí sa do ďalšieho spojenia nič neskúša) a `:337-349` (zoznam chystá aj zariadeniu, o ktorého odpojení ešte nevie; dozvie sa to len pri prihlásení, `packages/jadro/src/jadro.ts:515-520`).
- **Čo sa stane človeku:**
  - (a) Mám tri zariadenia. Z tabletu odpojím starý telefón, počítač je práve otvorený. Počítač pri najbližšej zmene pošle zoznam aj pre starý telefón a server odmietne všetko. Počítač odvtedy píše, že upozornenia do zavretej aplikácie sa neposielajú, a na server nedostane nič: nová pripomienka na zavretom telefóne nezazvoní, vybavená zazvoní. Trvá to do ďalšieho pripojenia počítača (okno otvorené celý deň = celý deň).
  - (b) Po strate alebo sťahovaní servera: kým sa k novému serveru nepripojili všetky moje zariadenia so zapnutými upozorneniami, po prvej zmene plánu sa nenahrá zoznam žiadnemu. Starý telefón v zásuvke, ktorý som neodpojil, to zablokuje natrvalo. U7 pritom sľubuje, že strata servera odbery nezruší.
- **Ako zopakovať:** **[skúška]** `jadro-a.test.ts`, B1 a B2. B1: po odpojení `{"stavA":{"stav":"vypnute","preco":"server"},"y":"server","naServeriPreA":1}` (tá jedna na serveri je už vybavená). B2: po strate servera a novej pripomienke `{"stavA":{"stav":"vypnute","preco":"server"},"z":"server","zariadeniSBudikmi":1}`, a to aj po otvorení druhého zariadenia, kým tretie ostáva zavreté. Server v pamäti má to isté pravidlo ako skutočný (skutočný: V24, V26).
- **Najjednoduchšia oprava:** server zoznam neznámeho alebo odpojeného zariadenia preskočí a ostatné prijme; klient po `bez_prava` pošle hneď len vlastný zoznam a príznak odmietnutia zruší pri najbližšom `budiky_mam`.
- **Vyriešené:** server zoznam zariadenia, ktoré účet nemá, odpojil alebo ktorému odber zrušila služba, preskočí a ostatné prijme (`prijmi` v `server/src/budiky.ts`). Keď server správu odmietne z iného dôvodu, zariadenie pošle hneď aspoň vlastný zoznam; keď neprejde ani ten, povie pravdu a o hodinu to skúsi znova bez nového spojenia. Čo server preskočil, pošle sa po ďalšom spojení. Tým je vyriešený aj posledný odhad z časti „Čo som neoveril“: po odmietnutí sa cudzí zoznam za potvrdený neberie. Stráži V24 (server) a štyri testy R42 v `packages/jadro/test/dorucovanie.test.ts` (odpojené tretím, strata servera, odmietnutý cudzí zoznam, odmietnuté všetko).

### K2 – stredná – vec vybavená inde zazvoní na zavretom telefóne a aplikácia to nikde nepovie

- **Platí:** v rodine vždy (web aj Android); na Androide aj medzi mojimi vlastnými zariadeniami, a to hneď v tejto verzii.
- **Miesto:** `packages/jadro/src/pripomienky/dorucovanie.ts:337-349` (zoznam telefónu vie zmeniť len zariadenie toho istého účtu), `packages/jadro/src/pripomienky/telefon.ts:183-199` (plán v Androide mení len bežiaca aplikácia); vety `app/src/texty/pripomienky/sk.ts:179` a `:181`, `docs/prevadzka/android-navod.md` („Keď pripomienka nezazvoní“).
- **Čo sa stane človeku:** spoločná pripomienka „dať malému liek o 8:00“. Otec ho dá o 7:55 a ťukne Hotovo. Mamin zavretý telefón o 8:00 zazvoní „Dať malému liek“ a nič nenaznačí, že je to vybavené. To isté, keď pripomienku na Androide vybavím na počítači. Aplikácia hovorí len opačný smer („Pripomienku zapísanú na inom zariadení telefón oznámi, až keď…“, „Kto má Poznámkovník zavretý, dozvie sa o tom, až keď ho otvorí“).
- **Ako zopakovať:** **[skúška]** `jadro-c.test.ts`, G1: `{"naServeriPoVybaveni":1,"zazvoniloMame":["kúpiť mlieko"]}`. Android medzi vlastnými zariadeniami **[kód]**, priznáva to 0009 B3 („Čo ešte nevie“).
- **Najjednoduchšia oprava:** jedna veta v piatich jazykoch pri „Komu“, v Nastaveniach na Androide a v návode: „Keď ju medzitým vybaví niekto iný (alebo ty na inom zariadení), zavretý telefón zazvoní aj tak. Po ťuknutí uvidíš, či je hotová.“ Skutočná oprava je krok B4 a rozhodnutie vlastníka z B1 bod 5 (zdieľať odbery v rodine).
- **Vyriešené:** veta v piatich jazykoch pri „Komu“ („Keď to medzitým niekto vybaví, ostatným môže telefón zazvoniť aj tak.“), v Nastaveniach pod prepínačom upozornení (v telefóne aj v prehliadači) a odsek v `docs/prevadzka/android-navod.md`. Hovorí „môže“, lebo na webe s vypnutým serverom nezazvoní nič. Skutočná oprava sa nerobila, čo by znamenala, je v 0009 B1 bod 5. Stráži Skúšobňa w a y a skúška v emulátore.

### K3 – nízka – strop 20 doručení na zariadenie a deň sa dá obísť odhlásením

- **Platí:** po zapnutí servera. **Miesto:** `server/src/budiky.ts:106-110` (odhlásenie zmaže aj počítadlo `dnes`) a `:130`.
- **Čo sa stane:** upravený klient zariadenie odhlási a prihlási znova, počítadlo je na nule. Jeden účet tak pošle službám Google alebo Apple násobne viac požiadaviek než 100 za deň; hornú hranicu dáva až denný podiel riadkov priestoru (5 000 namiesto 257 z tabuľky v B2) **[odhad]**. Rozpočet všetkých ďalej drží podiel priestoru a brána; hrozí skôr, že služba začne náš server odmietať.
- **Ako zopakovať:** **[skúška]** `server-a.test.ts`, A1: štyri kolá, 80 doručení v jeden deň UTC. Test V24 skúša len novú adresu.
- **Oprava:** počítadlo doručení viesť na účet a deň, nie v zázname zariadenia.
- **Vyriešené:** odovzdané upozornenia sa rátajú na účet a deň (`dorucenych`), najviac 100; odhlásenie ich nevynuluje a čas zo včerajška sa ráta na dnešok. Nad strop server odpovie `preplnene` s polnocou, nie odmietnutím. Stráži V24.

### K4 – nízka – spoločný budík objektu: trvalé zmazanie sa oneskorí

- **Platí:** po zapnutí servera. **Miesto:** `server/src/priestor.ts:939` (po prebudení objektu nastaví budík len podľa upozornení; `nastavDalsi` na riadku 970 berie aj zmazanie).
- **Čo sa stane:** zmazaná poznámka má zo servera zmiznúť o 30 dní. Keď medzitým príde zoznam upozornení a najbližšie je neskôr, budík sa prepíše a zmazanie počká na ďalšie zvonenie alebo na prihlásenie, ktoré to opraví raz za týždeň **[kód]**; pri účte, ktorý nikto neotvára, aj o 30 až 60 dní dlhšie **[odhad]**. Nič sa nestratí, zašifrované údaje len ležia dlhšie, než sľubuje stránka Súkromie.
- **Ako zopakovať:** **[skúška]** `server-c.test.ts`, D2: po uspaní `{"maZvonitOPolnoci":"2027-01-23T00:00","budikJeNastavenyNa":"2027-01-27T19:06","oKolkoDniNeskor":4.8}`, bez uspania 0. V27 to nevidí, lebo budík volá ručne.
- **Oprava:** na riadku 939 zavolať `this.nastavDalsi(v)`.
- **Vyriešené:** budík sa po prijatí zoznamu, po doručení aj po obnovení pretrhnutej reťaze nastavuje jediným miestom `nastavDalsi`, ktoré berie skoršie z upozornenia a trvalého zmazania. Stráži V27.

### K5 – nízka – dve „Hotovo“ na opakovanej veci cez hranicu výskytu

- **Platí:** hneď. **Miesto:** `packages/jadro/src/pripomienky/zaznamy.ts:61-77`.
- **Čo sa stane:** „vyniesť smeti“ denne o 7:00. Mama ju vybaví v utorok. Otec je bez internetu a vybaví ju v stredu ráno. Po spojení vyhrá v polovici prípadov mamin starší zápis: termín je streda 7:00, ktorá už bola, a obom príde „Zmeškané“, hoci je vybavená.
- **Ako zopakovať:** **[skúška]** `jadro-a.test.ts`, C1: `{"uBPredSpojenim":"2026-12-25","poSpojeniA":"2026-12-24","planB":["zmeskane …"]}`.
- **Oprava:** k termínu zapisovať aj čas ťuknutia a pri čítaní termín starší než posledné ťuknutie posunúť na ďalší výskyt.
- **Vyriešené:** „Hotovo“ si k záznamu pridá, kam vec posunulo (`posunute_na`, mapa, takže dve súbežné ostanú obe), a platí najneskoršie. Čas ťuknutia, ako navrhovala kontrola, by nestačil: v tom istom poli by ho prepísala tá istá staršia zmena ako termín. To isté platí pre opakované termíny Strážcu, kde sa chyba dala zopakovať tiež. Vrátenie a ručná zmena dátumu fungujú ako predtým. Stráži R32 a náhodné série R33.

### K6 – nízka – úprava iným členom zahodí moje ešte nevidené upozornenie vopred

- **Platí:** hneď. **Miesto:** `packages/jadro/src/pripomienky/plan.ts:174` (`odKedy` berie `upravene` po hocikom a po hocijakej zmene), použité na riadkoch 159, 187, 192.
- **Čo sa stane:** poistka o 50 dní, Strážca mal upozorniť pred 10 dňami, mama mala aplikáciu zavretú. Otec včera opravil preklep v názve alebo vec mame pridelil. Mama po otvorení nedostane nič a prvé upozornenie príde až 3 dni pred termínom; poistku pritom treba vypovedať šesť týždňov vopred.
- **Ako zopakovať:** **[skúška]** `jadro-d.test.ts`, H1 a H2: bez úpravy `["zmeskane 2027-01-14…"]`, po cudzej úprave prvé až `"termin 2027-03-02…"`.
- **Oprava:** brať do úvahy len zmenu dátumu (nie názvu, poznámky či pridelenia) a len na zariadení, kde ju človek sám urobil; po pridelení upozorniť hneď.
- **Vyriešené:** záznam si pamätá, kto a kedy naposledy zmenil dátum, opakovanie alebo predstih (`zmena_datumu`). Upozornenie vopred zahodí len moja vlastná zmena a posun po „Hotovo“, nie oprava názvu ani zmena od iného. Čo prešlo skôr, než mi vec niekto pridelil, príde hneď po pridelení, a to jedno, posledné. Stráži R30 a R31.

### K7 – nízka – budík objektu sa zacyklí, keď je v stave upozornenie, ktoré sa nedá odovzdať

- **Platí:** po zapnutí servera a len keď sa zo zoznamu služieb niekedy vyradí hostiteľ (0009 B6 bod 3 hovorí o `jmt17.google.com`, že je tam navyše). **Miesto:** `server/src/budiky.ts:71-75` (`najblizsi` ráta každý budík) a `:149-155` (`splatne` zariadenie s neznámou adresou preskočí), `server/src/priestor.ts:964-972`.
- **Čo sa stane:** objekt nastavuje budík do minulosti dookola, až 12 hodín, kým upozornenie nevyprší. V miestnom workerd asi štyrikrát za sekundu; jeden taký účet by denný limit bezplatného plánu minul všetkým.
- **Ako zopakovať:** **[skúška]** `server-b.test.ts`, D1: `{"zvoneniZa1500ms":6,"odoslaneSluzbe":0}`. Ako rýchlo by sa točil v Cloudflare, je **[odhad]**.
- **Oprava:** `bezStarych` nech zahodí aj upozornenia zariadenia, ktorého adresa už neprejde `adresaSluzby`; keď niet čo odovzdať, budík nikdy nenastaviť skôr než o minútu.
- **Vyriešené:** upozornenie zariadenia, ktorého službu server nepozná, sa zahodí a odber sa označí za zrušený, takže si zariadenie vypýta nový. Keď niet čo odovzdať, ďalší budík je najskôr o minútu. Stráži V25.

### K8 – nízka – pomocný skript na balíku nečakaného tvaru neukáže nič

- **Platí:** po zapnutí servera. **Miesto:** `app/zostavenie/sw.js:194-196` (rozbor je mimo `try`).
- **Čo sa stane:** balík, ktorý je platný JSON, ale nemá `notification` alebo `data` (novšia verzia aplikácie na inom mojom zariadení, alebo odpojené zariadenie, ktoré pozná tajomstvá), skončí chybou a neukáže sa nič. 0009 sľubuje, že skript ukáže každý balík; prehliadač za tiché správy odber trestá **[pamäť]**.
- **Ako zopakovať:** **[skúška]** `node sw-a.mjs`, S1 a S2: `CHYBA TypeError …, ukázané: 0`.
- **Oprava:** celé telo obsluhy do `try` a v `catch` zavolať `vyzvi()`.
- **Vyriešené:** celé ukázanie je v jednom `try`; čo nemá nadpis alebo údaje, ukáže výzvu „Otvor Poznámkovník“. Stráži R43 (šesť tvarov).

### K9 – nízka – Android mlčí, keď plán nevie prečítať

- **Platí:** hneď. **Miesto:** `src-tauri/gen/android/app/src/main/java/app/poznamkovnik/Budiky.kt:268-272`.
- **Čo sa stane:** keď úschova telefónu zlyhá natrvalo, päť pokusov nepomôže alebo má plán po aktualizácii iný tvar, telefón neurobí nič. Človek má pri pripomienke vetu „Telefón sa ozve“ a nedozvie sa, že prestal. **[kód]**, v emulátore neskúšané.
- **Oprava:** v týchto vetvách ukázať všeobecné „Otvor Poznámkovník, aby pripomienky chodili ďalej“ z pevného textu.
- **Vyriešené:** keď sa plán nedá prečítať alebo úschova zlyhá päťkrát po sebe, telefón ukáže pevnú vetu „Otvor Poznámkovník, aby pripomienky chodili ďalej.“ v jazyku telefónu (jazyk aplikácie je v pláne, ktorý sa nedá prečítať). Aplikácia, ktorá medzitým bežala na pozadí, odovzdá plán znova celý, aj keď sa nezmenil. Stráži R47, zhoda znenia v `app/test/upozornenie.test.ts` a skúška v emulátore s poškodeným súborom.

### K10 – nízka – „každý rok“ pri 29. 2. zazvoní raz za štyri roky

- **Platí:** hneď. **Miesto:** `app/src/moduly/pripomienky/logika.ts:125` (ponuka „každý rok“ pre každý deň), `packages/jadro/src/pripomienky/opakovanie.ts:126-137`.
- **Čo sa stane:** narodeniny 29. 2. s „každý rok“ majú ďalší výskyt až o štyri roky a aplikácia to nepovie. Je to podľa RFC 5545 a 0009 A3, len to človek nečaká. Mesačne 31. deň sa v kratších mesiacoch vynechá tiež, tam sa aspoň ponúka „posledný deň“.
- **Ako zopakovať:** **[skúška]** `jadro-b.test.ts`, E1: `["2032-02-29 …","2036-02-29 …"]`; E2 ukazuje 31. deň.
- **Oprava:** pri 29. 2. ukladať „posledný deň februára“ (`BYMONTH=2;BYMONTHDAY=-1`), alebo jedna veta pri voľbe.
- **Vyriešené:** „každý rok“ pri 29. 2. sa ukladá ako posledný deň februára (`FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1`), v okne aj pri zápise jedným riadkom; samotné `FREQ=YEARLY` ostáva podľa RFC 5545. Pri tom sa našla ďalšia chyba: zmena dňa v okne vedela z „každý rok“ urobiť „posledná nedeľa v mesiaci“, lebo pravidlo sa hľadalo podľa poradia v ponuke. Opravené, hľadá sa podľa druhu. Stráži `app/test/pripomienky.test.ts` a R27.

## Tabuľka U1 až U12

| Nález | Stav | Dôkaz |
| --- | --- | --- |
| U1 hneď a pri odchode do pozadia, sľub až po potvrdení | drží | `dorucovanie.ts:22-24`, `:191-199`, `:494-504`; `jadro.ts:1066`; vety `sk.ts:157-158`; R40 prešiel. iPhone naživo neoverený. |
| U2 posledný balík je výzva „Otvor Poznámkovník“ | drží | `vyber.ts:281-285`, `telefon.ts:51-57`, `Rozvrh.kt:98-102`; R38, R44 prešli. |
| U3 zavretý telefón a zmena z iného zariadenia | čiastočne | Web medzi vlastnými zariadeniami áno (`ucet/dokument.ts:43-55`, `dorucovanie.ts:337-349`, R39). Android a rodina nie a veta hovorí len o nových veciach, nie o vybavených (K2). |
| U4 pevná dĺžka 1 126 B | drží | `balik.ts:39-41`, `protokol/src/budiky.ts:11-12`, `:95-97`; K13 a test protokolu prešli. |
| U5 server nedostane `p256dh` ani `auth` | drží | `protokol/src/budiky.ts:37-46`; K14 prešiel (hľadá ich aj v base64 a hex). |
| U6 stropy stráži server | čiastočne | `server/src/budiky.ts:123-137`, `priestor.ts:936`; V24, E16 prešli. Strop 20 na deň sa dá obísť (K3). |
| U7 kľúč lístkov má zariadenie, server žiadny | čiastočne | `balik.ts:53-71`, `server/src/budiky.ts:159`; K13 prešiel. Odbery stratu servera prežijú, zoznamy sa však po nej nenahrajú, kým sa nepripoja všetky zariadenia (K1b). Skutočné služby neoverené. |
| U8 Android: presný budík, plán v telefóne, prijímače, pravdivá veta | drží v kóde | `AndroidManifest.xml:13-20`, `:65-77`; `Budiky.kt:122-131`, `:259-273`; vety `sk.ts:160-161`, `:185-189`. V telefóne ani emulátore som to nespustil. |
| U9 vymenený alebo zrušený odber | drží | `dorucovanie.ts:251-283`, `:331-334`; `sw.js:226`; R42, R43 prešli. |
| U10 veta do zásad súkromia | drží | Vety v 0009 B5 sú úplné a na stránke zatiaľ správne nie sú; V26 prešiel. Výhrada: K4. |
| U11 kontrola adresy odberu | drží | `protokol/src/budiky.ts:101-118`, `priestor.ts:986-988`; **[skúška]** `jadro-b.test.ts` F1: 21 zlých adries, žiadna neprejde na cudzí server. |
| U12 obsluha budíka nikdy nevyhodí chybu | čiastočne | `priestor.ts:850-870`, `:949-968`, `:1016-1024`; V25 prešli. Výhrady K4 a K7; budík pri vyčerpanom limite naživo neoverený. |

## Odpovede na otázky

### 1. Web a iPhone cez server

- **Čo sa dostane na server:** adresa odberu, verejný kľúč lístkov, časy na najviac 30 dní, počet, osembajtové Id, lístok (služba, platnosť do 12 h po čase, adresa aplikácie) a balík, vždy 1 126 B. Text, `p256dh`, `auth` ani tajný kľúč nie **[skúška K14]**. Server nič nezaznamenáva, odpoveď služby nečíta a klientovi vracia len kód **[kód]**.
- **Čo vidí Google alebo Apple:** adresu, verejný kľúč lístkov, adresu aplikácie, meno servera v hlavičke `cf-worker`, čas a stálu dĺžku **[skúška V23]**.
- **Podvrh:** bez `auth` a tajného kľúča lístkov nie. Majú ich všetky moje zariadenia, teda aj odpojené, kým si ostatné pri najbližšom otvorení odber nevymenia (R42 prešiel). Dovtedy vie ten, kto má odpojené zariadenie v ruke, poslať ostatným ľubovoľné upozornenie.
- **Opakovanie:** server vie balík poslať znova, kým platí lístok, a aj skôr, asi 12 hodín pred časom **[pamäť]**. Skript ho druhý raz ukáže bez zvuku; kto ho dostane skôr, tomu v pravý čas už nezazvoní **[skúška `sw-a.mjs` S3]**. Po troch dňoch zazvoní opakovaný znova ako „Zmeškané“ (S4). Vybavenú pripomienku by nepoctivý server vedel poslať aj tak; pomocný skript to nemá ako zistiť.
- **Bezplatný plán:** riadky sa rátajú do podielu priestoru a hlásia bráne **[skúška V24]**, takže jeden klient ho všetkým neminie; platí K3 a K7. Na cudzie adresy server poslať nejde (U11).
- **Po odobratí zariadenia:** server jeho zoznam hneď zmaže (V26), ostatné si vymenia odber; pozor na K1a. **Po vymazaní aplikácie:** prehliadač odber zruší, server adresu zabudne až po odpovedi služby 404 alebo 410, inak po 60 dňoch bez pripojenia; plán v Androide zmizne (R47). **Po odchode z rodiny:** zoznam sa opraví, až keď sa otvorí niektoré zariadenie toho člena; dovtedy mu môžu rodinné veci zvoniť ešte až štyri týždne **[kód]**.

### 2. Android

- **Ochrana textu:** plán je v `noBackupFilesDir`, zašifrovaný vlastným kľúčom z Keystore (`UschovaKlucov.kt:29-35`), záloha je vypnutá, do budíka ani záznamov text nejde, prijímač nie je exportovaný, zámery sú nemenné a výslovné **[kód]**. `MainActivity` je exportovaná a prijme aj `OTVOR` od inej aplikácie; bez kľúča upozornenia to len otvorí zoznam. Na zamknutej obrazovke je text vidieť, ak ho telefón neskrýva; „Neukazovať, o čo ide“ ho do telefónu ani neuloží (R44). Aplikácie s prístupom k upozorneniam (hodinky, história upozornení) text uvidia; to aplikácia nehovorí.
- **Zazvoní, čo sľúbi:** reštart, aktualizácia, zmena času a pásma majú prijímač; bez presného budíka ide nepresný a veta „môže meškať“; pri úspore batérie veta „nemusí sa ozvať vôbec“; vynútené zastavenie a prvé odomknutie sú v návode v aplikácii **[kód]**. Výhrady: K2, K9. Po ceste do iného pásma zvonia celodenné veci a tiché hodiny podľa starého, kým sa aplikácia neotvorí; je to v 0009, človeku to aplikácia nehovorí.

### 3. Jadro pripomienok

- **Stratiť:** záznam ani termín sa pri súbehu nestratí (R15, R16, R22, R32, R34 prešli). Stratiť sa vie upozornenie vopred (K6).
- **Zdvojiť:** prvá pripomienka na dvoch zariadeniach je v jednom dokumente, dve „Vybavené“ termínu ostanú obe, dve „Beriem“ skončia jedným človekom (prešli). Dve „Hotovo“ v ten istý deň dajú ten istý termín.
- **Zazvoniť po vybavení:** áno v troch prípadoch: K2, K5 a K1a.
- **Zmena času:** denne 2:30 je v noci na letný čas o 3:00 a na zimný platí prvá 2:30; zazvoní raz **[skúška `jadro-b.test.ts` E3, E4]**. **Koniec mesiaca:** 31. deň sa v kratších mesiacoch vynechá, „posledný deň“ funguje (E2). **29. 2.:** K10.

## Čo som neoveril

- Skutočné služby Google, Apple, Mozilla a Microsoft, iPhone a Cloudflare naživo (budík pri vyčerpanom limite, či vtedy zlyhá aj nastavenie budíka, rýchlosť slučky z K7).
- Android v telefóne ani v emulátore: Kotlin som len čítal, prekladač tu nie je; `skuska_rozvrhu.kt` a `skuska_pripomienok.mjs` som nespustil. Neoverené ostáva aj, či telefón v hlbokom spánku nezdrží druhý z dvoch budíkov pár minút po sebe **[pamäť]** a či ostrá zostava Tauri nepíše text plánu do záznamov (autorova skúška to stráži v skúšobnej zostave).
- Obrazovky v prehliadači, `.ics` a zápis jedným riadkom (mimo rozsahu).
- Celú sériu testov som nespúšťal. Prešli vybrané: `server/test/budiky.test.ts`, test protokolu, `balik-upozornenia`, `vyber-na-server` (29 testov) a `dorucovanie`, `telefon`, `plan-upozorneni`, `opakovanie`, `pripomienky`, `pomocny-skript` (259 testov).
- **[odhad]** `dorucovanie.ts:174`: cudzí zoznam sa označí za potvrdený pri hocijakom `budiky_mam`, aj keď server moju správu vzápätí odmietne; potom by som ho už neposlal znova. Neskúšal som to.

## Skúšky

Dočasné, spustené nad skutočným Workerom v miestnom workerd, nad jadrom so serverom v pamäti a nad pomocným skriptom v náhrade prehliadača: `server-a` (A1 až A3), `server-b` (D1), `server-c` (D2), `jadro-a` (B1, B2, C1), `jadro-b` (E1 až E5, F1), `jadro-c` (G1), `jadro-d` (H1, H2), `sw-a` (S1 až S4).

A2 a A3 dopadli dobre: 45 upozornení v tom istom čase a pomalá služba budík nezacyklia (dve zvonenia).
