# 0020 – Android: zobudenie na pozadí a nákup na ploche

- Stav: návrh z 30. 12. 2026 na pokyn vlastníka, všetky štyri kroky sú hotové. Zobudenie je overené v emulátore, odškrtávanie z plochy tam ešte nebežalo.
- Týka sa len aplikácie pre Android zo súboru (APK). Webová aplikácia widget vedieť nemôže a upozornenia má cez Web Push (0009 B1, 0019).

## Prečo najprv zobudenie

Zoznam na ploche, ktorý ukazuje stav z posledného otvorenia aplikácie, by v obchode klamal: vec, ktorú medzitým pridala rodina, by na ňom nebola. To isté platí pre pripomienky z iného zariadenia (0009 B3, „čo ešte nevie“) a pre novú vec v nákupe (0019). Všetky tri potrebujú jedno: aby si telefón vedel sám na chvíľu pozrieť, čo je nové.

## Ako sa telefón zobudí

1. Systém raz za hodinu, keď je internet a batéria nie je takmer prázdna, spustí `PozadieSluzba` (`JobScheduler`, bez novej závislosti). Platí to **len pre toho, kto má nákup na ploche alebo v telefóne zapnuté pripomienky**; ostatným sa telefón nezobúdza vôbec.
2. Tá vytvorí stránku bez obrazovky (`pozadie.html`), ktorá otvorí **to isté jadro nad tými istými údajmi** ako aplikácia. Druhá synchronizácia napísaná v Kotline by bola druhé miesto, kde sa dá pokaziť šifrovanie aj údaje.
3. Jadro dotiahne novinky, telefónu odovzdá, čo má byť na ploche a kedy čo zazvoní, uloží sa a zatvorí. Najviac 45 sekúnd, potom ju telefón ukončí.
4. Jadro smie bežať raz (0002 §4.1). Otvorená aplikácia má vždy prednosť: skôr než sa začne otvárať, stránka na pozadí zanikne. Keď aplikácia žije na pozadí ďalej, telefón druhé jadro nespúšťa a požiada o to isté ju. Otvorená aplikácia plochu prekreslí sama, keď z nej človek odíde.

**Namerané v emulátore** (Android 15, skúšobný server na tom istom stroji): celé zobudenie 0,25 s, z toho otvorenie jadra 0,1 s; pamäť procesu 87 MB, po skončení ju systém uvoľní. Aplikácia otvorená hneď alebo 0,3 s, 1 s a 2 s po začiatku zobudenia sa otvorila normálne a zoznam bol celý. Na skutočnom telefóne a pomalej sieti to bude dlhšie.

**Čo sa tým nedosiahne:** okamžité upozornenie. Android zobúdza menej často, keď telefón dlho leží, keď človek aplikáciu málo otvára alebo má zapnuté šetrenie; po „Vynútiť zastavenie“ vôbec. Okamžite by to vedela len služba Googlu. Tá by pribudla ako ďalší účastník a závislosť, preto sa teraz nerobí. Komu na okamžitom upozornení záleží, má lepšiu webovú aplikáciu na ploche.

| Možnosť | Prečo nie teraz |
| --- | --- |
| služba Googlu (FCM) | nová závislosť, účet u Googlu, telefóny bez jeho služieb; okamžité upozornenie by však vedela len ona |
| stále spojenie | trvalé oznámenie v lište a batéria |
| malý balík od iného zariadenia, ktorý prečíta Kotlin | nové správy na serveri, druhé šifrovanie v Kotline a rieši len plochu |

## Čo je na ploche

- **Predvolený spoločný zoznam rodiny**, bez rodiny môj. Len veci, ktoré ešte treba kúpiť, v tom istom poradí ako v aplikácii. Zoznam len pre dospelých sa na plochu nedá, býva v ňom darček.
- Názov a množstvo. Zmestí sa ich toľko, aký vysoký si človek zoznam na ploche urobí; zvyšok je „+ 7“. Posúvať sa v ňom nedá: na to by systém potreboval službu, ktorú si obrazovka telefónu pýta sama, a za posúvanie to nestojí.
- **Kedy sa naposledy pozrel na server**, napríklad „30. 12. 17:05“. Bez toho by človek nevedel, či zoznamu veriť. Deň je tam vždy: keď telefón aplikáciu uspí, text sám neprepíše a samotné „17:05“ by na druhý deň klamalo.
- Ťuknutie na vec ju odškrtne, ťuknutie inde otvorí Nákupy; pozri nižšie.
- Nepriehľadný podklad vo dne aj v noci, veľkosť písma podľa telefónu, jazyk podľa aplikácie.
- Pridáva sa v ponuke Nákupov cez „Dať nákup na plochu telefónu“; telefón sa ešte opýta. Ponuka je len pri zozname, ktorý tam naozaj bude, a len kým na ploche nie je. Dá sa aj podržaním prsta na ploche.

## Kto to môže čítať

Zoznam na ploche je rozšifrovaný text mimo aplikácie. Kreslí ho systém a program, ktorý ukazuje plochu. Preto:

| Situácia | Čo sa stane |
| --- | --- |
| nikto si ho nepridal | nič sa nekreslí ani neukladá |
| súbory v telefóne (zoznam a rad ťuknutí) | zašifrované kľúčom z Android Keystore, vlastným, nie tým od účtu; nejdú do zálohy |
| zamknutý telefón | nový Android dovoľuje dať na zamknutú obrazovku každý widget; tento to má zakázané (`not_keyguard`) |
| reštart, ešte neodomknutý | len „Otvor Poznámkovník“, údaje sú zamknuté aj pre nás |
| „Neukazovať, o čo ide“ v Nastaveniach | len počet vecí |
| odhlásenie, zmazanie účtu, odpojenie zariadenia iným | súbory sa zmažú a na ploche ostane „Otvor Poznámkovník“; odpojený telefón sa to vďaka zobudeniu dozvie aj bez otvorenia aplikácie |
| záznamy telefónu | len trvanie a počet vecí |

Stránka na pozadí má prísnejšie pravidlá než aplikácia: spustí len vlastný kód a hovorí s jediným serverom. Kľúče smie prečítať a po odpojení zmazať, zapísať nikdy. Celú cestu s dvoma ďalšími zariadeniami skúša časť `y4` Skúšobne, telefón samotný `src-tauri/nastroje/skuska_pozadia.mjs`.

**Server** sa nedozvie nič nové. Vidí jedno krátke pripojenie za hodinu navyše, také isté ako pri otvorení aplikácie. Pri 50 zariadeniach je to 1 200 pripojení denne, asi percento bezplatného limitu.

## Novinky od rodiny

Webovej aplikácii povie o novej veci v nákupe a o pridelenej pripomienke server zazvonením (0019, 0022). Aplikácia z APK Web Push nemá, preto sa po zobudení pozrie sama.

- **Povie, o čo ide a od koho** („Do nákupu pribudlo: Mlieko (Otec)“). Smie to, lebo text vznikne až v telefóne a nikam neodíde; server ani Google sa ho nedozvedia. Pri „Neukazovať, o čo ide“ je všeobecný a na zamknutej obrazovke so skrytým obsahom tiež.
- **To isté nepovie dvakrát.** Čo bolo v otvorenej aplikácii, to po odchode z nej nehlási vôbec. Kto má zapnuté pripomínanie nákupu, tomu sa pripomína pri každom zobudení, kým zoznam neotvorí.
- Platia tie isté prepínače, moduly a tiché hodiny ako inde. V telefóne má vlastný druh upozornení „Novinky od rodiny“, bez neodbytného okna.
- Je to spravidla do hodiny, nie hneď.

## Odškrtávanie z plochy

- **Ťuknutie na vec ju hneď preškrtne**, druhé ťuknutie to vráti. Ťuknutie inde na ploche ďalej otvorí Nákupy.
- **Do údajov zapisuje len jadro.** Telefón si ťuknutie odloží do zašifrovaného radu (Id veci, odtlačok toho, čo na nej bolo napísané, adresa zoznamu, čas) a požiada o zobudenie; keď aplikácia beží, požiada ju. Rad je druhý súbor vedľa zoznamu na ploche: ten istý kľúč, nejde do zálohy a zmaže sa vždy, keď sa maže plocha.
- **Štyri sekundy po poslednom ťuknutí** si rad prevezme jadro. Dovtedy sa dá opraviť preklik a riadky sa pod prstom neposunú. Potom to už na ploche vrátiť nejde, len v aplikácii. Otvorená aplikácia nečaká.
- **Vec sa odškrtne tak, ako keby človek ťukol v aplikácii**, teda aj s dvojníkmi, ktorých riadok zastupuje. Najprv sa zapíše a až potom prídu novinky zo servera. Čo na zozname už nie je, je kúpené alebo má iný názov, množstvo či poznámku, ostane, ako je, a plocha ukáže skutočný stav.
- **Z radu zmizne, až keď je uložená.** Po páde medzi tým sa to zopakuje a nič nezmení. Čo sa uložiť nepodarilo, počká na ďalšie zobudenie alebo otvorenie aplikácie.
- **Bez internetu** sa odškrtne v telefóne a rodina sa to dozvie pri najbližšom spojení, spravidla do hodiny.

| Kde sa ťuknúť nedá | Prečo |
| --- | --- |
| „Neukazovať, o čo ide“ | na ploche je len počet, riadky na nej nie sú |
| zamknutý telefón, po reštarte pred odomknutím, odhlásené zariadenie | telefón ťuknutie neprijme |
| iná aplikácia | prijímač nie je prístupný zvonku a zámer riadka je nemenný; prijme sa len vec, ktorá na ploche naozaj je |

V zámere riadka je odtlačok Id, nie Id: zámery vie systém vypísať do záznamov telefónu. Do nich ide len počet prevzatých ťuknutí.

**Čo to nevie:** keď telefón aplikáciu na pozadí vôbec nepustí, ťuknutie čaká, kým ju človek otvorí. Ak vec medzitým niekto iný kúpil a znova pridal, z jej podoby sa to spoznať nedá. Preto sa rad pri otvorení aplikácie preberá hneď a na nič nečaká; o výsledku potom rozhodne spájanie zmien ako pri každom telefóne, ktorý bol bez internetu.

## Poradie

1. zobudenie a nákup na ploche len na čítanie – hotové,
2. zobudenie prepočíta aj plán pripomienok (0009 B3): pripomienka pridelená, vybavená alebo odložená inde sa v telefóne prejaví spravidla do hodiny a odloženie z upozornenia sa dostane na ostatné moje zariadenia – hotové,
3. miestne upozornenie na novú vec v nákupe a na pridelenú pripomienku – hotové, opis vyššie,
4. odškrtávanie z plochy – hotové, opis vyššie.

## Čo treba overiť na skutočnom telefóne

Ako často ho telefón naozaj zobudí (Samsung a Xiaomi aplikácie uspávajú), koľko to stojí batérie za deň a ako zoznam vyzerá na ich ploche. Pri odškrtávaní aj to, či sa v riadkoch vysokých 29 bodov netrafí prst vedľa.
