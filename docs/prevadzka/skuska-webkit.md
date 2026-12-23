# Skúška vo WebKite, jadre Safari

```
apt install webkit2gtk-driver xvfb      # raz; Python potrebuje balík pillow
python3 skusky/webkit.py                # asi 2 minúty; časti: zapis, dve, strata
```

Zostaví aplikáciu, spustí skutočný Worker a prejde ju v okne širokom 390 px. Do projektu nepridáva závislosť. Na GitHube ju spúšťa workflow Skúšobňa. Používa porty 4883 až 4887 (prvý sa mení premennou `SKUSKY_PORT`), takže môže bežať vedľa `skusky/skusky.py`.

- **zapis**: prvé spustenie, editor, fotka, kôš, hľadanie, nákup, dve okná, nové spustenie, export a dovoz, práca bez internetu.
- **dve**: párovanie QR kódom, výmena poznámok, obnova záchranným kódom. Obraz z fotoaparátu je nahradený.
- **strata**: databáza sa odpojí za behu a aplikácia sa z toho musí dostať.

**WebKitGTK nie je iPhone.** Čo sa overiť nedá, je v [skuska-iphone.md](skuska-iphone.md).

## Čo vieme len z dokumentácie (23. 12. 2026)

| Vec | Čo platí | Čo s tým robí aplikácia |
| --- | --- | --- |
| Mazanie po 7 dňoch | Safari zmaže IndexedDB aj pomocný skript webu, ktorého sa človek 7 dní nedotkol; pre aplikáciu na ploche to neplatí ([WebKit](https://webkit.org/tracking-prevention/)). | Povie to pri prvom spustení aj v Nastaveniach. |
| Oddelené úložisko | Aplikácia na ploche nevidí dáta zo Safari ([WebKit](https://webkit.org/tracking-prevention/), [prehľad](https://firt.dev/notes/pwa-ios/)). | Na iPhone najprv ponúkne pridanie na plochu; neskorší návod vysvetlí prenos záchranným kódom. |
| `storage.persist()` | WebKit ho povoľuje podľa vlastného uváženia, napríklad aplikácii na ploche ([WebKit](https://webkit.org/blog/14403/updates-to-storage-policy/)). | Text v Nastaveniach sa riadi odpoveďou. |
| Odpojená databáza | Od iOS 17.4 hlásená chyba „Connection to Indexed Database server lost“; pomáha nové načítanie ([277615](https://bugs.webkit.org/show_bug.cgi?id=277615), oprava [309386](https://bugs.webkit.org/show_bug.cgi?id=309386)). | `app/src/lib/ulozisko.ts` |
| Svietiaca obrazovka | V aplikácii na ploche až od iOS 18.4 ([254545](https://bugs.webkit.org/show_bug.cgi?id=254545)). | Na staršom zhasne, nič iné sa nestane. |
| Okno zdieľania | Otvorí sa len krátko po ťuknutí ([WebKit](https://webkit.org/blog/13862/the-user-activation-api/)). | Po dlhej príprave súboru ponúkne tlačidlo „Uložiť“. |
| `field-sizing` | Až od Safari 26.2 ([Can I use](https://caniuse.com/mdn-css_properties_field-sizing_content)). | `app/src/lib/rastie.ts` |
| Fotoaparát | V aplikácii na ploche si iPhone povolenie nemusí pamätať a pýta sa znova ([215884](https://bugs.webkit.org/show_bug.cgi?id=215884)). | Nič, stačí znova povoliť. |
| Vibrovanie | iPhone ho webu nedovolí ([prehľad](https://firt.dev/notes/pwa-ios/)). | V obchode sa len nezavibruje. |

Či v aplikácii na ploche funguje tlač, sme v dokumentácii nenašli.
