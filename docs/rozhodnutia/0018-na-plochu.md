# 0018 – Webová aplikácia len z plochy

- Stav: rozhodol vlastník 29. 12. 2026: „buď si to pridá na plochu, alebo sa kvázi inštalácia skončí“, „urob to ako povinnosť, nech to majú na ploche“, „treba veci presne napísať“.
- **V prehliadači sa Poznámkovník nezačína.** Prvé otvorenie odkazu ukáže jedinú obrazovku „Najprv si ho pridaj na plochu“. Preskočiť sa nedá.

## Čo človek uvidí

| Kde | Čo |
| --- | --- |
| Chrome a Edge, keď ponúknu vlastné okno | jedno veľké tlačidlo „Pridať na plochu“ |
| inak Chrome, Firefox v telefóne, Samsung Internet, iPhone, počítač, Mac | presné kroky pre tento prehliadač a „otvor ho ikonou na ploche“ |
| Messenger, Instagram a iné okná vnútri aplikácií, Firefox v počítači | „V tomto okne to nejde“, tlačidlo „Skopírovať adresu“ a v čom ju otvoriť |
| po pridaní | „Hotovo, teraz ho otvor z plochy“; v počítači sa karta sama zmení na okno aplikácie a pokračuje sa |

Chrome tlačidlo dovolí, [až keď človek na stránke ťukne a je na nej aspoň pol minúty](https://web.dev/articles/install-criteria). Dovtedy sú tam kroky. Aplikáciu na plochu nevie pridať žiadna stránka sama, vždy to potvrdzuje človek.

## Ako

- Rozhoduje `platforma.instalacia()`; APK a Windows vracajú `netreba`. Vývojový server a ukážka obrazovku nemajú.
- **Kto už poznámky v zariadení má, dostane sa k nim aj v prehliadači.** Inak by mu odstránená ikona zamkla vlastné poznámky.
- Kým karta čaká, zariadenie nedrží (`zavri` pri `prazdne`, test U36). Karta a ikona majú na Androide a v počítači spoločné úložisko a aplikácia z plochy by inak hlásila, že už beží inde.
- Pozvánka do rodiny sa nestratí: kód sa sníma až v aplikácii, v odkaze nie je.

## Čo to stojí

- V počítači, kde škola alebo firma pridávanie aplikácií zakázala, sa webová aplikácia spustiť nedá. To isté platí pre súkromné okno prehliadača.
- Obnova záchranným kódom na cudzom počítači znamená pridať tam aplikáciu a po skončení ju odstrániť aj s údajmi.

## Neoverené

- Skutočný telefón. Názvy položiek v Chrome sú zo stránok pomoci Googlu (28. 12. 2026), pri Samsung Internet a Macu z dokumentácie a zo skúseností, nie zo zariadenia.
