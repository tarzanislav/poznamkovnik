# 0009 – Pripomienky a Strážca termínov

- Stav: návrh koordinátora 23. 12. 2026. Vlastník o 12:08 schválil všetky ďalšie moduly po poradí; tento je prvý. Časť B prešla nezávislou kontrolou 23. 12. a je podľa nej prepracovaná.
- Dáta a rozhranie sú hotové od začiatku: 0001 §5 (M7), `rozhranie.ts` (`Pripomienka`, `Termin`, `PridelitelnaKolekcia`). Tu je len to, čo v nich nie je: ako sa upozornenie dostane k človeku a ako modul vojde do aplikácie.

## Zásada

**Aplikácia nikdy nesľúbi upozornenie, ktoré nevie doručiť.** Pri prvej pripomienke jednou vetou povie, čo na tomto zariadení príde aj so zavretou aplikáciou a čo nie. Server sa nedozvie, čo sa pripomína.

## A. Čo sa ráta v zariadení (jadro)

1. **Jediná čistá funkcia `planUpozorneni(teraz, záznamy, nastavenia)`** vráti zoznam `{ kluc, kedy, druh, uroven, záznam }` na najbližších 14 dní. Nič iné upozornenia neplánuje; Android, web aj otvorená aplikácia berú to isté. `kluc` = Id záznamu, výskyt a predstih, preto sa jeden výskyt na zariadení ukáže najviac raz.
2. **Pre koho:** pridelené mne, moje bez „Komu“ a spoločné bez „Komu“. Pridelené niekomu inému nie.
3. **Opakovanie:** podmnožina RRULE z plánu. Ráta sa v miestnom čase, nie pripočítavaním hodín: „každý deň o 7:00“ je o 7:00 aj po zmene času; 2:30 v noci prechodu na letný čas je o 3:00; 31. deň v kratšom mesiaci sa vynechá podľa RFC 5545, „posledný deň“ je `BYMONTHDAY=-1`.
4. **Tiché hodiny:** čo v nich vychádza, príde naraz po ich konci ako jeden súhrn. Po dlhšom vypnutí jeden súhrn „Zmeškané“, nie desiatky okien.
5. **Čo zaznelo, sa nesynchronizuje** (0001 §6). Vybavené a odložené áno, takže po potvrdení na mobile zmizne upozornenie aj na počítači.
6. **Strážca** používa ten istý plán: predstih podľa kategórie, po 72 hodinách bez odozvy výraznejšie, od 3 dní pred termínom denne o 8:00, po termíne najviac 7 dní.

## B. Ako sa upozornenie doručí

Prepracované 23. 12. 2026 podľa nezávislej kontroly (docs/kontroly/2026-12-23-start-a-upozornenia.md); v zátvorke je číslo nálezu, ktorý bod zatvára.

| Kde | Ako | Bez internetu | Zavretá aplikácia |
| --- | --- | --- | --- |
| otvorená aplikácia | sama, nenápadným pruhom hore; nikdy neprekryje rozpísaný text | áno | – |
| web a iPhone (z plochy) | Web Push cez náš server | nie | áno, len čo server potvrdí |
| Android (APK) | budík priamo v telefóne, naplánovaný dopredu | áno | áno, čo telefón už pozná |
| spoločný tablet, bez povolenia | pruh, po otvorení „Zmeškané“, ponuka do kalendára (`.ics`) | – | nie |

### B1. Web Push bez prezradenia obsahu

1. **Balík vyrobí a zašifruje zariadenie samo** (RFC 8291 cez WebCrypto), dopredu, pre každý výskyt zvlášť, s vlastnou soľou a jednorazovým kľúčom. Čistý text je vždy doplnený na 1 024 B, balík má vždy 1 126 B; inú dĺžku server odmietne (U4). Obsah je v tvare deklaratívneho Web Push (`"web_push": 8030`), takže ho iPhone ukáže, aj keď pomocný skript zlyhá.
2. **Server nemá žiadny kľúč** (U7). Každé zariadenie má vlastný kľúč VAPID a ku každému balíku priloží vopred podpísaný lístok (`exp` = čas + 12 h, kontakt = adresa stránky). Strata ani sťahovanie servera odbery nezruší.
3. **Server dostane len adresu odberu, čas, balík a lístok.** Kľúč `p256dh` a tajomstvo `auth` nikdy (U5): bez nich server ani cudzí človek upozornenie nevyrobí.
4. **Balík vie vyrobiť ktorékoľvek moje zariadenie** (U3). Odber, jeho tajomstvo a kľúč VAPID sú v šifrovanom dokumente účtu pri zázname zariadenia (`odber`: adresa, kľúče, jazyk, „neukazovať text“, od kedy). Pripomienka napísaná na počítači tak zazvoní na zavretom telefóne a vybavená prestane. Keď zo svojho účtu odpojím zariadenie, ostatné si pri najbližšom otvorení odber vymenia, lebo to odpojené ich tajomstvá pozná.
5. **Úloha od iného člena** na zavretom telefóne zazvoní, až keď ho jeho majiteľ otvorí. Zdieľať odbery v rodine by to vyriešilo, ale každý by mohol zvoniť každému. Neurobí sa to bez rozhodnutia vlastníka; aplikácia to pri „Komu“ povie jednou vetou.

**Kedy a čo sa posiela.** `budiky { zariadenie, adresa, ostavaju: [id…], nove: [{ id, kedy, balik, listok }…] }`, server potvrdí `budiky_mam { zariadenie, adresa_odtlacok, id… }`; to isté pošle po prihlásení. `id` je 8 bajtov HMAC z obsahu výskytu kľúčom účtu, serveru nič nehovorí. Zariadenie pošle len rozdiel, zvyčajne jeden balík (1,4 kB). Kto zmenu urobil, pošle hneď (trieda „hneď“ a pri odchode do pozadia, U1); ostatné porovnajú `id` až po synchronizácii a po 20 s, takže dve otvorené zariadenia nerobia to isté. Rovnako sa zistí vymenený alebo zrušený odber (U9).

**Čo aplikácia povie.** „Príde aj so zavretou aplikáciou“ sa pri pripomienke ukáže až po potvrdení servera, dovtedy „Nechaj aplikáciu chvíľu otvorenú“ (U1).

**Dosah.** Najviac 40 balíkov na zariadenie a 30 dní dopredu. Keď je toho viac, posledný je „Otvor Poznámkovník, aby pripomienky chodili ďalej“ (U2). Zoznam doplní ktorékoľvek moje zariadenie pri otvorení. Lieky trikrát denne vystačia 13 dní bez jediného otvorenia na všetkých zariadeniach.

**Pomocný skript** ukáže každý prijatý balík, vždy viditeľne; opakovaný pod tou istou značkou a bez zvuku, starší než hodina ako zmeškaný. `TTL` 12 h, `Urgency: high`, `Topic` sa nepoužíva.

### B2. Server

- **Žiadny nový objekt ani väzba.** Budíky sú v súkromnom priestore účtu, kam sa zapisuje len po prihlásení: jeden riadok na zariadenie. Zápisy sa tak samy rátajú do dennej hranice priestoru aj do `RIADKY_MAX` (U6). Budík objektu sa delí s tým, ktorý priestor už má.
- **Stropy stráži server** (U6): 5 zariadení s budíkmi na účet, 40 balíkov, 30 dní, presné dĺžky, 60 zápisov budíkov za deň na účet a 20 doručení za deň na zariadenie. Nad strop odpovie kódom a aplikácia pri pripomienke povie pravdu.
- **Adresa odberu** (U11): rozobrať, žiadať `https` bez mena, hesla a portu, hostiteľ presne alebo s príponou z pevného zoznamu (Google, Mozilla, Apple, Microsoft). Volá sa rozobratá adresa, presmerovania sa nenasledujú, odpoveď služby sa klientovi nepošle.
- **Obsluha budíka** (U12) nikdy nevyhodí chybu, ďalší budík nastaví skôr, než volá službu, a pri každom prihlásení sa skontroluje. Chyba siete alebo 5xx: ešte dva pokusy po 1 a 5 minútach. 404, 410: odber a zoznam sa zmažú a zariadenie to dostane v `budiky_mam`.
- Po odpojení zariadenia a po zmazaní účtu zmiznú hneď; po 60 dňoch bez pripojenia ktoréhokoľvek zariadenia účtu tiež.
- **Rozpočet:** bežný deň 300 účtov (3 budíky, 2 zmeny) je asi 3 000 riadkov z 80 000. Zmeria sa skúškou E16 skôr, než sa to zapne.

### B3. Android

Hotové 23. 12. 2026, overené v emulátore s Androidom 15. Na skutočných telefónoch zatiaľ nie (B6).

- **Plán je v telefóne.** Po každej zmene dostane natívna časť celý nový plán naraz: čas, text alebo len „Máš pripomienku“, čo sa má otvoriť, tiché hodiny a slová v jazyku aplikácie. Uloží ho zašifrovaný ako kľúče účtu, ale vlastným kľúčom, aby sa jeho chyba účtu nedotkla. Zvoní bez internetu aj bez bežiacej aplikácie (U8). Po odhlásení a zmazaní všetkého zmizne.
- **Budík je v systéme vždy jeden,** najbližší; keď zazvoní, nastaví sa ďalší. `USE_EXACT_ALARM` (mimo Google Play sa udelí samo) a `setExactAndAllowWhileIdle`; keď presný budík nejde, nepresný a veta „môže meškať“. Po reštarte, aktualizácii, zmene hodín, pásma alebo povolenia sa určí znova.
- **Povolenie** sa pýta až ťuknutím na „Zapnúť upozornenia“ pri prvej pripomienke, a len raz. Kto odmietol, dostane jednu vetu a tlačidlo do nastavení telefónu.
- **Odložiť o hodinu** ide priamo z upozornenia. Telefón si to pamätá sám a jadro sa to dozvie pri otvorení, skôr než odovzdá nový plán.
- **Čo ešte nevie:** pripomienku zapísanú na inom zariadení oznámi, až keď sa na ňom aplikácia otvorí; veta o tom je v Nastaveniach. Ďalší krok (B4, po skúsenosti s B1): telefón si štyrikrát denne sám vyzdvihne balíky, ktoré preňho pripravilo iné moje zariadenie, tou istou správou `budiky` bez adresy.

| Vec | Rozhodnutie |
| --- | --- |
| dosah | 30 dní a najviac 150 upozornení; potom výzva „Otvor Poznámkovník“ (lieky trikrát denne vystačia celý mesiac) |
| otvorená aplikácia | upozorňuje pruhom ona a telefón mlčí; čo pruh nestihol, kým človek písal, ukáže telefón pár sekúnd po odchode z aplikácie |
| zmeškané | čo mešká viac než desať minút, príde v jednom súhrne; po reštarte v tichých hodinách až po nich. Jediná zmeškaná príde sama. |
| viac vecí v tej istej minúte | samostatné upozornenia, ale zazvoní len prvé |
| odozva | ťuknutie aj odsunutie; telefón potom sám zruší opakovania o 15 minút a o hodinu a pri termíne to po troch dňoch |
| odloženie | na celú minútu; keď by hodina skončila v tichých hodinách, tlačidlo sa neponúkne. Odložené má len názov, lebo „dnes“ by o hodinu nemuselo platiť. |
| zhasnutie | vybavená, odložená alebo zmazaná vec zmizne aj z telefónu, len čo sa o tom aplikácia dozvie; súhrn a výzva po otvorení aplikácie |
| uzamknutá obrazovka | kto v telefóne skrýva citlivý obsah, vidí len „Pripomienky“; kto v aplikácii zapol „Neukazovať, o čo ide“, toho text sa do telefónu ani neuloží |
| obmedzená práca na pozadí | aplikácia to vie zistiť a povie to; plán odovzdá aj tak |
| vynútené zastavenie | Android budíky zruší a vráti ich až otvorenie aplikácie; povie to návod |
| po zapnutí telefónu | upozornenia prídu až po prvom odomknutí, dovtedy sú údaje zamknuté aj pre nás. Úložisko bez zámku sa preto nepoužije. |
| iné časové pásmo | pripomienka s časom zvoní správne hneď; celodenné veci a tiché hodiny podľa nového pásma až po otvorení aplikácie |
| návod podľa výrobcu | cesty v nastaveniach sa bez telefónov overiť nedali, preto v ňom nie sú. Tlačidlo otvorí priamo stránku aplikácie, kde batéria je; navyše je len veta o uspávaných aplikáciách na telefónoch Samsung. |

### B5. Čo sa kto dozvie (do zásad súkromia, U10)

Server: „kedy v najbližších 30 dňoch má ktoré zariadenie dostať upozornenie, koľko ich je a adresu, na ktorú ho poslať. Čo v ňom je, nevidí.“ Google, Apple, Mozilla alebo Microsoft, podľa prehliadača: že z Poznámkovníka prišlo upozornenie a kedy. Obsah nevidia. Pri Androide (B3) sa o pripomienkach nedozvie nikto, zvoní sám telefón.

### B6. Skôr než sa to zapne

Vlastná doména musí byť rozhodnutá skôr, než upozornenia dostane rodina: odber patrí adrese stránky a po jej zmene zanikne. Na skúšobnom serveri treba overiť: prijatie vopred podpísaného lístka štyrmi službami, opakované upozornenie na iPhone, budík objektu pri vyčerpanom dennom limite, Android po reštarte aspoň na dvoch značkách telefónov.

## C. Ako modul vojde do aplikácie

1. **Lišta.** S ďalšími modulmi by sa na telefón nezmestila. Ukáže najviac štyri časti a **Viac**. Predvolene Poznámky, Nákupy, Pripomienky, Rodina; vo Viac je všetko ostatné vrátane Nastavení. Poradie si človek mení v Nastaveniach, platí pre zariadenie. Na počítači ostáva bočný panel so všetkým.
2. **Modul sa dá vypnúť** (`nastavModul`). Vypnutý nezmizne z údajov, len z lišty, a neupozorňuje.
3. **Jedna obrazovka Pripomienky**, dve časti: *Pripomienky* (Zmeškané, Dnes, Zajtra, Neskôr) a *Termíny* (Do 30 dní, Neskôr). Vybavené sú pod čiarou.
4. **Zápis jedným riadkom:** „zajtra 7:00 zobrať kostým“, „každý prvý pondelok 18:00 krúžok“. Rozpozná sa v piatich jazykoch v zariadení, nikam sa neposiela. Čo sa rozpoznalo, ukáže sa ako štítky, ktoré sa dajú ťuknutím zmeniť; nikdy sa neuloží niečo, čo človek nevidel.
5. **Komu:** ten, komu to patrí, vidí „Beriem“ a „Hotovo“; kto pridelil, vidí, či to druhý videl.
6. Pripomienka sa dá pridať aj z poznámky a zo zoznamu a otvorí ich.

## D. Postup

| Krok | Kto | Kedy |
| --- | --- | --- |
| 1. jadro: kolekcie, opakovanie, sviatky, plán upozornení, Strážca, `.ics`, náhrada pre obrazovky | PRIPOMIENKY-JADRO (Extra) | prvé |
| 2. obrazovky, lišta s Viac, zápis jedným riadkom, upozornenia v otvorenej aplikácii | PRIPOMIENKY-OBRAZOVKY (High) | súbežne nad náhradou |
| 3a. B1 a B2: web, iPhone, server | UPOZORNENIA-WEB (Extra) | keď je krok 1 a 2 v `dalsia` |
| 3b. B3: Android | UPOZORNENIA-ANDROID (Extra) | súbežne s 3a, stačí im spoločný `jadro.upozornenia` |
| 4. nezávislá kontrola návrhu B | Fable | hotová 23. 12.; hotový kód prejde kontrolou znova |

Vývoj ide na vetve **`dalsia`**, nie na `vyvoj`. Prvá verzia sa tak vydá presne taká, aká bola skontrolovaná; `dalsia` si z nej opravy berie priebežne. Že staršia aplikácia v rodine nové záznamy prenesie a nespadne na nich, stráži test S38.

## E. Ako to ráta jadro (doplnené 23. 12. 2026)

Spresnenia, ktoré v časti A neboli. Kód je v `packages/jadro/src/pripomienky`, testy R27 až R37.

| Vec | Rozhodnutie |
| --- | --- |
| celodenná vec | ozve sa o 8:00 v pásme zariadenia, rovnako ako Strážca |
| pripomienka s časom | platí hodina pásma, v ktorom vznikla; `2:30` v noci na zimný čas je prvá z dvoch |
| „Hotovo“ pri opakovanej | posunie na prvý výskyt, ktorý ešte len bude; po dvoch týždňoch stačí ťuknúť raz |
| Strážca, prvé upozornenie (dni vopred) | poistka a doklad 60 · lekár, zubár, záruka, STK a EK 30 · veterinár, licencia a iné 14. Poistku treba vypovedať šesť týždňov vopred. |
| Strážca, ďalší termín | lekár, zubár, veterinár, STK a EK odo dňa vybavenia, ostatné od pôvodného dátumu (výročie) |
| „72 hodín bez odozvy“ | tri dni po prvom upozornení o 8:00, výraznejšie; odozva je otvorenie alebo zavretie upozornenia na tomto zariadení |
| `stupnovanie: bezne` pri pripomienke | ešte o 15 minút a o hodinu, kým človek nezareaguje; predvolene vypnuté |
| tiché hodiny | jediná vec príde po nich sama, dve a viac v súhrne; kto má ticho stále, dostane súhrn v pondelok o polnoci |
| zmeškané | čo malo zaznieť pred viac než desiatimi minútami a najviac pred 30 dňami; z opakovanej veci posledné výskyty; so súhrnom po tichých hodinách je to jeden súhrn |
| čo zmeškané nie je | upozornenie spred založenia veci a predstih spred jej poslednej úpravy |
| vypnutý modul | plán je prázdny |
| .ics | jednorazová vec ako okamih v UTC, opakovaná s pásmom opísaným v súbore; termín Strážcu ako celodenná udalosť, opakovanie „po N mesiacoch“ v ňom nie je, lebo závisí od vybavenia |

**Sviatky** jadro zatiaľ neráta: 0001 ich pri M7 nemá, žiadna obrazovka z časti C ich nepotrebuje a slovenské dni voľna sa menia zákonom takmer každý rok. Keď ich niektorá obrazovka bude potrebovať, pridajú sa ako čistá funkcia; na uložených dátach sa nič nezmení.

**Pre časť B:** doručovanie berie `jadro.upozornenia.plan` a po ukázaní volá `zaznelo(kluce)`, po ťuknutí `odozva(kluce)`. `kluc` je zároveň Id systémového upozornenia. Súhrn „Zmeškané“ má čas „teraz“ a doručovať dopredu sa nedá, vzniká až po otvorení aplikácie. Plán ráta 14 dní; pre B1 treba 30 dní a počítať ho aj pre iné moje zariadenie, teda s prázdnym `zaznelo` pre budúce výskyty.

Povinné testy: S22, R15, R16, R22 (0001), K8 pre pripomienky, S7 so vzorkou 0.1.0. Nové: 40 pravidiel opakovania na tri roky, prechod času, tiché hodiny, zmeškané, stupňovanie každej kategórie, odtlačok toho, čo o budíkoch vidí server.
