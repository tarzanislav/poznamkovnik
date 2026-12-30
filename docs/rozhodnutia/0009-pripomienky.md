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
7. **Pravidelné platby a limity** (0013) sú v tom istom pláne ako druhy `platba` a `limit`. Limit sa hlási len v otvorenej aplikácii, do telefónu ani na server nejde.
8. **Pripomenutie nápadu** (0014) je v tom istom pláne ako druh `napad`: raz vo zvolenej chvíli, z poľa `pripomenut`. Hotový a zahodený nápad mlčí.

## B. Ako sa upozornenie doručí

Prepracované 23. 12. 2026 podľa nezávislej kontroly (docs/kontroly/2026-12-23-start-a-upozornenia.md); v zátvorke je číslo nálezu, ktorý bod zatvára. Web a server sú hotové (vetva `praca/upozornenia-web`), **server ich doručuje od prvého zverejnenia** (B6). Čo sa pri stavbe spresnilo, je priamo v bodoch; prečo, je v B7. Hotový kód prešiel ďalšou kontrolou v ten istý deň (docs/kontroly/2026-12-23-upozornenia-kod.md, nálezy K1 až K10); čo sa podľa nej opravilo, je v bodoch tiež.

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
4. **Balík vie vyrobiť ktorékoľvek moje zariadenie** (U3). Odber, jeho tajomstvo a kľúč VAPID sú v šifrovanom dokumente účtu pri zázname zariadenia (`odber`: adresa, `p256dh`, `auth`, verejný a tajný kľúč lístkov, jazyk, pásmo, adresa aplikácie, od kedy). „Neukazovať text“ je nastavenie účtu `skryt_text_upozorneni`, platí pre všetky jeho zariadenia. Pripomienka napísaná na počítači tak zazvoní na zavretom telefóne a vybavená prestane. Keď zo svojho účtu odpojím zariadenie, ostatné si pri najbližšom otvorení odber vymenia, lebo to odpojené ich tajomstvá pozná.
5. **Úloha od iného člena** na zavretom telefóne zazvoní, až keď ho jeho majiteľ otvorí. Zdieľať odbery v rodine by to vyriešilo, ale každý by mohol zvoniť každému. Neurobí sa to bez rozhodnutia vlastníka; aplikácia to pri „Komu“ povie. Z toho istého dôvodu zavretý telefón zazvoní, aj keď vec medzitým vybavil niekto iný; aj to je pri „Komu“, v Nastaveniach a v návode (K2). *Od 0022:* že mi niekto niečo pridelil, sa zavretý telefón dozvie hneď, pevnou vetou bez názvu a bez zdieľania odberov; samotná pripomienka v daný čas zazvoní stále až po otvorení aplikácie.

   **Čo by znamenalo zdieľať odbery** (nerobí sa, na rozhodnutie): adresa odberu, jeho tajomstvá a kľúč lístkov každého zariadenia by boli v dokumente rodiny. Zazvonilo by hneď a vybavené by stíchlo, lebo zoznam by zmenil ktokoľvek. Za to: (a) každý člen vrátane dieťaťa by vedel poslať na zamknutú obrazovku ostatných ľubovoľný text, aj po odchode z rodiny, kým si ostatní odber nevymenia; (b) server by musel dovoliť zapisovať budíky účtu iným účtom, čiže presunúť ich zo súkromného priestoru do rodinného, s novými stropmi na člena, a videl by, kto komu zvoní; (c) Android by z toho nemal nič, kým sa neurobí B4. Menší krok je dovoliť rodine budík len zrušiť: k spoločnej veci by zariadenie zapísalo náhodné číslo svojho budíka a server by ho na požiadanie člena zahodil. Podvrhnúť sa tým nedá nič, dá sa ním len umlčať, a rieši to práve vec vybavenú niekým iným.

**Kedy a čo sa posiela.** Jedna správa nesie zmeny všetkých mojich zariadení, najviac 40 nových balíkov: `budiky { zoznamy: [{ zariadenie, adresa, kluc, ostavaju: [id…], nove: [{ id, kedy, listok }…] }…], upozornenia: [balík…] }`; `adresa: null` zariadenie odhlási. Server potvrdí `budiky_mam { zapisov, zariadenia: [{ zariadenie, odtlacok, zruseny, dnes, budiky: [id…] }…] }`; to isté pošle po prihlásení, po každej zmene a po doručení. Server, ktorý upozornenia nedoručuje, ju nepošle nikdy, a podľa toho to aplikácia spozná. `id` je 8 bajtov HMAC z významu upozornenia (zariadenie a jeho odber, vec a jej názov, výskyt, jazyk) kľúčom účtu, serveru nič nehovorí.

Zariadenie pošle len rozdiel, zvyčajne jeden balík (1,4 kB). Kto zmenu urobil, pošle ju 1,5 s po poslednej úprave a hneď pri odchode do pozadia (U1); od dvadsiatej zmeny za deň čaká 20 s. Ostatné porovnajú `id` až po dočítaní všetkých priestorov a po 20 až 30 s, takže dve otvorené zariadenia nerobia to isté. Rovnako sa zistí vymenený alebo zrušený odber (U9). Zoznam zariadenia, ktoré server nepozná alebo bolo odpojené, server preskočí a ostatné prijme. Keď správu odmietne z iného dôvodu, zariadenie pošle hneď aspoň vlastný zoznam; keď neprejde ani ten, povie pravdu a o hodinu to skúsi znova (K1).

**Čo aplikácia povie.** „Príde, aj keď je aplikácia zavretá“ sa pri pripomienke ukáže až po potvrdení servera, dovtedy „Nechaj aplikáciu chvíľu otvorenú“ (U1). Inak povie, že príde len v otvorenej aplikácii, a prečo: nezapnuté, zakázané v prehliadači, iPhone bez plochy, prehliadač to nevie, spoločné zariadenie, server nedoručuje, šieste zariadenie, služba prehliadača odmieta, priveľa na jeden deň, priveľa zmien dnes. Na povolenie sa prehliadač opýta až po ťuknutí na „Zapnúť upozornenia“; ponúkne sa pri prvej pripomienke a dá sa odmietnuť.

**Dosah.** Najviac 39 upozornení a výzva na zariadenie, najviac 19 a výzva na deň a 23 až 29 dní dopredu. Keď je toho viac, posledný je „Otvor Poznámkovník, aby pripomienky chodili ďalej“ (U2). Koniec zoznamu je zaokrúhlený na tri dni (pri počte) alebo na týždeň (pri dĺžke), aby sa zoznam nemusel každý deň nahrávať znova. Zoznam doplní ktorékoľvek moje zariadenie pri otvorení. Lieky trikrát denne vystačia 10 až 13 dní bez jediného otvorenia na všetkých zariadeniach.

**Pomocný skript** ukáže každý prijatý balík, vždy viditeľne, a keď mu nerozumie, výzvu otvoriť aplikáciu (K8); opakovaný pod tou istou značkou a bez zvuku, starší než hodina ako zmeškaný. `TTL` 12 h, `Urgency: high`, `Topic` sa nepoužíva. Zapíše si, čo ukázal a na čo človek ťukol; aplikácia sa na to opýta pri otvorení aj pri návrate skôr, než čokoľvek ukáže sama, takže nič nezaznie druhý raz. Ťuknutie otvorí rovno pripomienku; keď ešte len ide zo servera, počká na ňu 15 s, a rozpísané okno nikdy nezahodí. Keď prehliadač odber sám vymení, skript človeka vyzve, aby aplikáciu otvoril; nový odber založí až jadro.

### B2. Server

- **Žiadny nový objekt ani väzba.** Budíky sú v súkromnom priestore účtu, kam sa zapisuje len po prihlásení: **jeden riadok na účet** (`meta`, kľúč `budiky`), nech má zariadení koľkokoľvek. Zápisy sa tak samy rátajú do dennej hranice priestoru aj do `RIADKY_MAX` (U6). Budík objektu sa delí s trvalým zmazaním, ktoré priestor už má, a vždy sa nastaví na skoršie z oboch, aj po uspaní objektu (K4).
- **Stropy stráži server** (U6): 5 zariadení s budíkmi na účet, 40 balíkov, 30 dní, presné dĺžky, 60 zápisov budíkov za deň na účet, 20 doručení za deň na zariadenie a 100 na účet; počet na účet odhlásenie zariadenia nevynuluje (K3). Nad strop odpovie kódom a aplikácia pri pripomienke povie pravdu.
- **Adresa odberu** (U11): rozobrať, žiadať `https` bez mena, hesla a portu, hostiteľ presne alebo s príponou z pevného zoznamu (Google, Mozilla, Apple, Microsoft). Volá sa rozobratá adresa, presmerovania sa nenasledujú, odpoveď služby sa klientovi nepošle.
- **Obsluha budíka** (U12) nikdy nevyhodí chybu, ďalší budík nastaví skôr, než volá službu, a pri každom prihlásení sa skontroluje. Chyba siete alebo 5xx: ešte dva pokusy po 1 a 5 minútach. 401, 403, 404, 410: odber a zoznam sa zmažú, ostane len odtlačok adresy a zariadenie si vypýta nový odber (dostane to v `budiky_mam`). Na službu sa čaká najviac 10 s a mimo radu, takže synchronizáciu nezdrží. Jedno zvonenie odovzdá najviac 40 upozornení (bezplatný plán dovolí 50 odchádzajúcich požiadaviek), zvyšok ďalšie. Upozornenie pre službu, ktorú server už nepozná, sa zahodí ako pri zrušenom odbere; keď nebolo čo odovzdať, ďalší budík je najskôr o minútu (K7).
- Po odpojení zariadenia a po zmazaní účtu zmiznú hneď; po 60 dňoch bez pripojenia ktoréhokoľvek zariadenia účtu tiež.
- **Vypínač:** premenná servera `UPOZORNENIA` (`zapnute`, inak vypnuté). Vypnutý server budíky neohlási, neprijme, nedoručí a čo mal, zahodí. Po zapnutí si zariadenia zoznamy nahrajú samy.

**Rozpočet, namerané 23. 12. 2026** skúškou E16 v miestnom workerd (na účet a deň, aj so zápisom budíka objektu):

| Deň jedného účtu | Riadkov | Zvonení | Odchádzajúcich | 300 takých účtov |
| --- | --- | --- | --- | --- |
| bežný: 1 zariadenie, 3 upozornenia, 2 zmeny | 8 | 3 | 3 | 2 400 riadkov (3 % z 80 000), 900 zvonení |
| veľa: 2 zariadenia, 10 rôznych časov, 6 zmien | 26 | 10 | 20 | 7 800 riadkov (10 %), 3 000 zvonení |
| najhorší, aký stropy dovolia: 5 zariadení, 100 rôznych časov, 58 zmien | 257 | 100 | 100 | 77 100 riadkov, 30 000 zvonení |

Najhorší deň všetkých naraz by rozpočet minul, preto ho stráži denný podiel priestoru a `RIADKY_MAX` ako pri poznámkach; nad ním server odpovie `preplnene` a aplikácia povie pravdu. Každé zvonenie stojí dva riadky: nový stav účtu a ďalší budík.

### B3. Android

Hotové 23. 12. 2026, overené v emulátore s Androidom 15. Na skutočných telefónoch zatiaľ nie (B6).

- **Plán je v telefóne.** Po každej zmene dostane natívna časť celý nový plán naraz: čas, text alebo len „Máš pripomienku“, čo sa má otvoriť, tiché hodiny a slová v jazyku aplikácie. Uloží ho zašifrovaný ako kľúče účtu, ale vlastným kľúčom, aby sa jeho chyba účtu nedotkla. Zvoní bez internetu aj bez bežiacej aplikácie (U8). Po odhlásení a zmazaní všetkého zmizne.
- **Budík je v systéme vždy jeden,** najbližší; keď zazvoní, nastaví sa ďalší. `USE_EXACT_ALARM` (mimo Google Play sa udelí samo) a `setExactAndAllowWhileIdle`; keď presný budík nejde, nepresný a veta „môže meškať“. Po reštarte, aktualizácii, zmene hodín, pásma alebo povolenia sa určí znova.
- **Povolenie** sa pýta až ťuknutím na „Zapnúť upozornenia“ pri prvej pripomienke, a len raz. Kto odmietol, dostane jednu vetu a tlačidlo do nastavení telefónu.
- **Odložiť o hodinu** ide priamo z upozornenia. Telefón si to pamätá sám a jadro sa to dozvie pri otvorení, skôr než odovzdá nový plán.
- **Čo ešte nevie:** pripomienku zapísanú na inom zariadení oznámi, až keď sa na ňom aplikácia otvorí, a vybavená inde dovtedy zazvoní; vety o tom sú v Nastaveniach. Ďalší krok (B4, po skúsenosti s B1): telefón si štyrikrát denne sám vyzdvihne balíky, ktoré preňho pripravilo iné moje zariadenie, tou istou správou `budiky` bez adresy.

| Vec | Rozhodnutie |
| --- | --- |
| dosah | 30 dní a najviac 150 upozornení; potom výzva „Otvor Poznámkovník“ (lieky trikrát denne vystačia celý mesiac) |
| otvorená aplikácia | upozorňuje pruhom ona a telefón mlčí; čo pruh nestihol, kým človek písal, ukáže telefón pár sekúnd po odchode z aplikácie |
| zmeškané | čo mešká viac než desať minút, príde v jednom súhrne; po reštarte v tichých hodinách až po nich. Jediná zmeškaná príde sama. |
| viac vecí v tej istej minúte | samostatné upozornenia, ale zazvoní len prvé |
| odozva | ťuknutie aj odsunutie; telefón potom sám zruší opakovania o 15 minút a o hodinu a pri termíne to po troch dňoch |
| odloženie | na celú minútu; keď by hodina skončila v tichých hodinách, tlačidlo sa neponúkne. Odložené má len názov, lebo „dnes“ by o hodinu nemuselo platiť. |
| jazyk a zápis času | „Dnes 17:00“ aj „Dnes 5:00 PM“ skladá aplikácia tou istou funkciou ako inde, telefón text len ukáže. Po zmene jazyka alebo zápisu času dostane nové texty najneskôr pri odchode z aplikácie. Malý čas v hlavičke upozornenia píše Android podľa nastavenia telefónu, ten meniť nevieme. |
| zhasnutie | vybavená, odložená alebo zmazaná vec zmizne aj z telefónu, len čo sa o tom aplikácia dozvie; súhrn a výzva po otvorení aplikácie |
| plán sa nedá prečítať | úschova telefónu zlyhala päťkrát po sebe, súbor je poškodený alebo má tvar, ktorému verzia nerozumie: telefón ukáže pevnú vetu „Otvor Poznámkovník, aby pripomienky chodili ďalej.“ v jazyku telefónu a aplikácia mu po otvorení odovzdá nový plán (K9) |
| uzamknutá obrazovka | kto v telefóne skrýva citlivý obsah, vidí len „Pripomienky“; kto v aplikácii zapol „Neukazovať, o čo ide“, toho text sa do telefónu ani neuloží |
| obmedzená práca na pozadí | aplikácia to vie zistiť a povie to; plán odovzdá aj tak |
| vynútené zastavenie | Android budíky zruší a vráti ich až otvorenie aplikácie; povie to návod |
| po zapnutí telefónu | upozornenia prídu až po prvom odomknutí, dovtedy sú údaje zamknuté aj pre nás. Úložisko bez zámku sa preto nepoužije. |
| iné časové pásmo | pripomienka s časom zvoní správne hneď; celodenné veci a tiché hodiny podľa nového pásma až po otvorení aplikácie |
| návod podľa výrobcu | cesty v nastaveniach sa bez telefónov overiť nedali, preto v ňom nie sú. Tlačidlo otvorí priamo stránku aplikácie, kde batéria je; navyše je len veta o uspávaných aplikáciách na telefónoch Samsung. |

### B5. Čo sa kto dozvie (do zásad súkromia, U10)

Server: „kedy v najbližších 30 dňoch má ktoré zariadenie dostať upozornenie, koľko ich je a adresu, na ktorú ho poslať. Čo v ňom je, nevidí.“ Google, Apple, Mozilla alebo Microsoft, podľa prehliadača: že z Poznámkovníka prišlo upozornenie a kedy. Obsah nevidia. Pri Androide (B3) sa o pripomienkach nedozvie nikto, zvoní sám telefón.

Vety na stránke Súkromie:

| | „Server vidí“ (nový bod) | „Kde to je“ (na koniec odseku) | „Ako dlho“ (nový bod) |
| --- | --- | --- | --- |
| sk | keď si zapneš upozornenia do zavretej aplikácie: kedy v najbližších 30 dňoch má ktoré tvoje zariadenie upozorniť, koľko tých upozornení je a adresu, na ktorú ich poslať. Čo v nich je, nevidí, | Upozornenie do zavretej aplikácie doručí výrobca tvojho prehliadača: Google, Apple, Mozilla alebo Microsoft. Vidí, že z Poznámkovníka prišlo a kedy. Text je zašifrovaný a otvorí ho len tvoje zariadenie. | Pripravené upozornenie je na serveri, kým sa nedoručí alebo kým pripomienku nevybavíš. Keď upozornenia vypneš, zariadenie odpojíš alebo účet zmažeš, server adresu hneď zabudne. Ak sa 60 dní nepripojí žiadne tvoje zariadenie, zabudne ju tiež. |
| cs | když si zapneš upozornění do zavřené aplikace: kdy v nejbližších 30 dnech má které tvoje zařízení upozornit, kolik těch upozornění je a adresu, na kterou je poslat. Co v nich je, nevidí, | Upozornění do zavřené aplikace doručí výrobce tvého prohlížeče: Google, Apple, Mozilla nebo Microsoft. Vidí, že z Poznámkovníku přišlo a kdy. Text je zašifrovaný a otevře ho jen tvoje zařízení. | Připravené upozornění je na serveru, dokud se nedoručí nebo dokud připomínku nevyřídíš. Když upozornění vypneš, zařízení odpojíš nebo účet smažeš, server adresu hned zapomene. Pokud se 60 dní nepřipojí žádné tvoje zařízení, zapomene ji taky. |
| en | if you turn on alerts for when the app is closed: when in the next 30 days each of your devices should alert you, how many alerts there are and the address to send them to. It can’t see what they say, | An alert to the closed app is delivered by the maker of your browser: Google, Apple, Mozilla or Microsoft. They see that something came from Poznámkovník and when. The text is encrypted and only your device can open it. | A prepared alert stays on the server until it is delivered or until you complete the reminder. When you turn alerts off, disconnect the device or delete your account, the server forgets the address right away. If none of your devices connects for 60 days, it forgets it too. |
| de | wenn du Mitteilungen für die geschlossene App einschaltest: wann in den nächsten 30 Tagen welches deiner Geräte dich erinnern soll, wie viele Mitteilungen das sind und die Adresse, an die sie gehen. Was darin steht, sieht er nicht, | Eine Mitteilung an die geschlossene App stellt der Hersteller deines Browsers zu: Google, Apple, Mozilla oder Microsoft. Er sieht, dass etwas von Poznámkovník kam und wann. Der Text ist verschlüsselt und nur dein Gerät kann ihn öffnen. | Eine vorbereitete Mitteilung bleibt auf dem Server, bis sie zugestellt ist oder bis du die Erinnerung erledigst. Wenn du Mitteilungen ausschaltest, das Gerät trennst oder das Konto löschst, vergisst der Server die Adresse sofort. Verbindet sich 60 Tage lang keines deiner Geräte, vergisst er sie auch. |
| ru | если ты включишь уведомления для закрытого приложения: когда в ближайшие 30 дней какое твоё устройство должно напомнить, сколько таких уведомлений и адрес, на который их отправить. Что в них написано, он не видит, | Уведомление в закрытое приложение доставляет производитель твоего браузера: Google, Apple, Mozilla или Microsoft. Он видит, что из Poznámkovník что-то пришло и когда. Текст зашифрован, и открыть его может только твоё устройство. | Подготовленное уведомление лежит на сервере, пока его не доставят или пока ты не выполнишь напоминание. Если ты выключишь уведомления, отключишь устройство или удалишь аккаунт, сервер сразу забудет адрес. Если 60 дней не подключится ни одно твоё устройство, он тоже его забудет. |

### B6. Zapnuté od prvého zverejnenia

Vlastník 29. 12. 2026 súhlasil, aby sa pripomienky pri zavretej aplikácii dokončili pred prvými ľuďmi. Doména je rozhodnutá, takže odbery nezaniknú. `UPOZORNENIA` je `zapnute` v oboch konfiguráciách a vety z B5 sú na stránke Súkromie.

**Overené 29. 12. 2026 so skutočnými službami** (beh 52483067864 a 52483975210 na stroji GitHubu, server v miestnom workerd): aplikácia zapísala pripomienku, zavrela sa a server ju v pravý čas odovzdal.

| Prehliadač | Služba | Čo sa stalo |
| --- | --- | --- |
| Chrome | `fcm.googleapis.com` | 201, upozornenie sa ukázalo |
| Edge | `wns2-….notify.windows.com` | 201, upozornenie sa ukázalo |
| Firefox | `updates.push.services.mozilla.com` | 201, upozornenie sa ukázalo |
| iPhone | `web.push.apple.com` | náš lístok prijal: na vymyslenú adresu odpovie `BadWebPushToken`, na pokazený lístok `BadJwtToken`, na starý `ExpiredProviderToken` |

Kedy bol lístok podpísaný, v ňom nie je, služba teda nespozná, že vznikol o týždne skôr. Dôležitý je len čas platnosti a ten je vždy do 12 hodín od odovzdania.

**Ostáva na skutočných zariadeniach a v Cloudflare:**

1. iPhone z plochy: upozornenie do zavretej aplikácie, opakované bez druhého zvonenia, „Zmeškané“ a ťuknutie na pripomienku (docs/prevadzka/skuska-iphone.md). Kým to neprejde, kamarátom s iPhonom to nesľubujeme.
2. Android: webová aplikácia so zavretým Chrome a zamknutým telefónom (docs/prevadzka/skuska-vlastnik.md).
3. Budík objektu pri vyčerpanom dennom limite: zazvoní po polnoci alebo pri najbližšom prihlásení.
4. Cloudflare pridáva k odchádzajúcej požiadavke hlavičku `cf-worker` s doménou. Služba prehliadača tak vidí, z ktorého servera to prišlo, nič viac.
5. `jmt17.google.com` je v zozname navyše, nevideli sme ho.
6. APK po reštarte aspoň na dvoch značkách telefónov (B3).

**Vypnúť** sa dá hneď v paneli Cloudflare (Variables, `UPOZORNENIA` na `vypnute`), aplikácia to do minúty po najbližšom pripojení povie. Ďalšie nasadenie hodnotu vráti na tú z repozitára.

### B7. Prečo sa niečo urobilo inak, než bolo v návrhu

| Vec | Dôvod |
| --- | --- |
| jeden riadok na účet, nie na zariadenie | doručenie na päť zariadení naraz stojí jeden zápis; celý stav má najviac asi 370 kB |
| správa nesie aj verejný kľúč lístkov | služba ho žiada v hlavičke `k=`, server ho inak nemá odkiaľ vziať |
| pole `odozvy` pri zariadení v dokumente účtu | keď človek zareaguje na telefóne, počítač mu nesmie znova nachystať „ešte raz“ (stupňovanie, Strážca). Zapisuje sa len odozva, od ktorej ďalšie upozornenie závisí, bežná pripomienka nič nestojí |
| `id` z významu, nie z hotového textu | dve zariadenia s rôznou verziou aplikácie by si zoznam prepisovali dookola. Navyše platí: cudzí zoznam, ktorý som už raz nahral a u mňa sa nič nezmenilo, neprepíšem; posledné slovo má zariadenie, ktorému patrí |
| zápis času (17:00 alebo 5:00 PM) v upozornení | je taký, aký má zariadenie, ktoré balík vyrobilo; voľba patrí zariadeniu a ostatné ju nepoznajú. Po jej zmene ostanú už pripravené upozornenia v starom zápise, nové sú v novom. Čas je správny vždy, preto sa kvôli tomu zoznam znova nenahráva |
| 401 a 403 sa berú ako zrušený odber | lístok, ktorý služba odmietla raz, neprijme ani nabudúce; nový odber má nový kľúč. Po dvoch zrušeniach bez jediného doručenia to aplikácia prizná |
| nedočítaný priestor zastaví vlastnú zmenu na 20 s a cudziu na 5 min | priestor bez kľúča by inak navždy zastavil pripomienky zo všetkých ostatných |
| server neruší, čo nesie iná verzia | neznáme pole v zázname zariadenia ostáva, staršia aplikácia aj server neznámu správu preskočia (0002 §7) |
| zrušenie odberu pri odchode účtu zo zariadenia robí prehliadač | zariadenie sa už pripojiť nemusí; server adresu zabudne, keď služba odpovie 404 alebo 410 |
| ďalší budík sa nastaví pred volaním služby | keď objekt uprostred skončí, upozornenie doručí ten nasledujúci. Dvojité doručenie je neškodné: tá istá značka, bez zvuku |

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
| čo zmeškané nie je | upozornenie spred založenia veci a predstih, ktorý prešiel skôr, než som dátum, opakovanie alebo predstih sám zmenil alebo než vec posunulo „Hotovo“. Oprava názvu ani zmena od iného člena moje upozornenie nezahodí: neviem o nej (K6). |
| vec pridelená neskoro | z upozornení vopred, ktoré prešli skôr, než mi ju niekto pridelil, príde posledné hneď po pridelení; pri opakovanej len za najbližší výskyt, Strážca sa po troch dňoch ozve znova |
| dve „Hotovo“ v iný deň | platí neskorší výskyt (0001 M7, `posunute_na`), pri pripomienke aj pri termíne (K5) |
| dátum z verzie 0.1.x po „Hotovo“ v novšej | platí ten zo staršej verzie, aj keď je skorší. Keď v rodine so zmiešanými verziami dvaja ťuknú „Hotovo“ v iný deň naraz a navrch má staršia, vec sa ozve ešte raz: radšej navyše než neskoro. |
| „každý rok“ pri 29. 2. | ukladá sa ako posledný deň februára, v nepriestupnom roku je teda 28. 2. Jadro samo ostáva pri RFC 5545, kde by to bolo raz za štyri roky (K10). |
| vypnutý modul | plán je prázdny |
| .ics | jednorazová vec ako okamih v UTC, opakovaná s pásmom opísaným v súbore; termín Strážcu ako celodenná udalosť, opakovanie „po N mesiacoch“ v ňom nie je, lebo závisí od vybavenia |

**Sviatky** jadro zatiaľ neráta: 0001 ich pri M7 nemá, žiadna obrazovka z časti C ich nepotrebuje a slovenské dni voľna sa menia zákonom takmer každý rok. Keď ich niektorá obrazovka bude potrebovať, pridajú sa ako čistá funkcia; na uložených dátach sa nič nezmení.

**Pre časť B:** doručovanie berie `jadro.upozornenia.plan` a po ukázaní volá `zaznelo(kluce)`, po ťuknutí `odozva(kluce)`. `kluc` je zároveň Id systémového upozornenia. Súhrn „Zmeškané“ má čas „teraz“ a doručovať dopredu sa nedá, vzniká až po otvorení aplikácie. Plán ráta 14 dní; pre B1 treba 30 dní a počítať ho aj pre iné moje zariadenie, teda s prázdnym `zaznelo` pre budúce výskyty.

Povinné testy: S22, R15, R16, R22 (0001), K8 pre pripomienky, S7 so vzorkou 0.1.0. Nové: 40 pravidiel opakovania na tri roky, prechod času, tiché hodiny, zmeškané, stupňovanie každej kategórie, odtlačok toho, čo o budíkoch vidí server.
