# 0025 – Nástenka: spoločné miesto pre rodinu a pre triedu

- Stav: nápad vlastníka z 31. 12. 2026, hotová vo vetve verzie 0.5.0. Vlastník videl kresbu a 31. 12. schválil dokončenie. Fotka ako kartička je hotová vo vetve verzie 0.6.0 (možnosť 1 nižšie).
- **Povedal vlastník:** Nástenka je samostatná časť aplikácie. Lístky na ploche Windows ostávajú, ako sú ([0023](0023-listok-na-ploche.md), [0024](0024-dlazdice-na-listku.md)); 2. 1. 2027 to zmenil, na plochu ide čokoľvek ([0033](0033-cokolvek-na-nastenku-a-plochu.md)).
- **Povedal vlastník:** má byť aj súhrnom toho, čo si rodina zdieľa. Nákupný zoznam sa zdieľa samostatne ako doteraz, ale dá sa pridať aj na Nástenku. Má slúžiť aj žiakom na projektore alebo interaktívnej tabuli cez notebook.

## Čo na nej je

1. **Odkaz** na stránku. Ťuknutím sa otvorí v prehliadači, na tabuli sa ukáže ako veľký QR kód. Pravidlá pre adresy sú z 0024.
2. **Kód:** QR (Wi-Fi, vstupenka) alebo čiarový (karta do obchodu; EAN-13, EAN-8, Code 128). Uložený je text kódu, nie obrázok; kód sa z neho nakreslí znova. Text QR kódu sa na obrazovke nevypisuje, lebo v kóde Wi-Fi je aj heslo.
3. **Oznam:** krátky text, prvý riadok je veľký.
4. **Pripnutá vec z aplikácie:** nákupný zoznam, poznámka, pripomienka, recept, jedálniček alebo dôležitý deň. Kartička je **odkaz na tú istú vec, nie kópia**: zmena na jednom mieste je hneď aj na druhom a odškrtnúť sa dá priamo na nej. Odobratie kartičky vec nezmaže.
   - **Jedálniček** ukáže dnešok a dva ďalšie dni, na celej obrazovke týždeň. Recept, ktorý nevidí celá rodina, má na spoločnej nástenke názov, aký má v jedálničku.
   - **Dôležitý deň** ukáže názov, deň a „o 5 dní“, vek nie. Pripína sa človek (na kartičke je jeho najbližší sviatok) alebo príležitosť.
5. **Fotka:** „Pridať na nástenku → Fotka“, odfotiť alebo vybrať, názov nemusí byť. Vznikne bežná poznámka s fotkou a pripne sa; podrobnosti sú v časti „Fotka ako kartička“.
6. **Pochvala** pre jedného člena rodiny, len na Spoločnej; podrobnosti sú v časti „Pochvala“.
7. **Výzva:** malé dobrodružstvo na 7 až 14 úloh, za každú nálepka; podrobnosti sú v časti „Výzvy“.
8. **Časť aplikácie:** hra, rada, kategória receptov alebo celá časť, ťuknutím sa otvorí ([0033](0033-cokolvek-na-nastenku-a-plochu.md)).

Každá má symbol a farbu ako na lístku a môže mať posledný deň, po ktorom sa presunie medzi skončené. Čo z textu bude, rozozná aplikácia sama a dá sa to jedným ťuknutím zmeniť. Pod názvom odkazu je vždy vidno koniec skutočnej domény, lebo ten hovorí, komu stránka patrí.

## Moja a Spoločná

- Prepínač **Moja – Spoločná**. Každá je v dokumente svojho priestoru (0001 §5, M16), takže o tom, kto ju prečíta, rozhoduje šifrovanie, nie obrazovka.
- Na Spoločnú sa z aplikácie pripne len to, čo vidí celá rodina. Pripnutie nikdy nič neodomkne: kartička nesie len druh a Id. Čo vidia iba dospelí, sa ponukou pri veci pripne na moju nástenku.
- Na mojej môžu byť aj rodinné veci (`vec_kde`).
- Dôležité dni má každý len pre seba, preto sa dajú pripnúť iba na moju nástenku. Na spoločnej sa neukážu, ani keby ich tam zapísala upravená aplikácia.
- Vec, ktorú medzitým niekto nechal len dospelým, na Spoločnej už neukáže nikomu, ani dospelým: na tabuli by ju videli aj deti.
- Zmazaná nástenka aj odobraná kartička sú 30 dní v koši.
- Rozdiel oproti Prehľadu: Prehľad skladá aplikácia sama a každý má svoj. Na Nástenke je len to, čo tam niekto dal, a vidia to všetci rovnako.
- Učiteľ si spraví viac násteniek, napríklad jednu na každú triedu.

## Ukázať na tabuli

Tlačidlo sa od 0.7.1 volá **Premietať**; striedanie kartičiek, otvorenie aktivity z tabule a televízor sú v [0033](0033-cokolvek-na-nastenku-a-plochu.md).

- Celá nástenka: veľké kartičky na celú obrazovku; čím ich je menej, tým sú väčšie. Alebo jedna kartička s veľkým QR kódom. Žiak nepotrebuje účet ani aplikáciu.
- **Premieta sa len vybraná nástenka.** Ponuka, oznámenia, hlásenia, rýchly zápis a ostatné časti sú pri premietaní vypnuté, pripomienky počkajú na koniec. Pri Spoločnej sa aplikácia najprv opýta. Keď premietaná nástenka alebo kartička medzitým zmizne, premietanie sa skončí; náhradná sa neukáže nikdy.
- Neskryjú sa oznámenia systému, vo Windows ani tie, ktorými zvoní Poznámkovník. Windows ich pri zobrazení na celú obrazovku stíši sám, ak to má človek zapnuté.
- Obrazovka pri premietaní nezhasne, ak to prehliadač dovolí. Šípky prepínajú kartičky, Esc sa vracia.
- **Odpočet:** ťuknutím na hodiny si učiteľ vyberie 1, 3, 5, 10, 15 alebo iný počet minút (najviac 180, dá sa aj „1,5“). Veľký čas ostáva hore aj pri posúvaní a prepínaní kartičiek, dá sa zastaviť a zrušiť. Na konci zmení farbu, napíše „Čas vypršal“ a trikrát pípne. Ráta sa z hodín zariadenia, nie z tikov, preto sedí aj po uspaní okna. Nikam sa neukladá ani neposiela a s premietaním sa skončí.

## Zdieľanie z iných aplikácií

Čokoľvek (odkaz, text, fotka, snímka obrazovky, QR či čiarový kód) sa dostane do aplikácie na dve ťuknutia a bez písania (zadanie vlastníka z 31. 12. 2026).

| Kde | Ako |
| --- | --- |
| aplikácia pre Android | „Zdieľať → Poznámkovník“: text aj obrázky |
| web pridaný na plochu v Androide | to isté, `share_target` v manifeste, `POST /zdielat` |
| iPhone | iOS zdieľanie webovým aplikáciám nedovoľuje: Kopírovať a v Poznámkovníku „Vložiť skopírované“, alebo „Odfotiť“ |
| počítač | Ctrl + V kdekoľvek mimo poľa, alebo pretiahnuť myšou do okna |

### Kam to dáme?

- Je to **okno rýchleho zápisu, nie druhé okno**: keď niečo príde zvonku, namiesto poľa ukáže malý náhľad a veľké dlaždice (`app/src/kostra/pridat`). Písaný text má naďalej pole a štítky (0014).
- **Ťuknutie na dlaždicu hneď uloží.** Oznam má Vrátiť a Upraviť. Názov sa nepýta, dá sa doplniť cez Upraviť.
- Pod každou dlaždicou je, kto to uvidí, lebo druhá otázka už nepríde. Pripomienka vopred ukáže, kedy sa ozve: deň z textu, inak zajtra o 9:00.
- Ponúka sa len to, čo pri danom druhu dáva zmysel, a len zapnuté časti. Prvá a zvýraznená je pri odkaze, kóde a fotke Nástenka, pri zozname po riadkoch Nákup, pri celom recepte Recept, inak to, čo navrhne `kamPatri`.
- Kto sa pozerá na nástenku, už povedal, kam: vložené, odfotené aj pretiahnuté ide rovno na ňu. Len keď je na obrázku kód, okno sa opýta, čo z toho chce.
- Zavreté okno neuloží nič a oznam ponúkne „Vybrať znova“. Predtým zo zdieľaného textu vznikla poznámka; odvtedy, čo sa ukladá ťuknutím, by zavretie bez výberu vyrábalo veci, ktoré nikto nechcel. „Upraviť text“ prenesie text do poľa rýchleho zápisu, kde sú aj ostatné ciele.
- Odkaz a dlhší text pri Pripomienke ostanú v poznámke, na ktorú pripomienka ukazuje. Recept z odkazu má len názov a adresu, stránka sa nesťahuje.

### Kód na obrázku

- Číta sa v zariadení: tým, čo má prehliadač v sebe (`BarcodeDetector`, aj čiarové kódy), inak knižnicou `qr`, ktorá v projekte už je (len QR). Prvý v ponuke je odkaz s doménou alebo kód, fotka je za nimi. Viac kódov je zoradených zhora, najviac päť.
- **Aplikácia odkaz z kódu nikdy sama neotvorí.** Platia preň pravidlá z 0024; čo cez ne neprejde, je obyčajný kód s textom.
- Merané na vyrobených snímkach 1 080 × 2 400: bežný kód s 250 bodmi sa prečíta z celej snímky za desiatky milisekúnd. Hustý (97 znakov) alebo menší (130 bodov) až po dvojnásobnom zväčšení, preto druhý prechod po pásoch. Celé hľadanie má strop 2,5 sekundy; potom sa ponúkne fotka.

### Bezpečnosť a súkromie

- `POST /zdielat` prevezme pomocný skript v zariadení (`app/zostavenie/sw.js`), text a obrázky si odloží, otvorí aplikáciu a tá si ich raz vyzdvihne (správy `zdielane` a `zdielane-fotky`). Na server nejde nič. Nevyzdvihnuté sa zahodí pri ďalšom otvorení a po desiatich minútach už neplatí.
- Stropy: text 20 000 znakov, 6 obrázkov po 20 MB (pridať sa dá 5, šiesty je na to, aby sa človek dozvedel, že zvyšok sa nepridal). Priveľký obrázok príde prázdny a aplikácia povie, že sa neotvoril. Rovnaké stropy obrázkov má obal pre Android.
- Preto `POST` a nie `GET`: pri `GET` by bol text v adrese a ostal by v záznamoch cestou. Aplikácia na ploche skript vždy má; keby ho prehliadač zmazal, odíde obsah zašifrovaným spojením na server so stránkou, ten ho odmietne a nikam nezapíše.
- Rovnakú požiadavku môže poslať aj cudzia stránka. Výsledkom je len otvorené okno, uložiť to musí človek sám.
- Verzia 0.5.0 s novým manifestom obrázok prehliadne a otvorí sa; text prijme ako doteraz.
- Schránka sa číta **len po ťuknutí** na „Vložiť skopírované“. Text má prednosť pred obrázkom (tabuľka má v schránke oboje), HTML sa nečíta nikdy. Keď to prehliadač nedovolí, okno povie, ako vložiť ručne, a pripraví pole.
- Vkladanie do polí sa nezmenilo. V otvorenej poznámke a v recepte ide vložená a pretiahnutá fotka ako doteraz do nich.

### Priame ciele v ponuke zdieľania (zatiaľ nie)

„Nástenka“ a „Nákup“ ako samostatné ikony v ponuke zdieľania Androidu by ušetrili druhé ťuknutie. Bez novej závislosti to ide (dynamické skratky s kategóriou a `share-target` v `res/xml`, Android 10 a novší), treba však: skratky zakladať a rušiť podľa zapnutých častí, jazyka a rodiny, ikony, nový údaj `kam` v zdieľanom a odpoveď na to, čo robiť s textom, ktorý na nákup nie je. Či a kde ich telefón ukáže, rozhoduje systém podľa používania, a bez skutočných telefónov sa to overiť nedá. Preto až po skúške terajšieho riešenia v telefóne.

## Lístok na ploche

Nástenka sa dá prilepiť na plochu Windows ako lístok (druh `nastenka`). Čo niekto pošle z telefónu, je na ňom o chvíľu. Lístok s poznámkou a jej odkazmi a súbormi sa tým nemení.

## Súkromie

- Server vidí ďalšiu obálku, nič viac: ani adresu, ani text kódu, ani názov.
- Aplikácia stránky z odkazov nikdy sama neotvára, nesťahuje ich názvy ani logá.

## Neskôr alebo vôbec

- Skupiny mimo rodiny (kamaráti, kolegovia): účet je dnes najviac v jednej rodine (0001), je to zásah do šifrovania.
- Samostatná aplikácia pre Android TV; dovtedy obraz z telefónu alebo počítača (0033).
- Prenos dokumentov PDF, Word a Excel: vlastník ho zatiaľ nechce.

## Fotka ako kartička (hotová, možnosť 1)

- Stav: hotové 31. 12. 2026. Rozhodnutie: **možnosť 1**, fotka z pripnutej poznámky.
- Na Mojej je poznámka súkromná, na Spoločnej ju vidí celá rodina. Zmenšenie, limity, plné miesto, kôš, presun aj záloha sú tie isté ako pri fotkách v poznámkach.
- Kartička má nové nepovinné pole `fotka`, Id tej jednej fotky (0001 §5, M16). **Bez neho sa fotka neukáže nikdy**, teda ani pri poznámkach pripnutých skôr alebo cez „Pripnúť na nástenku“. Preto Id a nie len áno: fotka, ktorú niekto do poznámky pridá neskôr, sa na nástenke ani na tabuli sama neobjaví.
- Názov je pod fotkou na papieri kartičky, nikdy na nej. Bez názvu je na kartičke len fotka. Text poznámky sa na takej kartičke neukáže.
- Ťuknutie otvorí fotku na celú obrazovku. Odstrániť sa odtiaľ nedá, odoberá sa kartička. V ponuke kartičky je „Otvoriť poznámku“ a „Odobrať z nástenky“; poznámka ostane.
- Kým fotka do zariadenia nepríde, alebo keď ju z poznámky niekto odstránil, je na jej mieste tichý obrázok a pod ním názov. Ťuknutie vtedy otvorí poznámku.
- Na nástenke sa veľmi dlhá alebo široká fotka oreže, na tabuli je vždy celá.
- Fotka odfotená, vložená alebo pretiahnutá na nástenku je na nej hneď. Názov sa dá doplniť cez Upraviť a dostane ho aj poznámka.
- Poznámka vznikne, až keď je fotka zmenšená. Keď sa do zariadenia nezmestí, poznámka ide do koša, kartička nevznikne a fotka ostane v okne „Kam to dáme?“ na ďalší pokus. Keď je plné len spoločné miesto na serveri, fotka na kartičke je, ostatní zatiaľ vidia názov (0017).
- Staršia verzia ukáže názov a text poznámky. Pole pri úprave, presune ani odchode z rodiny nestratí; v zálohe, ktorú urobí, však nie je a po obnovení je z kartičky bežná pripnutá poznámka. Fotka ostane v poznámke.

### Prečo nie vlastná fotka kartičky

Fotka má dnes vlastníka, ktorý je celý dokument: poznámku alebo recept (0017, 0021). Kartička je len záznam v spoločnom dokumente `nastenka`, preto by to bol nový vzťah v jadre. Bez zmeny servera by sa dal spraviť, ale verzia 0.5.0 by fotky strácala:

- Odchod z rodiny s kópiou vo verzii 0.5.0 skopíruje kartičku, fotku nie, lebo fotky prenáša len s celým dokumentom. Človek by o ňu prišiel. To isté platí o zálohe, ktorú urobí 0.5.0.
- Fotku, ktorá príde skôr než jej vlastník, dá 0.5.0 po dni do koša ako opustenú.
- Kartičky sa mažú po jednej, kým kôš, trvalé zmazanie aj uvoľnenie miesta pri fotkách počítajú s celým dokumentom.

Možnosti boli:

1. **Zvolená: fotka z pripnutej poznámky.** „Odfotiť na nástenku“ založí poznámku s fotkou a pripne ju; kartička ukáže fotku namiesto textu. Jadro sa nemení, zmenšenie, limity, kôš, presun aj záloha sú hotové a 0.5.0 nič nestratí, len ukáže názov poznámky. Po odobratí kartičky ostane poznámka, ako pri každej pripnutej veci. Fotky z poznámok pripnutých skôr sa nesmú začať ukazovať samé, mohli by sa objaviť na tabuli; preto nové pole kartičky.
2. **Fotka patrí kartičke.** Až keď bude v rodinách najmenej verzia, ktorá fotky kartičiek pri kópii a zálohe prenáša, teda dve vydania po sebe: prvé ich vie len preniesť, druhé aj pridať.

## Pochvala

- **Povedal vlastník** 31. 12. 2026: áno, chce ju. Je na poďakovanie, nie na súťaž: **žiadne body, poradie ani porovnávanie**, ani počet pochvál nikde nie je.
- Komu (každý v rodine okrem mňa a spoločných zariadení), obrázok z dvanástich a nepovinných pár slov; štyri vety stačí ťuknúť. Pochváliť môže aj dieťa.
- Vidí ju celá rodina, na kartičke je aj to, kto ju posiela. Pochválený ju má aj v Prehľade ako blok pod „Dnes“, kým ju nezavrie. Zavretie platí pre toto zariadenie (`m16.pochvaly`), kartička na nástenke ostáva.
- Na nástenke je sedem dní aj s dňom pridania. Potom ide medzi skončené ako každá kartička s posledným dňom (`do`); samo sa nič nemaže.
- Nič nezvoní a server o nej nevie: je to ďalšia kartička v zašifrovanom dokumente.
- Verzia 0.5.0 ju ukáže ako oznam „Pochvala · Otec“ s textom a symbolom, po siedmich dňoch ju tiež presunie medzi skončené. Polia `komu` a `pochvala` pri úprave, poradí ani odchode z rodiny nestratí. V zálohe, ktorú urobí 0.5.0, nie sú a po obnovení je z pochvaly oznam. Zálohu z novšej verzie dovezie 0.5.0 bez pochvál, ostatné kartičky áno.
- Id obrázkov sú natrvalo. Obrázok je `app/src/obrazky/pochvala-<id>.webp`, kým nie je, ukáže sa symbol (`app/src/lib/pochvaly.ts`).

## Výzvy

- Stav: návrh, prvá verzia je vo vetve `praca/vyzvy`. **Povedal vlastník** 31. 12. 2026: niečo výnimočné a zaujímavé pre akčných a tvorivých ľudí, mladých aj starších. Výzvy z toho navrhlo hlavné vlákno; vlastník o nich ešte nerozhodol.
- „Pridať na nástenku → Výzva“: dvanásť hotových výziev rozdelených **podľa záujmu**, nikdy nie podľa pohlavia ani veku, náhľad s tromi úlohami a „Začať“. Na Mojej je len pre mňa, na Spoločnej sa môže pridať každý.
- Na kartičke je úloha, ktorá je na rade, „Hotovo“, „Túto nie“ a rad nálepiek. Po „Hotovo“ sa nalepí nálepka, ktorá na cestičke ešte nie je; ťuknutím sa dá zmeniť. Celá cestička je v okne: hotové úlohy majú nálepku, budúce sú zakryté a dajú sa odkryť aj splniť mimo poradia. Dokončená má záver so všetkými nálepkami.
- **Žiadny tlak:** úlohy nemajú dátum, nikde nie sú série, body, počty dní, poradie ani porovnanie. Pri ostatných členoch vidno zvieratko a posledné nálepky, nie číslo. Po splnení sa ďalšia úloha do zajtra sama neponúka, „Dať si ďalšiu“ ju ukáže hneď.
- **Vlastná výzva:** názov a úlohy po riadkoch, najviac 30. „Túto nie“ v nej nie je. Pri úprave ostávajú nálepky na svojich miestach v poradí.
- **Spoločné zariadenie** nie je človek: najprv si niekto ťukne na svoje meno. Tak sa zapojí aj dieťa bez telefónu.
- **Prehľad** má nanajvýš jeden riadok: úlohu výzvy, ktorú som začal alebo v ktorej už mám nálepku. Zmizne po splnení alebo po „Dnes nie“ do zajtra (nastavenie zariadenia `m16.vyzvy`). Do cudzej výzvy nikoho nevolá.
- Nič nezvoní a server o výzve nevie: je to ďalšia kartička v zašifrovanom dokumente.
- **V dokumente sú len Id** výzvy, úloh a nálepiek (0001 §5, M16), znenie je v aplikácii, preto každý vidí úlohy vo svojom jazyku. Celá výzva piatich ľudí po 14 úloh má v dokumente asi 1,1 kB, jedno nalepenie je zmena s asi 260 bajtmi. Merané boli dva tvary: kľúč `<úloha>|<člen>` v jednej mape by mal 2,2 kB, preto je pod každým členom vlastná mapa.
- Znenie úloh je v `obsah/vyzvy/vyzvy-<jazyk>.json` (CC BY-SA 4.0). Stiahne sa jeden jazyk (6 až 7 kB), až keď niekto výzvu má alebo si ju vyberá, a potom je aj bez internetu.
- **Pravidlá obsahu:** jedna krátka veta, 5 až 20 minút, bez nákupov, pre dieťa aj dospelého. Nič o chudnutí, vzhľade tela, hladovaní či výdrži, nič s ohňom, chemikáliami, výškami ani neznámymi ľuďmi, nič, čo by viedlo zverejňovať fotky.
- Verzia 0.5.0 ukáže výzvu ako oznam „Výzva · Lov na fotky“ so symbolom a vetou, že úlohy ukáže novšia verzia; pri vlastnej výzve ukáže názov a úlohy po riadkoch. Nálepky ani výmeny pri úprave, zmazaní, vrátení ani odchode z rodiny nestratí. V zálohe, ktorú urobí 0.5.0, nálepky nie sú a po obnovení je z výzvy oznam. Zálohu z novšej verzie dovezie 0.5.0 bez výziev, ostatné kartičky áno.
- Obrázok je `app/src/obrazky/vyzva-<id>.webp`, kým nie je, ukáže sa symbol (`app/src/lib/vyzvy.ts`).

## Overené

- Výzvy medzi dvoma telefónmi, súbežné nálepky, výmena, odkrytie, záver, riadok na Prehľade a vlastná výzva: `skusky/skusky.py`, časť b5; uloženie, súbeh troch zariadení, veľkosť, odchod z rodiny a záloha: `packages/jadro/test/nastenka.test.ts`, N9; znenie vo všetkých jazykoch: `app/test/vyzvy.test.ts`. Úprava, zmazanie s vrátením a odchod z rodiny vo verzii 0.5.0 s jej skutočným kódom v jednej rodine s novým, jednorazovo 31. 12. 2026.

- Pochvala medzi dvoma zariadeniami, na Prehľade pochváleného a po zavretí: `skusky/skusky.py`, časť b5; uloženie, odchod z rodiny a záloha: `packages/jadro/test/nastenka.test.ts`, N8. Úprava kartičky a odchod z rodiny vo verzii 0.5.0 s jej skutočným kódom v jednej rodine s novým, jednorazovo 31. 12. 2026.

- Fotka na kartičke medzi dvoma zariadeniami, na tabuli, neúspešné uloženie a odstránená fotka: `skusky/skusky.py`, časť b5. Pole `fotka` po úprave, odchode z rodiny s kópiou a po obnovení zo zálohy: `packages/jadro/test/nastenka.test.ts`, N7.
- Verzia 0.5.0 druhy `osoba` a `jedalnicek` pozná a prijme, len ich nevie ukázať: na kartičke píše „Táto vec tu už nie je.“, v údajoch ostane všetko.
- Verzia 0.4.0 v rodine nový dokument nečíta, ale nezmaže ho; po jej aktualizácii sú kartičky na mieste (`skusky/prechod.py`, j13).
- Všetky tri druhy čiarových kódov prečítala nezávislá čítačka (512 náhodných a vybraných kódov, 31. 12.).
- Pridávanie zvonku (zdieľaná fotka a snímky s jedným, hustým a tromi kódmi, schránka, Ctrl + V, pretiahnutie, Vrátiť, 320 bodov s dvojnásobným písmom): `skusky/skusky.py`, časť b5 (`pridat_zvonku`); pravidlá a stropy `app/test/pridat.test.ts` a `scripts/test/pomocny-skript.test.ts`.
- **Neoverené:** skutočná ponuka zdieľania v Androide (web aj aplikácia), schránka na iPhone a v aplikácii pre Android, čiarový kód z fotky (`BarcodeDetector` na stroji so skúškami nie je).
- Celá cesta medzi dvoma telefónmi vrátane skenovania z tabule: `skusky/skusky.py`, časť b5.
