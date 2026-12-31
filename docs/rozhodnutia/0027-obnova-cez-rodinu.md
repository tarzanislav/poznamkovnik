# 0027 – Obnova strateného účtu cez rodinu

- Stav: **návrh** z 31. 12. 2026 na pokyn vlastníka. Čaká na jeho schválenie a na nezávislú kontrolu; nič z toho nie je naprogramované.
- Nadväzuje na 0003 (kľúče, párovanie, záchranný kód) a 0026 (ochrana 2). Napĺňa miesto vyhradené v 0003 §10. Robí sa až po ochrane 2.
- **Pre koho:** človek prišiel o všetky zariadenia aj o záchranný kód. Dnes sú jeho súkromné poznámky preč a rodina bez neho môže ostať bez správcu.

V texte: **majiteľ** účet stratil, **pomocník** je dospelý člen rodiny, ktorého si majiteľ vopred vybral, **nový telefón** je prázdne zariadenie majiteľa.

## 1. Kto pomáha a čo drží

| Možnosť | Rodina s dvoma dospelými | Zlý pomocník | Rozchod | Verdikt |
| --- | --- | --- | --- | --- |
| (a) pomocník má u seba celý `koren` | funguje | číta hneď a nikto sa to nedozvie | čo si odložil, platí navždy | **nie**, je to zadný vchod |
| (b) tajomstvo na diely, treba dvoch dospelých | **nefunguje**, pomocník je len jeden | sám nič, dvaja potichu všetko | diely ostanú u ľudí | nie ako základ |
| (c) záloha na serveri, ktorú server vydá až po lehote bez námietky | funguje | musí požiadať, majiteľ to vidí a zastaví | server zálohu zmaže, pomocník nemá čo mať odložené | **odporúčané** |
| nič, len záchranný kód | – | – | – | ostáva ako prvá cesta; ľudia ho však strácajú |

**Odporúčanie: (c).** Majiteľ vyberie jedného alebo dvoch pomocníkov, stačí ktorýkoľvek z nich. Záloha je na serveri v dvoch častiach: jednu otvorí len pomocník, druhá patrí len novému telefónu. Server nevie otvoriť nič, pomocník do konca lehoty nemá nič. Lehota je 7 dní, majiteľ si môže zvoliť 14 alebo 30; kratšia nie je. Pomocníkom môže byť len člen s rolou `dospely` alebo `hlavny`; majiteľom aj dieťa, zapína si to samo.

Podobne to robia iní: [Bitwarden](https://bitwarden.com/help/emergency-access/) vydá zapečatený kľúč po čakaní, počas ktorého ho majiteľ môže odmietnuť; [Apple](https://support.apple.com/guide/security/secafa525057/web) delí tajomstvo medzi seba a blízkeho človeka. Od oboch si berieme polovicu: aj čakanie, aj delenie.

## 2. Kľúče a čo sa kam uloží

Podmienka: účet aj rodina majú ochranu 2, lebo pečať leží na serveri roky a musí vydržať. Verejné kľúče pomocníka sa berú z jeho karty 2 v reťazi rodiny (0026 §4.2), nikdy zo zoznamu od servera.

```
zamok   = 32 náhodných bajtov, pri každom nastavení nový; po odoslaní ho zariadenie majiteľa zabudne
balik   = nonce | XChaCha20-Poly1305(zamok, nonce, koren, aad = "pn2-obnova-balik" | priestor | vydanie)
diel[p] = zapecat2(ucet_kx a ucet_kem pomocníka p, zamok, aad = "pn2-obnova-diel" | priestor | vydanie | Id p)
```

| Kde | Čo |
| --- | --- |
| server, súkromný priestor majiteľa, jeden riadok `obnova` | `vydanie`, lehota, Id rodiny, `balik`, najviac dva záznamy (Id a odtlačok identity pomocníka, `diel`), podpis 2 majiteľa (`pn2-obnova-nastav`), prípadné žiadosti |
| dokument `ucet` majiteľa, kolekcia `strazcovia` | kto pomáha, odkedy, `vydanie`, lehota; bez tajomstiev |
| dokument `ucet` pomocníka, mapa `pomaham` | až počas obnovy: žiadosť, jej začiatok a **kľúče nového telefónu, ktoré overili číslice** |
| úschova nového telefónu, záznam `obnova` | až počas obnovy: jeho čerstvé tajné kľúče a odtlačok identity majiteľa |

`balik` vydá server len novému telefónu, `diel` len pomocníkovi, oboje až po lehote. Poctivý pomocník sa tak k `koren` nedostane ani pri obnove. `vydanie` len rastie; zariadenie majiteľa nižšie číslo od servera (návrat v čase) neprijme a pošle posledný stav znova.

## 3. Postup

### 3.1 Zapnutie, zmena, vypnutie

1. Rodina → Záchranný kód → „Pomoc od rodiny“. Predvolene **vypnuté**. Treba internet a novú verziu na všetkých zariadeniach účtu, ktoré boli za posledných 30 dní pripojené (`zariadenia[id].aplikacia`); inak aplikácia povie, ktoré aktualizovať. Staré zariadenie by o pokuse nevedelo povedať.
2. Majiteľ vyberie človeka, prečíta si, čo to znamená (§5), a potvrdí. Zariadenie vyrobí `zamok`, `balik`, `diel` a pošle `obnova_nastav`; server zapíše celý riadok alebo nič.
3. Všetky ostatné zariadenia majiteľa ukážu „Pomoc od rodiny je zapnutá. Pomáha: Peter.“ To isté stojí stále v časti Rodina a raz za pol roka sa aplikácia spýta, či to ešte platí. Pomocníkovi sa neposiela nič; povie mu to majiteľ.
4. **Zmena pomocníka alebo lehoty** je vždy nové nastavenie: nový `zamok`, nový `balik`, vyššie `vydanie`, starý riadok server prepíše.
5. **Vypnutie** je `obnova_nastav` bez dielov. Server riadok vyprázdni a prebiehajúce žiadosti skončia. `koren` ani záchranný kód sa nemenia.

**Odchod a odobratie.** Keď pomocník alebo majiteľ odíde z rodiny, je odobratý, alebo pomocník klesne na dieťa: (1) zariadenie majiteľa to pri najbližšom spojení uvidí v reťazi a pomocníka zruší podľa bodu 4 alebo 5; (2) dovtedy ho zastaví server: pri žiadosti aj pri vydaní overí v reťazi rodiny, že majiteľ je členom a pomocník jej dospelým členom. Druhé platí, aj keď majiteľ práve žiadne zariadenie nemá. Nový účet pomocníka má inú identitu, preto ho treba vybrať znova.

### 3.2 Obnova

| # | Nový telefón | Pomocník | Server |
| --- | --- | --- | --- |
| 1 | „Už Poznámkovník používam“ → „Pomôže mi rodina“ | Rodina → „Pomôcť s obnovou účtu“, vyberie Evu zo zoznamu členov, potvrdí, že je pri ňom | – |
| 2 | vyrobí čerstvé kľúče (X25519, ML-KEM-768 a oba podpisové), nasníma QR | ukáže QR s novým účelom 4 | schránka ako pri párovaní |
| 3 | ukáže prvých 6 číslic, potom opíše druhých 6 | opíše prvých 6, potom ukáže druhých 6 (0003 §5.2, vrátane záväzku) | nečíta |
| 4 | zapíše si odtlačok identity Evy, ktorý mu poslal pomocník z reťaze | podpíše `obnova_ziadaj`: priestor, `vydanie`, odtlačok kľúčov nového telefónu, výzva servera | overí podpis, kartu, členstvo, limit; spustí lehotu |
| 5 | čaká; dá sa doň normálne písať | čaká | každému zariadeniu Evy pri spojení `obnova_bezi`, k tomu upozornenia (§4) |
| 6 | – | po lehote ťukne „Dokončiť“: dostane `diel`, otvorí `zamok` a zapečatí ho pre kľúče nového telefónu, **ktoré má u seba od kroku 4** (`obnova_vydaj`) | `diel` vydá až po lehote a po novej kontrole členstva |
| 7 | `obnova_vezmi`: dostane zapečatený `zamok` a `balik`, otvorí `koren` a overí, že z neho vyjde odtlačok z kroku 4 | – | vydá len telefónu, ktorého kľúč je v žiadosti |
| 8 | pokračuje ako po obnove záchranným kódom (0003 §6, krok 3); čo sa doň medzitým napísalo, prenesie doterajší postup (0003 §5.3, O2) | hotovo | keď sa telefón prihlási ako zariadenie účtu, riadok `obnova` zmaže |

- **Lehotu strážia dvaja:** server a podľa vlastných hodín aj aplikácia pomocníka. Server ju poctivému pomocníkovi skrátiť nevie.
- **Druhé stretnutie netreba.** Kľúče nového telefónu potvrdili číslice v kroku 3, server iné nepodsunie.
- Krok 7 treba spraviť do 14 dní po kroku 6, inak žiadosť prepadne a nastavenie ostane. Na iPhone sa obnova začína len v aplikácii na ploche; prehliadač by kľúče počas čakania mohol vymazať.

### 3.3 Zastavenie

Každé zariadenie majiteľa ukáže cez celú obrazovku, kto o obnovu žiada a dokedy. **„Zastaviť“ žiadosť zruší a pomoc od rodiny rovno vypne**, takže pokus sa nedá opakovať, kým ju majiteľ znova nezapne. Tlačidlo „Povoliť skôr“ nie je: kto má funkčné zariadenie, pridá nový telefón párovaním. Zastaviť sa dá až do kroku 7. Bez internetu si aplikácia ťuknutie zapamätá a pravdivo povie, že platí až po pripojení.

### 3.4 Čo sa po obnove vymení

1. **Záchranný kód:** hneď nový, starý sa zruší doterajším postupom (0003 §6).
2. **Staré zariadenia:** zoznam, predvolene označené všetky, jedno tlačidlo „Odpojiť“ (`zablokuj`, 0003 §7.3). Kto má počítač len v oprave, odznačí ho.
3. **Pomoc od rodiny:** použitím skončila, je vypnutá. Posledná obrazovka ju ponúkne zapnúť znova.
4. **`koren` sa nemení** (0003 N1). Ak stratený telefón nemal zámok obrazovky, platí doterajšia rada: nový účet.

**Najprv odklad zmazania (N4).** Kto by účet získal neprávom, vedel by dnes odpojiť majiteľove zariadenia a tie by si hneď zmazali poznámky. 0003 §7.3 plánuje odklad o 24 hodín s možnosťou odmietnuť; v kóde ešte nie je, maže sa hneď (`jadro.ts`, `#zmazZariadenie`). Táto funkcia bez neho nesmie vyjsť.

## 4. Server, limity a poruchy

**Server vidí navyše:** že funkcia je zapnutá, kto je komu pomocníkom, lehotu, kedy sa obnova začala, zastavila a skončila. **Nevidí** `koren`, `zamok`, číslice, mená ani poznámky. Kto sa pýta a pomocníkom nie je, dostane rovnakú odpoveď, ako keby bola funkcia vypnutá.

**Upozornenia** používajú zvonček z 0019 v súkromnom priestore majiteľa: hotová zašifrovaná veta a lístky na 30 dní dopredu. Zazvoní na začiatku, v polovici a deň pred koncom, mimo tichých hodín. Bez povolených upozornení alebo na telefóne, ktorý aplikáciu 30 dní neotvoril, ostáva len oznam pri otvorení. Zapnutie preto povolenie upozornení ponúkne.

| Vec | Hodnota (výpočet, nie meranie) |
| --- | --- |
| nastavenie s dvoma pomocníkmi | asi 6 kB, jeden zapísaný riadok; zvonček jeden riadok na zariadenie asi raz za 10 dní |
| žiadosť (kľúče telefónu, karta 2, podpis 2) | asi 13 kB, jeden riadok |
| celá obnova | do 15 zapísaných riadkov, k tomu bežné stiahnutie účtu |
| limity | dvaja pomocníci, jedna žiadosť na pomocníka, najviac 3 nové za 30 dní |
| nové správy | `obnova_nastav`, `_ziadaj`, `_vydaj`, `_vezmi`, `_zrus`, `_stop`; od servera `obnova_bezi`, `obnova_stav` |

| Čo sa stane | Dôsledok |
| --- | --- |
| staršia aplikácia u majiteľa (zapnutá až neskôr) | neznámu správu preskočí, celú obrazovku neukáže; zazvoniť jej vie, ak má ešte platné lístky |
| staršia aplikácia u pomocníka alebo starší server | možnosť nie je, resp. „Teraz sa to nedá“; nič sa nezmení |
| bez internetu | lehota beží na serveri; zapnutie, vypnutie a dokončenie treba spraviť s internetom |
| pád pri zapínaní | platí, čo má server; zariadenie podľa `obnova_stav` dorovná dokument účtu |
| pád nového telefónu | počas čakania má kľúče v úschove; po kroku 7 server drží časti do prvého prihlásenia, krok sa zopakuje. Stratený nový telefón = nová žiadosť a nová lehota. |
| tá istá pomoc na dva telefóny | nová žiadosť pomocníka nahradí jeho starú, lehota beží odznova |
| **žiadosti od dvoch pomocníkov naraz** | nedokončí sa ani jedna, kým sa druhá nezruší; obe strany vidia, kto žiada. Zlého pomocníka vyradí odobratie z rodiny. |
| server stratil dáta | zariadenie majiteľa nastaví pomoc znova; bez zariadenia sa už nie je k čomu vracať |
| pomocník stratil telefón | pomôže z iného svojho zariadenia alebo po vlastnej obnove; preto radíme dvoch ľudí z dvoch domácností |

## 5. Obrazovky a texty

| Obrazovka | Text | Tlačidlá |
| --- | --- | --- |
| Pomoc od rodiny, vypnutá | „Keď prídeš o všetky zariadenia aj o záchranný kód, poznámky ti pomôže vrátiť niekto z rodiny. Teraz je to vypnuté.“ | Vybrať človeka |
| Výber | zoznam dospelých; „Vyber človeka, ktorému zveríš aj kľúče od bytu. Môžu byť aj dvaja, pomôže ti ktorýkoľvek.“ | Ďalej |
| Potvrdenie | „Peter tvoje poznámky teraz neuvidí. Keby požiadal o obnovu, uvidíš to na svojich zariadeniach a máš 7 dní na zastavenie. **Ak sa dovtedy neozveš, môže sa k nim dostať.**“ | Zapnúť · Zmeniť počet dní · Zrušiť |
| Zapnuté; po pol roku | „Pomáha ti Peter. Povedz mu o tom.“; „Peter ti vie pomôcť vrátiť poznámky. Platí to ešte?“ | Áno (len po pol roku) · Zmeniť · Vypnúť |
| Nový telefón, začiatok | „Choď za človekom, ktorého máš vybraného. Nech u seba otvorí Rodina a Pomôcť s obnovou účtu.“ | Nasnímať kód |
| Pomocník, začiatok | „Je Eva naozaj pri tebe? Nepomáhaj nikomu, kto ti len volá alebo píše.“ | Áno, je pri mne · Zrušiť |
| Nový telefón, čakanie | „Poznámky si môžeš vrátiť od 8. januára, keď to Peter dokončí. Čakáme pre prípad, že by o ne žiadal niekto cudzí. Zatiaľ si píš, nič sa nestratí.“ | Zrušiť obnovu |
| Zariadenie majiteľa (po zastavení: „Zastavené. Pomoc od rodiny je vypnutá.“) | „**Peter žiada o obnovu tvojho účtu.** Ak o tom nevieš, zastav to. Ak si to ty, toto zariadenie ti stačí: pridaj nový telefón v časti Rodina.“ | Zastaviť · Viem o tom |
| Pomocník, koniec | „Eva si už môže vrátiť poznámky. Dokonči to, len ak o to stále žiada.“ | Dokončiť · Nežiada |
| Dve žiadosti | „O obnovu žiada aj Jana. Dohodnite sa, kto ju zruší. Dovtedy sa nedokončí ani jedna.“ | Zrušiť moju |
| Hotovo | „Poznámky sú späť. Máš nový záchranný kód, odlož si ho. Staré zariadenia odpoj, ak ich nemáš.“ | Odložiť kód · Odpojiť · Znova zapnúť pomoc |

## 6. Hrozby

| Kto a čo | Čo proti nemu | Čo ostáva |
| --- | --- | --- |
| server sám | `diel` otvorí len pomocník; podvrhnutý `balik` nesedí s odtlačkom | vie obnovu nedoručiť alebo zdržať |
| pomocník sám sa vydáva za majiteľa | do konca lehoty nemá nič, majiteľ dostane oznam a zastaví ho | **majiteľ, ktorý sa celú lehotu neozve** (nemocnica, dovolenka, smrť, žiadne zariadenie). Preto dlhšia lehota a pravdivá veta pri zapnutí. |
| **pomocník a prevádzkovateľ servera spolu** | nič; server vie lehotu preskočiť a oznam zatajiť | kto spravuje server, nemá byť pomocníkom, ak je na výber (otázka 3) |
| cudzí človek prehovorí pomocníka | QR len z fotoaparátu v aplikácii a na 5 minút, 12 číslic, otázka „Je pri tebe?“, lehota, oznam | videohovor s dôverčivým pomocníkom; keby cudzí ovládal aj server, oznam majiteľovi nepríde, lehota však platí |
| odfotený QR kód, aj spolu so serverom | číslice a záväzok (0003 §5.2), kľúče nového telefónu sú pod číslicami | šanca 1 : 1 000 000 na pokus, ako pri párovaní |
| partner na chvíľu pri odomknutom telefóne zapne seba | ostatné zariadenia to oznámia, trvalý riadok v Rodine, polročná otázka | kto má odomknutý telefón, vie aj dnes pridať vlastné zariadenie |
| bývalý partner, odobratý člen | zruší ho zariadenie majiteľa, dovtedy server podľa reťaze | platí to až od odobratia z rodiny |
| nálezca s odomknutým starým telefónom | – | vie obnovu zastaviť, ale k účtu má prístup aj tak; pomôže len nový účet |
| zlý druhý pomocník počas pravej obnovy | dve žiadosti sa zablokujú navzájom | zdrží ju, kým ho rodina neodoberie |

**Čo vypnutie dokáže a čo nie.** Pomocník pred koncom lehoty nedostane nič, takže si nemá čo odložiť a vypnutie naň platí hneď. Neplatí na dve veci: na obnovu, ktorá sa už dokončila (kto má `koren`, má ho navždy a pomôže len nový účet), a na dvojicu pomocník a prevádzkovateľ servera, ktorý si časti skopíroval vopred. Zmazaný riadok navyše Cloudflare drží v zálohe servera asi 30 dní (0002 §11).

**Vedome nerieši:** výmenu `koren` (N1), rodinu bez iného dospelého, človeka bez rodiny, obnovu účtu, kde pomoc nebola vopred zapnutá, a dedičstvo ako samostatnú vec: po smrti majiteľa sa pomocník k poznámkam po lehote dostane, lebo ho nemá kto zastaviť.

## 7. Otázky pre vlastníka

1. **Stačí jeden pomocník a 7 dní čakania?** Odporúčam áno, s možnosťou zvoliť si 14 alebo 30 dní. Rodina s dvoma dospelými by druhého pomocníka nemala odkiaľ vziať.
2. **Má „Zastaviť“ pomoc od rodiny rovno vypnúť?** Odporúčam áno: pokus sa nedá skúšať dookola a človek nič nerieši.
3. **Smie byť pomocníkom ten, kto spravuje server, teda aj ty vo svojej rodine?** Odporúčam nie, kým je v rodine iný dospelý: spojil by obe polovice sám. Ak iný nie je, nech to majiteľ účtu vopred vie a súhlasí. Aplikácia to overiť nevie, je to dohoda.

## 8. Práce a skúšky

| # | Časť | Zložitosť | Čaká na |
| --- | --- | --- | --- |
| 1 | odklad zmazania po odpojení (N4) | stredná | – |
| 2 | formáty, podpisy `pn2-obnova-*`, správy; server: riadok `obnova`, lehota, overenie v reťazi rodiny, limity, zvonenie | stredná | ochrana 2 vydaná |
| 3 | jadro: nastavenie, párovanie s účelom 4, čakanie, dokončenie, dorovnanie po páde | veľká | 2 |
| 4 | obrazovky, texty v piatich jazykoch, slovník, zásady súkromia, `nemenne-hodnoty.md` | stredná | 3 |
| 5 | skúšky celku, potom nezávislá kontrola kódu | stredná | všetko |

Hrubý odhad: spolu menej než ochrana 2, najviac práce je v časti 3. Vydať sa dá naraz, funkcia je bez zapnutia neviditeľná. Návrat servera na staršiu verziu riadok nechá tak a pomoc dovtedy nefunguje.

**Skúšky:**
1. Vzorky `balik`, `diel` a odovzdania; zámena účelu, priestoru, `vydania`, pomocníka, telefónu alebo starý `diel` s novým `balikom` vždy zlyhá.
2. Celá obnova na čistom telefóne: súkromné poznámky, rodina, rola správcu, nový kód platí, starý nie.
3. Server nevydá `diel` ani `balik` pred lehotou. Podvodný server, ktorý ich vydá skôr, podsunie iné kľúče telefónu, iný `balik` alebo starší riadok, u poctivého pomocníka nič neotvorí.
4. Zastavenie po každom kroku až po 7, aj bez internetu s neskorším pripojením; potom nová žiadosť neprejde.
5. Odobratie, odchod a zníženie roly pomocníka aj odobratie majiteľa, pred žiadosťou aj počas lehoty, s vypnutými zariadeniami majiteľa.
6. Pád v každom kroku na každej strane, strata servera, server vrátený v čase, zmiešané verzie na všetkých troch stranách.
7. Dvaja pomocníci naraz, ten istý dvakrát, prepadnutie po 14 dňoch, limit žiadostí.
8. V ničom, čo prešlo serverom, nie je čitateľný `koren` ani `zamok`; cudzí človek nerozozná zapnuté od vypnutého.
9. Dvaja skutoční ľudia s telefónmi (Android a iPhone na ploche) prejdú obnovu len podľa textov.
