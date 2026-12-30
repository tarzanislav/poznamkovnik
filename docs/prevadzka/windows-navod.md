# Poznámkovník do počítača s Windows

- Stav: návrh návodu, 29. 12. 2026. **Aplikácia ešte nie je zverejnená.** Inštalácia, aktualizácia, pripomienky, ponuka pri hodinách aj odinštalovanie sú vyskúšané na skutočnom Windows na GitHube (Windows Server 2025, rovnaký základ ako Windows 11). Okná s varovaním tam nevzniknú, ich texty sú zo všeobecných znalostí a na slovenskom Windows ich treba pozrieť. Čo sa overiť nedalo, je na konci.
- Potrebuješ Windows 10 alebo 11 a pri prvej inštalácii internet. Heslo správcu netreba.

## Najjednoduchšie: bez inštalácie

Otvor odkaz na Poznámkovník v prehliadači Edge alebo Chrome. Ukáže ti, ako si ho pridať na plochu. Všetko je v ňom rovnaké. Pripomienky prídu, aj keď je zavretý, ak si ich zapneš a prehliadač beží na pozadí; najistejšie zvonia v telefóne.

## Inštalácia

**Inštaluj iba z odkazu, ktorý si dostal od človeka, ktorého poznáš, a len vtedy, keď ho čakáš.** Ak ťa niekto súri alebo ti pritom telefonuje, nerob to.

1. Klikni na odkaz a súbor `Poznamkovnik-Windows.exe` si stiahni. Ak prehliadač napíše, že sa bežne nesťahuje, pri súbore cez **…** vyber **Zachovať**.
2. Súbor otvor. Windows ukáže modré okno „Systém Windows ochránil váš počítač“. Znamená to, že nevie, kto aplikáciu vyrobil, lebo nemáme platený podpis. Nehovorí, že je v nej vírus.
3. Klikni na **Ďalšie informácie** a potom na **Spustiť aj tak**.
4. Klikaj na **Ďalej**, kým sa neukáže **Dokončiť**.

### Keď to Windows nedovolí

- **Tlačidlo „Spustiť aj tak“ tam nie je:** počítač má zapnuté Inteligentné riadenie aplikácií, alebo je školský či firemný. Nič nevypínaj a použi Poznámkovník v prehliadači.
- **Antivírus súbor zmazal alebo označil za škodlivý:** neinštaluj ho a napíš tomu, kto ti poslal odkaz.
- **Nepodarilo sa nainštalovať WebView2:** skontroluj internet a spusti súbor znova.

## Ako sa používa

- **Zavretím okna sa Poznámkovník neukončí.** Ostane pri hodinách vpravo dole, niekedy pod malou šípkou, a pripomienky zazvonia. Kliknutím na ikonu okno otvoríš.
- **Ukončíš ho** pravým tlačidlom na ikone a **Ukončiť**. Potom sa pripomienky neozvú, kým ho znova neotvoríš.
- **Ctrl + Shift + Medzerník** otvorí rýchly zápis, aj keď robíš v inom programe. Skratku zmeníš alebo vypneš v Nastaveniach v časti **Na tomto počítači**. Vo Worde táto skratka robí nezlomiteľnú medzeru; ak ju používaš, zvoľ si v Poznámkovníku inú.
- **Lístok na ploche:** otvor poznámku alebo nákup, ťukni na tri bodky a vyber **Prilepiť na plochu**. Do lístka sa dá písať a odškrtávať v ňom, aj keď je okno Poznámkovníka zavreté. Posunieš ho za hlavičku, zväčšíš za okraj, farbu zmeníš cez tri bodky na ňom. Krížik ho z plochy zloží, poznámka ostane. Zmestí sa ich desať.
- **Keď lístky zakryjú iné okná,** stlač Windows + D, alebo klikni pravým tlačidlom na ikonu pri hodinách a vyber **Ukázať lístky**.
- **Aby lístky boli na ploche aj po zapnutí počítača a pripomienky sa ozvali,** zapni v tej istej časti **Spúšťať s Windows**.
- **Keď pripomienku nevidno:** Windows ju v režime Nerušiť uloží potichu medzi oznámenia. Otvoríš ich kliknutím na hodiny.

## Nová verzia

Poznámkovník sa obnovuje sám. Novú verziu si stiahne potichu a použije ju, keď je jeho okno dlhšie zavreté. Nechceš čakať? Ťukni na „Použiť“ v pruhu, ktorý sa ukáže, alebo hore v **Nastaveniach** na **Skontrolovať novú verziu**. Všetko sa najprv uloží a poznámky ostanú.

Keď sa nová verzia nenainštaluje, nič sa nestratí a beží tá doterajšia. Vtedy si stiahni inštalátor z odkazu a spusti ho cez ňu.

## Odinštalovanie

**Nastavenia Windows → Aplikácie → Poznámkovník → Odinštalovať.** Poznámky v počítači ostanú a po novej inštalácii sú späť. Ak ich chceš zmazať, zaškrtni **Zmazať aj poznámky a účet z tohto počítača**. Ak nemáš iné zariadenie, najprv si odlož záchranný kód.

## Čo overiť na skutočnom počítači

Na stroji GitHubu sa nedá všetko. Pred zverejnením treba raz prejsť:

1. varovania pri sťahovaní a inštalácii na slovenskom Windows 10 a 11 (texty vyššie);
2. počítač, ktorý WebView2 nemá;
3. oznámenie na zamknutej obrazovke;
4. pripomienku po prebudení zo spánku a po reštarte so zapnutým spúšťaním s Windows;
5. Windows 10 (skúška beží na novšom);
6. fotoaparát pri pripájaní telefónu QR kódom, tlač zoznamu a čítanie receptu nahlas;
7. dva monitory s rôznou mierkou;
8. lístky na ploche: Windows + D na Windows 10 a 11, odpojenie a pripojenie monitora, presun medzi monitormi s mierkou 100 a 200 %, spánok a prihlásenie po zapnutí počítača (0023).
