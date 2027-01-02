# Ako sa nová verzia dostane k ľuďom

## Dve pravidlá, ktoré platia vždy

1. **Nikdy nezmazať dáta.** Pred prechodom sa všetko uloží; keď sa to nepodarí, ostáva stará verzia. Zmena úložiska prebehne celá alebo vôbec. Pri plnom mieste, vypnutom telefóne, poškodenom stiahnutí aj páde novej verzie ostanú poznámky aj stará verzia.
2. **Nikdy neprerušiť činnosť.** Sama sa aplikácia aktualizuje len pri štarte alebo po dlhšom čase na pozadí (15 minút), a iba keď človek nič nerobí v žiadnom okne: nepíše, nenakupuje, nepáruje, nepozerá záchranný kód, nedováža, nič sa neodosiela. Čo aplikácia nevie, to neprerušuje. Inak ukáže malú ponuku „Použiť“. Potom je človek na tom istom mieste.

## Bežné vydanie

1. Pomocník pripraví žiadosť s vyšším číslom verzie. **Vy ju zlúčite.** (Úplne prvé vydanie sa spúšťa ručne: [návod](navod-vlastnik.md), časť G.)
2. V **Actions** otvorte beh **Nasadenie** a prečítajte si súhrn. Prvá veta musí byť „Spôsob kontroly, zostavenia a nasadenia sa … nemení“; keď je tam „Pozor“, pokračujte časťou „Keď súhrn varuje“. Potom urobte nezávislú kontrolu, tiež nižšie.
3. **Review deployments** → `release` → **Approve and deploy**, z telefónu alebo z prehliadača, do ktorého pomocníci nevidia. Najprv sa nasadí server, potom web. Beh nakoniec overí, že beží práve nová verzia servera a že web podáva každý súbor aj ochranné hlavičky presne tak, ako sa zostavili.
4. To isté pri behu **Android a Windows (ostré vydanie)**, prostredie sa volá `release-android`. Ak web ešte nie je hotový, beh naň počká.

Beh sa spustí sám, len keď zlúčenie zvýšilo číslo verzie. Zelený beh ešte neznamená, že je verzia vonku: úloha **Nasadenie po schválení** musí byť hotová, nie preskočená. Keď je preskočená a verzia vonku má byť, spustí sa ručne: **Actions** → **Nasadenie** → **Run workflow** → `vydanie`. Schválenie si vypýta rovnako.

| Kde | Kedy to človek dostane | Čo urobí |
| --- | --- | --- |
| Prehliadač, iPhone | stiahne sa na pozadí do niekoľkých hodín; použije sa pri ďalšom otvorení | nič |
| Android (APK) | stiahne sa cez Wi-Fi, cez mobilné dáta až po súhlase; ponuka najviac raz za tri dni | ťukne na ponuku a potvrdí okno telefónu |
| Windows | stiahne sa potichu do niekoľkých hodín; použije sa, keď je okno aspoň štvrť hodiny zavreté | nič; kto nechce čakať, ťukne na „Použiť“ |

V Nastaveniach je hneď hore „Skontrolovať novú verziu“ a „Čo je nové“.

**Podpisy.** Telefón prijme novú verziu, len keď ju podpísal prvý kľúč. Windows chce navyše druhý, nezávislý podpis; keď jeden z dvoch chýba alebo nesedí, novú verziu ani neponúkne. Podpisuje beh **Android a Windows (ostré vydanie)** po vašom schválení, vy pri tom nerobíte nič navyše. Oba podpisy pred zverejnením sám overí; keď nesedia, nezverejní nič. Kým kľúče nie sú vytvorené, beh sa preskočí a napíše prečo. Vytvoríte ich raz podľa [android-kluc.md](android-kluc.md).

## Keď súhrn varuje

Súhrn porovnáva nové vydanie s posledným, ktoré ste schválili a ktoré sa naozaj nasadilo. „Pozor“ znamená, že sa zmenilo aj niečo z toho, čo aplikáciu kontroluje, zostavuje alebo má pri sebe kľúče. Často je to v poriadku (nová knižnica, lepšia kontrola), ale musíte vedieť prečo.

1. Prečítajte si zoznam a opýtajte sa pomocníka: „Prečo sa zmenil tento súbor a čo by sa stalo, keby som to neschválil?“ Odpoveď má sedieť s tým, čo ste od vydania čakali.
2. Pri zmene v `.github`, `scripts`, `packages/nasadenie` alebo `src-tauri/nastroje` dajte znenie zmien („Porovnanie na GitHube“ v súhrne) prečítať ešte jednému pomocníkovi, ktorý na nich nepracoval.
3. **„Neviem povedať“** je v poriadku len pri úplne prvom vydaní webu (a skúšobných behoch pred ním) a pri úplne prvom vydaní pre Android.
4. Keď odpoveď nesedí, kliknite **Review deployments** → **Reject**. Ľuďom sa nič nestane, ostávajú na doterajšej verzii.

## Nezávislá kontrola pri každom vydaní

Súhrn píše skript, ktorý je sám súčasťou repozitára; kto by sa dostal do `main`, vie zmeniť aj jeho. Preto **pri každom vydaní, aj keď súhrn hlási „nemení sa“**, pozrite, čo hovorí GitHub sám. Trvá to pol minúty; oba odkazy si uložte medzi záložky, aby ste ich nebrali zo súhrnu.

1. Otvorte históriu priečinkov [.github](https://github.com/tarzanislav/poznamkovnik/commits/main/.github) a [scripts](https://github.com/tarzanislav/poznamkovnik/commits/main/scripts). Keď súhrn hlási „nemení sa“, najnovší dátum v nich nesmie byť novší než vaše posledné schválené vydanie. Ak je, **neschvaľujte** a opýtajte sa pomocníka.
2. V súhrne kliknite na **Porovnanie na GitHube**. V zozname súborov (**Files changed**) má byť len to, čo ste od vydania čakali.

## Keď je vydanie zlé

**Najprv ho zastavte, potom píšte pomocníkovi.** Poznámky sa týmto nikomu nezmažú.

- **Web:** Cloudflare → **Workers & Pages** → `poznamkovnik-app` → **Deployments** → tri bodky pri predošlej verzii → **Rollback**. Kto novú verziu ešte nemá, ten ju nedostane; ostatní sa pri ďalšom otvorení vrátia na predošlú.
- **Server:** to isté pri `poznamkovnik-sync`. Aplikácie zatiaľ píšu do zariadenia a všetko odošlú neskôr. **Pozor: nikdy nie na verziu staršiu než 0.6.0.** Od 1. 1. 2027 sa používa nová ochrana ([nova-ochrana.md](nova-ochrana.md)) a starší server ju nepozná; účty, ktoré ju majú, by sa naň nepripojili. Keď by bola predošlá verzia staršia, server nechajte tak a opravte to ďalším vydaním.
- **Android a Windows:** na GitHube otvorte **Releases** → predošlé vydanie → ceruzka → zaškrtnite **Set as latest release** → **Update release**. Nová verzia sa prestane ponúkať. Kto ju už má, počká na opravu s vyšším číslom; nižšiu verziu telefón nepovolí. **Vydanie ani jeho súbory nemažte.** Pri zapnutej nemennosti vydaní nie je overené, či GitHub túto zmenu dovolí. Keď voľba chýba alebo ju GitHub odmietne, napíšte pomocníkovi „treba hneď vydať opravu“: novšie číslo zlú verziu nahradí rovnako.
- **Aplikácia sa niekomu nespustí:** ukáže sa mu „Skúsiť znova“ a na webe aj „Použiť predošlú verziu“. **Nesmie ju odinštalovať ani mazať jej údaje.**
- **Aplikácia pre Android sa po aktualizácii nespustí vôbec** (hneď sa zavrie, neukáže sa ani „Skúsiť znova“): poznámky sú v telefóne ďalej. Vydajte opravu s vyšším číslom a pošlite človeku odkaz na jej súbor `Poznamkovnik-Android.apk`. Nainštaluje ju **cez starú**, telefón sa opýta „Aktualizovať?“. **Nič predtým neodinštaluje**, prišiel by o poznámky, ktoré sú len v telefóne. Kým oprava nie je, môže si otvoriť webovú verziu a pripojiť ju z iného svojho zariadenia alebo záchranným kódom.
- **Staršia aplikácia by škodila serveru** (stane sa zriedka): pomocník zvýši `APLIKACIA_MIN`. Staršie verzie potom píšu len do zariadenia a ponúknu „Skontrolovať novú verziu“; po aktualizácii sa všetko odošle.

## Ako sa prechod skúša

- `python3 skusky/skusky.py j j2 j3 j4 j5 j6 j7 j8 j9 j10 j11` a `python3 skusky/webkit.py verzia`: ako sa nová verzia stiahne, ponúkne a prevezme. Obe verzie sú tu zostavené z toho istého kódu.
- `python3 skusky/skusky.py j12 j13 j14 j15 j16`: **skutočný prechod**, v časti j14 návrat servera, v j15 zapnutie novej ochrany popri zariadení s verziou 0.5.0 a v j16 prechod účtu, ktorý ju už má zapnutú. Stará aplikácia aj starý server sú naozaj tie, ktoré majú ľudia. Najprv sa vymení server, potom web, ako pri vydaní. Skúša sa aj zavretie bez internetu, neodoslané a rozpísané veci, záchranný kód zo starej verzie a rodina, v ktorej má jeden starú a druhý novú verziu.
- Beh **Windows (skúšobný inštalátor)**: aplikácia na skutočnom Windows odmietne verziu so zlým prvým aj zlým druhým podpisom, pravú stiahne aj po výpadku, vymení sa po ťuknutí aj potichu a poznámky ostanú.
- Beh **Android (skúšobná APK)**: to isté v emulátore, z vydanej APK tlačidlom aplikácie cez okno systému.

**Po každom vydaní** pomocník prepíše v `skusky/prechod.py` (`STARA, COMMIT`) a v `.github/workflows/android.yml` (`VYDANA`) číslo a commit vydania z `main`; že sú rovnaké, stráži test. Inak by sa ďalej skúšal prechod z verzie, ktorú už nikto nemá.

Nevyskúšané naostro: samotné tlačidlá v Cloudflare a na GitHube, skutočný iPhone.
