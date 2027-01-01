# Android bez Google Play

- Stav: prieskum, zdroje overené **22. 12. 2026**. Pravidlá Googlu sa v januári 2027 menia, preto ich pred prvým rozoslaním APK treba skontrolovať znova.
- O platbe a overení totožnosti rozhoduje **vlastník**. Tento dokument rozhodnutie len pripravuje.
- Súvisí: `docs/rozhodnutia/0004`, `docs/nemenne-hodnoty.md`, `docs/prevadzka/android-navod.md`

## Odporúčanie

**Pre 10 až 100 ľudí za 0 €:**

1. **Hlavná cesta pre všetkých je webová aplikácia pridaná na plochu.** Funguje na Androide aj na iPhone, netreba nič povoľovať, aktualizuje sa sama a počet ľudí nie je obmedzený.
2. **APK je doplnok pre rodinu a blízkych kolegov, najviac 50 zariadení**, cez bezplatný účet Googlu na obmedzené šírenie. Každé zariadenie musí vlastník raz schváliť.
3. Účet na obmedzené šírenie treba založiť a názov `app.poznamkovnik` zaregistrovať **skôr, než APK dostane prvý človek mimo skúšok**. Potrebuje na to odtlačok ostrého podpisového kľúča.

**Čo by zmenil registračný poplatok 25 USD** (účet na plné šírenie): jeden verejný odkaz na APK by fungoval každému, bez schvaľovania zariadení a bez hranice 50. Google za to okrem poplatku žiada doklad totožnosti s fotografiou a doklad o adrese. Presne toto je pôvodné prianie „nainštalovať z odkazu, čo najjednoduchšie“. Za 0 € sa po rozšírení pravidiel splniť nedá.

Účet na obmedzené šírenie sa dá neskôr zmeniť na plný, opačne nie ([otázky a odpovede](https://developer.android.com/developer-verification/guides/faq)). Začať zadarmo teda nič nepokazí.

## 1. Overovanie vývojárov

| Otázka | Odpoveď | Zdroj |
| --- | --- | --- |
| Kde platí teraz? | Od 30. 9. 2026 v Brazílii, Indonézii, Singapure a Thajsku, a len pri inštalácii zo siedmich obchodov (Google Play, Galaxy Store, Honor, Oppo, Transsion, vivo, Xiaomi). | [prehľad, 30. 11. 2026](https://developer.android.com/developer-verification/guides) |
| Platí na Slovensku a v Česku? | **Dnes nie.** Celosvetové rozširovanie sa začne v **januári 2027** a počas niekoľkých mesiacov pokryje všetky krajiny a **všetky zdroje inštalácie**, teda aj APK z odkazu. | [blog Android Developers, 19. 11. 2026](https://developer.android.com/blog/posts/android-developer-verification-2027) |
| Presný dátum pre Slovensko a Česko? | **Nezverejnený.** Treba počítať s tým, že to môže byť ktorýkoľvek mesiac od januára 2027. | rovnaký zdroj |
| Ktorých telefónov sa to týka? | Certifikovaných zariadení s Androidom 8 a novším. | [otázky a odpovede](https://developer.android.com/developer-verification/guides/faq) |
| Čo s už nainštalovanou neregistrovanou aplikáciou? | Google uvádza, že neregistrovaná aplikácia sa bez rozšíreného postupu **ani neaktualizuje**. | [otázky a odpovede](https://developer.android.com/developer-verification/guides/faq) |

Posledný riadok je dôležitý: keby sme APK rozdali teraz bez registrácie, ľuďom by neskôr prestali prichádzať opravy.

### Rozšírený postup pre neregistrované aplikácie

Človek ho nastavuje raz ([pomocník Androidu](https://support.google.com/android/answer/17588095), [opis krokov](https://developer.android.com/developer-verification/guides/faq)):

1. zapne možnosti pre vývojárov,
2. v nich zapne inštaláciu aplikácií od neoverených vývojárov a potvrdí, že ho k tomu nikto nenavádza,
3. reštartuje telefón a overí sa,
4. **počká 24 hodín**, vráti sa a potvrdí to odtlačkom, tvárou alebo kódom,
5. vyberie 7 dní alebo natrvalo; pri každej inštalácii ešte uvidí varovanie a možnosť inštalovať aj tak.

Pre rodinu a kolegov to **neodporúčame**: je to zdĺhavé a oslabuje to ochranu celého telefónu, nielen našej aplikácie. Návod k tomu ľudí nevedie.

## 2. Bezplatný účet alebo plný účet

| | Obmedzené šírenie | Plné šírenie |
| --- | --- | --- |
| Cena | 0 € | 25 USD |
| Doklad totožnosti | netreba | doklad s fotografiou **a** doklad o adrese |
| Čo ešte treba | účet Google s dvojstupňovým overením, kontaktný e-mail, platobný profil Google s **úradným menom a adresou** | navyše overený e-mail a telefón |
| Počet zariadení | **najviac 50 naraz** | bez obmedzenia |
| Verejný odkaz na APK | stiahne ho každý, ale nainštaluje ho len **schválené** zariadenie | funguje každému |
| Čo robí človek | pred prvou inštaláciou otvorí odkaz alebo QR kód od vlastníka, potvrdí, že mu dôveruje, a pošle mu vygenerovaný kód | nič navyše |
| Čo robí vlastník | pri každom zariadení zadá kód v konzole; odkaz platí 7 dní | nič navyše |
| Aktualizácie | len pre schválené zariadenia | pre všetkých |

Zdroje: [obmedzené šírenie](https://developer.android.com/developer-verification/guides/limited-distribution), [pomocník k obmedzenému účtu](https://support.google.com/android-developer-console/answer/17131204), [plné šírenie](https://developer.android.com/developer-verification/guides/full-distribution), [poplatok](https://support.google.com/android-developer-console/answer/16561738).

- **20 alebo 50 zariadení?** Platí **50**. Pôvodne to bolo 20 ([marec 2026](https://android-developers.googleblog.com/2026/03/android-developer-verification.html)), Google hranicu zvýšil ([19. 11. 2026](https://developer.android.com/blog/posts/android-developer-verification-2027)). Staršie články uvádzajú 20.
- Počítajú sa zariadenia, nie ľudia. Telefón a tablet sú dve. Pri plnom počte treba niektoré odobrať.
- Obmedzený účet nie je anonymný: Google pozná meno a adresu z platobného profilu a človek pri schvaľovaní vidí zvolené meno vývojára.
- Dá sa v ňom registrovať len názov balíka, ktorý Android ešte nikdy nevidel. Preto sa ostrá APK nesmie rozdať pred registráciou. Skúšobná zostava má iný názov (`app.poznamkovnik.skuska`).
- Že sa 25 USD platí iba raz, Google výslovne nepíše; prirovnáva ho k registračnému poplatku za Google Play. Pred platbou to treba overiť v konzole.

## 3. Play Protect

Zdroj: [pokyny pre vývojárov](https://developers.google.com/android/play-protect/warning-dev-guidance), [pomocník](https://support.google.com/googleplay/answer/2812853).

| Čo sa môže ukázať | Kedy | Čo s tým robíme |
| --- | --- | --- |
| odporúčanie aplikáciu preskúmať, odoslať na kontrolu | Play Protect ju ešte nepozná; **pri novej APK s tým treba počítať** a odvolaním sa to odstrániť nedá | návod to povie vopred a odporučí kontrolu povoliť |
| „vytvorená pre staršiu verziu Androidu“ | `targetSdk` je o viac než dve úrovne pod verziou telefónu | `targetSdk` držať na aktuálnej úrovni a raz ročne zvýšiť |
| zablokovaná inštalácia | aplikácia mimo obchodu žiada čítanie alebo príjem SMS, prístup k oznámeniam alebo uľahčenie prístupu | nič z toho nežiadame a nebudeme |
| škodlivá aplikácia | zhoda so známym škodlivým správaním | dá sa podať odvolanie |

- Stály podpisový kľúč je nutný na aktualizácie. Že by sám znížil počet upozornení, sme v pokynoch Googlu nenašli.
- Či povolenie `REQUEST_INSTALL_PACKAGES` zvyšuje pravdepodobnosť upozornenia, dokumentácia neuvádza. **Neoverené.**
- Play Protect sa nikdy nevypína.

## 4. Možnosti šírenia

| Možnosť | Kroky človeka | Aktualizácie | Cena | Riziká |
| --- | --- | --- | --- | --- |
| **Webová aplikácia na ploche** | 2 až 3: otvoriť odkaz, ponuka prehliadača, pridať | samé | 0 € | dáta patria prehliadaču; [vymazanie jeho údajov vymaže aj aplikáciu](https://web.dev/articles/webapks) |
| **Priamy odkaz na APK (GitHub Releases)** | 5 až 6: stiahnuť, otvoriť, povoliť prehliadaču inštaláciu, vrátiť sa, nainštalovať, povolenie vypnúť; pri obmedzenom účte ešte schválenie zariadenia | aplikácia ponúkne novú verziu | 0 € alebo 25 USD | upozornenia systému, pravidlá od roku 2027 |
| **Vlastný repozitár F-Droid** | 8 a viac: najprv nainštalovať F-Droid (tiež mimo Play), pridať adresu, potom aplikáciu | cez F-Droid | 0 € | ďalší podpisový kľúč a server; F-Droid [registráciu za autora neurobí](https://f-droid.org/en/2025/09/29/google-developer-registration-decree.html), takže pre neregistrované aplikácie platí to isté obmedzenie |
| **Obtainium** | 8 a viac: nainštalovať Obtainium, vložiť adresu repozitára, potom aplikáciu | cez Obtainium z GitHub Releases | 0 € | nástroj pre pokročilých; [vie čítať GitHub](https://github.com/ImranR98/Obtainium), nič preň netreba pripravovať |

Počet krokov je náš odhad podľa dokumentácie, na telefóne ho treba potvrdiť. Pravidlá overovania sa vzťahujú na aplikáciu, nie na cestu: F-Droid ani Obtainium ich neobídu.

Zdroje: [šírenie z webu a povolenie pre jeden zdroj](https://developer.android.com/distribute/marketing-tools/alternative-distribution), [repozitár F-Droid](https://f-droid.org/docs/Setup_an_F-Droid_App_Repo/).

**Neoverené:** dokumentácia Googlu k overovaniu vývojárov nespomína webové aplikácie pridané na plochu (Chrome ich na Androide balí do vlastnej APK). Predpokladáme, že sa ich nedotkne, lebo ich vyrába Chrome, ale potvrdenie sme nenašli.

## 5. Ako sa APK aktualizuje sama

1. Aplikácia si stiahne `verzia.json` z posledného vydania na GitHube, po spustení a potom raz za 6 hodín, aj keď ostáva otvorená.
2. Ak je tam vyššia verzia, cez Wi-Fi (pripojenie bez merania) stiahne APK potichu. Cez mobilné dáta nestiahne nič, len ponúkne stiahnutie a povie veľkosť. Po ťuknutí na „Stiahnuť“ sa aplikácia dá ďalej používať, priebeh vidno a dá sa zrušiť.
   - Prerušené sťahovanie pokračuje tam, kde skončilo. Najprv sa overí, či je v telefóne dosť miesta (dvojnásobok APK, kópiu si pri inštalácii robí aj systém).
   - Po výpadku alebo pri plnom mieste skúša potichu znova po 15 minútach, 1, 4 a potom vždy po 24 hodinách. Súbor so zlým odtlačkom alebo podpisom potichu nesťahuje druhý raz, kým sa `verzia.json` nezmení.
3. Overí SHA-256 z `verzia.json`, názov balíka, vyššie číslo verzie a zhodu podpisu s nainštalovanou aplikáciou. Čo nesedí, sa zahodí a neponúkne.
4. Ponuku ukáže, keď človek nič nerobí, a tú istú verziu najskôr znova po troch dňoch. V Nastaveniach sa dá skontrolovať kedykoľvek.
5. Po ťuknutí uloží rozpísané a odovzdá ju systému. Obrazovka je zmrazená len na túto chvíľu; na povolenie ani na odpoveď v okne systému nečaká. **Potvrdenie vždy ukáže Android.** Prvýkrát požiada aj o povolenie, aby Poznámkovník smel inštalovať aplikácie.
6. Keď človek z okna systému odíde, beží stará verzia ďalej, ponuka sa vráti a ďalšie ťuknutie okno otvorí znova. Keď sa sťahovanie skončí, kým človek píše alebo je inde, okno sa samo neotvorí, len sa ponúkne.

- Potrebné povolenia: `REQUEST_INSTALL_PACKAGES` a `ACCESS_NETWORK_STATE` (rozozná Wi-Fi od mobilných dát; systém ho človeku neukazuje). Android sám odmietne aktualizáciu s iným podpisom; naša kontrola to povie skôr a zrozumiteľne.
- **Aktualizácia bez potvrdenia** je od Androidu 12 možná, ak aplikácia aktualizuje samu seba, má povolenie `UPDATE_PACKAGES_WITHOUT_USER_ACTION` a dostatočne nový `targetSdk` (na Androide 16 aspoň 34, na Androide 17 aspoň 35) ([dokumentácia](https://developer.android.com/reference/android/content/pm/PackageInstaller.SessionParams)). **Nepoužívame ju:** podľa zadania sa nič neinštaluje bez súhlasu a ubudne jedno povolenie.
- Kontrolný súčet v `verzia.json` chráni pred poškodeným stiahnutím. Pred podvrhnutým vydaním chráni až podpis, lebo útočník s prístupom k vydaniam by zmenil oba súbory.

### Všetky povolenia

`skontroluj_apk.py` neprepustí APK, ktorá má iné povolenia alebo ktorú systém budí na niečo iné. Nové povolenie sa zapíše sem, do skriptu aj do návodu pre ľudí (`android-navod.md`).

| Povolenie | Načo | Vidí ho človek? |
| --- | --- | --- |
| `INTERNET`, `ACCESS_NETWORK_STATE` | posielanie zmien, nová verzia; rozozná Wi-Fi od mobilných dát | nie |
| `CAMERA` | QR kód a fotky | pri prvom použití |
| `REQUEST_INSTALL_PACKAGES` | vlastná nová verzia | pri prvej aktualizácii |
| `POST_NOTIFICATIONS` | pripomienky | po ťuknutí na „Zapnúť upozornenia“, od Androidu 13 |
| `USE_EXACT_ALARM`, na Androide 12 `SCHEDULE_EXACT_ALARM` | pripomienka zvoní na minútu | nie, mimo Google Play sa udelí samo |
| `RECEIVE_BOOT_COMPLETED` | po reštarte telefónu treba budík nastaviť znova | nie |

Keď je aplikácia zavretá, systém budí jediný prijímač `BudikyPrijimac`, a to po reštarte telefónu, aktualizácii aplikácie, zmene hodín, pásma alebo povolenia. Zvonku ho nik iný zavolať nemôže. Služba na pozadí nebeží žiadna.

## 6. Podpisový kľúč

**Pri strate** sa nedá vydať aktualizácia pôvodnej aplikácie a Google kľúč neobnoví ([Android – podpisovanie](https://developer.android.com/studio/publish/app-signing)). Ľudia by museli Poznámkovník odinštalovať, čím stratia miestne dáta, a nainštalovať nový. Pri vlastnom šírení nie je žiadna záchrana u Googlu.

**Pri úniku** môže niekto podpísať falošnú aktualizáciu, ktorú telefón prijme. Výmena kľúča cez [`apksigner rotate`](https://developer.android.com/tools/apksigner) existuje, ale starý kľúč na ňu treba mať a na starších Androidoch ostáva v hre.

**Kľúč zatiaľ nikto nevytvoril.** Ten istý skript spolu s ním vytvorí aj druhý, ktorým sa podpisuje len verzia pre Windows (0015); zásady platia pre oba. Postup pre vlastníka vo Windows bez Javy je v [android-kluc.md](android-kluc.md) (skript `src-tauri/nastroje/podpisovy-kluc.ps1`, pri každej zmene sa skúša vo Windows PowerShell 5.1 aj s `apksigner`). Zásady:

1. Vytvorí ho **vlastník na svojom počítači** po rozhodnutí o účte, nie pomocník a nie v cloude. RSA 4096, PKCS12, 50 rokov (Google odporúča aspoň 25), meno len `CN=Poznamkovnik`; údaje certifikátu sú v každej APK verejné.
2. Heslo z generátora hesiel, uložené v správcovi hesiel.
3. Dve kópie mimo počítača: šifrovaný USB kľúč a núdzová obálka s heslom oddelene od súboru.
4. Obnovu vyskúšať: skript s voľbou `-Over` otvorí oba súbory zálohy, overí ich a ukáže verejné časti.
5. Kópiu pre zostavovanie vloží vlastník do tajomstiev prostredia `release-android` na GitHube, nie k nasadeniu webu. Tajomstvo sa odtiaľ nedá prečítať späť, takže **nie je zálohou**.
6. Odtlačok SHA-256 a verejnú časť druhého kľúča zapíše pomocník do `src-tauri/podpis.json` a `docs/nemenne-hodnoty.md`, odtlačok vlastník aj do konzoly Googlu.

## 7. Ostré vydanie v GitHub Actions

`.github/workflows/android-vydanie.yml`. Spustí sa po zlúčení do `main`, ktoré zvýšilo číslo verzie, alebo ručne (**Run workflow**). Kým chýba verejná časť niektorého kľúča, prostredie `release-android`, adresy alebo kľúč, zrozumiteľne sa preskočí.

1. `rozhodni` (bez tajomstiev): vyššia verzia než v každom doterajšom vydaní, verejné časti oboch kľúčov v `src-tauri/podpis.json`, chránené prostredie, skutočné adresy.
2. `zostav` (bez tajomstiev): pravidlá, typy, testy a nepodpísaná ostrá APK s Id `app.poznamkovnik` a kontrolným súčtom.
3. `vydaj` čaká v prostredí `release-android` na schválenie vlastníkom. Potom:
   - porovná súčet a počká, kým web, a teda aj server, beží v tej istej verzii;
   - podpíše APK nástrojmi `zipalign` a `apksigner` zo sady Androidu. **Nespúšťa kód aplikácie ani neinštaluje závislosti.** Kľúče sú len v dočasných súboroch jediného kroku, heslo v premennej prostredia;
   - skontroluje Id, povolenia, číslo verzie a či odtlačok podpisu sedí s `src-tauri/podpis.json`;
   - založí skrytý koncept vydania, nahrá doň `Poznamkovnik-Android.apk`, `Poznamkovnik-Windows.exe` aj `verzia.json`, skontroluje ich a zverejní naraz. Pri chybe koncept zmaže a ľudia ďalej vidia staré vydanie. Nakoniec si všetky súbory stiahne z adresy, ktorú číta aplikácia.

- Číslo verzie pre Android je `major × 1 000 000 + minor × 1 000 + patch` z `package.json`. Nižšie alebo rovnaké číslo neprejde ani vtedy, keď sa schválenie oneskorí.
- `vydaj` je jediná úloha v repozitári s právom na zápis. `scripts/kontrola-pravidiel.mjs` pozná jej presný text; každá zmena musí zmeniť aj odtlačok v kontrole.
- Každá knižnica Androidu má odtlačok SHA-256 v `gen/android/gradle/verification-metadata.xml`; čo v ňom nie je alebo nesedí, zostavenie zastaví. Po zmene verzie knižnice alebo Gradle treba nové: `gh workflow run android.yml --ref <vetva> -f odtlacky=true`. Súbor je potom v prílohe behu `odtlacky-android` a aj vo výpise kroku „Nové odtlačky knižníc“. V žiadosti sa má zmeniť len to, čo sa zmeniť malo.
- **Windows ide v tom istom vydaní.** Úloha `windows` zostaví inštalátor bez tajomstiev, `vydaj` ho podpíše tým istým kľúčom a navyše druhým (0015, Aktualizácie), pred zverejnením oba podpisy overí a zverejní spolu s APK. Časti `android` aj `windows` sú vo `verzia.json` vždy obe, lebo aplikácie čítajú len posledné vydanie.
- **Nemennosť vydaní** (Settings → General → Releases → **Enable release immutability**) zapína vlastník v návode, časť E. Zverejnené súbory sa potom nedajú vymeniť ani pridať. Vydania samotné za schválením nie sú: kto smie do repozitára zapisovať, vie pridať **nové** vydanie. Nainštalovaná aplikácia cudzí podpis odmietne, ale človek pri prvej inštalácii nemá s čím porovnať.
- **Odkaz na prvú inštaláciu** preto na stránke vedie na konkrétne schválené vydanie (`…/releases/download/v<verzia>/Poznamkovnik-Android.apk`), nikdy nie na „latest“. Adresa sa mení v žiadosti, ktorou sa nasadzuje stránka, teda až po schválení.
- Vyskúšané: celý postup okrem skutočného zverejnenia. Podpis a kontrola ostrej APK bežia v `android.yml` nanečisto, zverejnenie proti náhrade GitHubu (`scripts/test/vydanie-android.test.mjs`). Prvé vydanie treba sledovať.

## 8. Čo má vlastník rozhodnúť

1. Stačí webová aplikácia a APK do 50 schválených zariadení, alebo zaplatí 25 USD a predloží doklady, aby fungoval verejný odkaz?
2. Súhlasí s tým, že Google aj pri bezplatnom účte dostane jeho úradné meno a adresu cez platobný profil?
3. Kto vytvorí a uschová podpisový kľúč (navrhujeme vlastníka, časť 6).

## 9. Skúšobná APK

- Zostavuje ju `.github/workflows/android.yml` pri každej zmene aplikácie na vetve `vyvoj`. Tlačidlo na ručné spustenie GitHub ukáže, až keď bude súbor aj vo vetve `main`.
- Kde ju nájdeš:
  1. Prihlás sa na GitHub a otvor [zoznam behov Androidu](https://github.com/tarzanislav/poznamkovnik/actions/workflows/android.yml).
  2. Otvor najnovší beh so zeleným krúžkom. Prečiarknuté behy nahradil novší, tie preskoč.
  3. Zíď dole na časť **Artifacts** a ťukni na **Poznamkovnik-skuska**. Stiahne sa ZIP; príloha sa po 14 dňoch zmaže.
  4. ZIP rozbaľ (v telefóne aplikáciou Súbory) a otvor `Poznamkovnik-skuska.apk`. Ďalej podľa `docs/prevadzka/android-navod.md`, bod 3; povolenie dávaš aplikácii, z ktorej súbor otváraš.
- V telefóne má názov „Poznámkovník skúška“ a Id `app.poznamkovnik.skuska`. Každý beh má iný podpis, preto treba staršiu skúšobnú verziu najprv odinštalovať. **Skutočné poznámky do nej nepatria.** Ľuďom sa neposiela.
- Po rozšírení overovania vývojárov na Slovensko sa skúšobná APK bez registrácie nainštaluje len cez rozšírený postup alebo z počítača nástrojom ADB.
- Úloha „Skúška v emulátore“ (Android 15) overuje pôvod stránky, úschovu kľúčov aj po reštarte a poškodení, tlačidlo späť, klávesnicu, zdieľanie, uloženie súboru, fotoaparát, pripomienky pri zavretej aplikácii (0009 B3, `skuska_pripomienok.mjs`) a celú aktualizáciu vrátane odmietnutia cudzieho podpisu. V ladiacej zostave sa vydanie číta zo súboru v zariadení; stiahnutie z GitHub Releases sa dá overiť až s prvým vydaním.

Skutočný telefón emulátor nenahradí. Pred rozdaním treba vyskúšať aspoň jeden starší telefón (Android 8 až 10, aktualizovaný Android System WebView 111 alebo novší), jeden nový a jeden Samsung.

### Pripomienky na skutočnom telefóne

Emulátor nevie, čo s budíkmi robí úspora batérie jednotlivých výrobcov. Na každom telefóne, najmä Samsung a Xiaomi, stojí za to prejsť toto (spolu asi 15 minút, z toho väčšina čakanie):

1. V **Pripomienkach** zapíš „o 5 minút skúška“ a ťukni na **Zapnúť upozornenia** → **Povoliť**. Keď otvoríš pripomienku, má v nej byť veta „Telefón sa ozve, aj keď je aplikácia zavretá“.
2. Zavri aplikáciu potiahnutím zo zoznamu posledných aplikácií a telefón zamkni. Má zazvoniť do minúty od zapísaného času.
3. Na ďalšej pripomienke skús **Odložiť o hodinu** priamo z upozornenia a potom upozornenie inej ťuknutím otvor: má sa ukázať tá pripomienka.
4. Zapíš pripomienku o 10 minút, telefón **reštartuj**, odomkni ho a aplikáciu neotváraj. Má zazvoniť.
5. Zapíš pripomienku na zajtra ráno a nechaj telefón cez noc ležať bez nabíjačky.

Keď niektorý krok nezazvoní, v **Nastaveniach** otvor **Keď upozornenia nechodia**, urob, čo tam je, a krok zopakuj. Zapíš si značku, model, verziu Androidu a číslo kroku.
