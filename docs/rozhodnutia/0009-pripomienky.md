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

- Plán (čas, text alebo len „Máš pripomienku“) sa uloží v telefóne zašifrovaný ako úschova; zvoní bez internetu aj bez spusteného WebView (U8). Prijímače na reštart, aktualizáciu aplikácie a zmenu času.
- `USE_EXACT_ALARM` (mimo Google Play sa udelí samo) a `setExactAndAllowWhileIdle`; keď presný budík nejde, nepresný a veta „môže meškať“. Povolenie na upozornenia (`POST_NOTIFICATIONS`) sa pýta pri prvej pripomienke, odmietnutie sa rešpektuje a povie sa, čo to znamená.
- V rovnakom čase jeden budík. „Zmeškané“ po zapnutí telefónu.
- Niektorí výrobcovia budíky úsporou rušia, preto aplikácia píše „nemusí prísť“ a ukáže krátky návod pre daný telefón.
- **Čo ešte nevie:** pripomienku zapísanú na inom zariadení oznámi, až keď sa na ňom aplikácia otvorí. Ďalší krok (B4, po skúsenosti s B1): telefón si štyrikrát denne sám vyzdvihne balíky, ktoré preňho pripravilo iné moje zariadenie, tou istou správou `budiky` bez adresy. Aplikácia to dovtedy pri pripomienke povie.

### B5. Čo sa kto dozvie (do zásad súkromia, U10)

Server: „kedy v najbližších 30 dňoch má ktoré zariadenie dostať upozornenie, koľko ich je a adresu, na ktorú ho poslať. Čo v ňom je, nevidí.“ Google, Apple, Mozilla alebo Microsoft, podľa prehliadača: že z Poznámkovníka prišlo upozornenie a kedy. Obsah nevidia.

### B6. Skôr než sa to zapne

Vlastná doména musí byť rozhodnutá skôr, než upozornenia dostane rodina: odber patrí adrese stránky a po jej zmene zanikne. Na skúšobnom serveri treba overiť: prijatie vopred podpísaného lístka štyrmi službami, opakované upozornenie na iPhone, budík objektu pri vyčerpanom dennom limite, Android po reštarte aspoň na dvoch značkách telefónov.

## C. Ako modul vojde do aplikácie

1. **Lišta.** S ďalšími modulmi by sa na telefón nezmestila. Ukáže najviac štyri časti a **Viac**. Predvolene Poznámky, Nákupy, Pripomienky, Rodina; vo Viac je všetko ostatné vrátane Nastavení. Poradie si človek mení v Nastaveniach, platí pre zariadenie. Na počítači ostáva bočný panel so všetkým.
2. **Modul sa dá vypnúť** (`nastavModul`). Vypnutý nezmizne z údajov, len z lišty, a neupozorňuje.
3. **Jedna obrazovka Pripomienky**, dve časti: *Pripomienky* (Zmeškané, Dnes, Zajtra, Neskôr) a *Termíny* (Do 30 dní, Neskôr). Vybavené sú pod čiarou.
4. **Zápis jedným riadkom:** „zajtra 7:00 zobrať kostým“, „každý prvý pondelok 18:00 krúžok“. Rozpozná sa v piatich jazykoch v zariadení, nikam sa neposiela. Čo sa rozpoznalo, ukáže sa ako štítky, ktoré sa dajú ťuknutím zmeniť; nikdy sa neuloží niečo, čo človek nevidel. **Na nič sa nepýta** (vlastník 23. 12. 2026): „17:00“ aj „5:00“ platí presne, pri „o piatej“ bez minút sa hodiny 1 až 6 berú ako poobede, „v stredu“ povedané v stredu je dnes, „budúci piatok“ je v ďalšom týždni, „každý druhý pondelok“ raz za dva týždne. Zápis času sa volí v Nastaveniach: 17:00 (predvolene) alebo 5:00 PM.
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
