# Prístupnosť a slabší telefón: čo sa zmeralo a opravilo

23. 12. 2026. Cieľ: aby appku pohodlne používali aj starí rodičia a ľudia so starším lacným telefónom. Norma: WCAG 2.2 AA.

## Slabší telefón

Skutočný Chrome 158, okno 360 × 720, procesor spomalený 6×, ostrá zostava stlačená rovnako ako na Cloudflare (brotli 4). „Pred“ je `vyvoj` pred týmito úpravami, „po“ je `03556e2`. Behy sa striedali (pred, po, po, pred …) nad tými istými poznámkami, tri z každého; v tabuľke je stredná hodnota. **Stroj nebol v pokoji:** zaťaženie bolo 2,9 až 8,6 na dvoch jadrách, na oboch stranách podobné. Jednotlivé behy sa preto líšia až dvojnásobne; platí pomer, nie absolútny čas.

| Bez siete, ms | 50 poznámok | 500 poznámok | 2 000 poznámok |
| --- | --- | --- | --- |
| Otvorenie, kým vidno poznámky | 3 999 → 3 565 | 7 707 → 3 060 | 13 750 → 5 108 |
| Najpomalšie písmeno v poznámke | 328 → 272 | 1 536 → 168 | 5 336 → 240 |
| Bežné písmeno v poznámke | 72 → 48 | 56 → 56 | 88 → 64 |
| Písmeno v hľadaní, najpomalšie | 1 104 → 336 | 2 320 → 384 | 7 920 → 400 |
| Otvorenie poznámky | 1 371 → 707 | 1 804 → 607 | 5 889 → 929 |
| Návrat na zoznam | 649 → 488 | 1 828 → 625 | 12 022 → 689 |
| Z nákupov na poznámky | 1 085 → 620 | 3 220 → 417 | 9 732 → 506 |
| Z poznámok na nákupy (150 vecí) | 1 793 → 1 262 | 2 653 → 1 379 | 2 139 → 1 434 |
| Odškrtnutie veci (150 vecí) | 584 → 368 | 888 → 200 | 608 → 360 |
| Najhoršia snímka pri posúvaní | 33 → 83 | 67 → 83 | 67 → 117 |
| Pamäť okna, MB | 178 → 175 | 232 → 185 | 340 → 186 |

| Prvé otvorenie, „pomalé 3G“ (400 kbit/s, odozva 400 ms) | pred → po |
| --- | --- |
| Prvý obsah na obrazovke | 3,1 → 2,9 s |
| Dá sa ťuknúť na „Začať písať“ | 8,2 → 8,0 s |
| Po ťuknutí vidno poznámky | 30,4 → 30,5 s |
| Stiahnuté dovtedy | 1 278 → 1 247 kB |

**Čo sa nezlepšilo:**

- Prvé otvorenie na pomalej sieti. Z 1 247 kB je 986 kB Loro (WebAssembly) a bez neho sa dnes účet nezaloží. Aplikácia aspoň po troch sekundách povie, že sa sťahuje celá len raz a že to môže trvať aj minútu. Návrh pre jadro je v [2026-12-23-navrhy-zrychlenia.md](2026-12-23-navrhy-zrychlenia.md).
- Najhoršia snímka pri posúvaní je o niečo dlhšia, lebo riadky sa dopĺňajú až pri posúvaní. Bežná snímka ostala pri 17 až 33 ms.

**Päť najväčších bŕzd, všetky v `app/`:** formát dátumu sa vyrábal pre každý riadok znova (najviac zo všetkého); vykresľovali sa všetky poznámky a veci naraz (teraz 40 a ďalšie po 12, `lib/postupne.svelte.ts`); všetky obrazovky boli v prvom súbore (teraz sa načítajú, keď je voľno); slovník vecí sa pripravoval pri každom štarte a prehľadával pri každom odškrtnutí; zvýrazňovanie nájdeného rozkladalo aj znaky bez diakritiky.

**Strop veľkosti** (`app/zostavenie/velkost.ts`): zostavenie padne, keď časť po stlačení prerastie. Dnes: prvá obrazovka 187 z 200 kB, ostatné obrazovky a texty 204 z 225, WebAssembly 986 z 1 050, písmo 127 z 140, obrázky 510 z 560.

## Prístupnosť

Nástroj axe-core 4.14.1 (mimo repozitára) na 58 stavoch obrazoviek a okien, potom ručne klávesnica, strom prístupnosti Chrome, veľké písmo, vysoký kontrast.

Farby sa kontrolovali vo vzhľadoch salvia, pastel a grafit, vo dne aj v noci, na 360 aj 1280 bodoch: **žiadna chyba kontrastu.** Miesta, kde automat nevie rozhodnúť, prepočíta `app/test/kontrast.test.ts`; našlo sa tak jedno: nájdené slovo v ukážke textu malo v troch vzhľadoch 4,38 až 4,46 : 1. Dostalo hlavnú farbu textu, paleta sa nemenila. Vo výsledku ostáva jediný nález, pás „Ukážka“, ktorý v ostrej aplikácii nie je.

| Závažnosť | Čo bolo zle | Teraz |
| --- | --- | --- |
| vysoká | Oznam „nepodarilo sa uložiť“ ležal pod otvoreným oknom: nevidno ho, neťukne sa naň, čítačka ho neprečíta | je v najvrchnejšom okne |
| vysoká | Písmo 200 % na 320 bodoch: „Nastavenia“ mimo obrazovky, prvé spustenie, záchranný kód a čísla na spárovanie sa museli posúvať do strany, odkaz „Prejsť na obsah“ ležal na tlačidlách | nič netrčí do strany; stráži časť `r` skúšobne v piatich jazykoch |
| vysoká | Kôš neukazoval zmazané nákupné zoznamy, hoci oznam aj stránka o súkromí hovorili, že tam sú | ukazuje ich a dajú sa vrátiť |
| stredná | „Späť“ po zmazaní svietilo 9 s a po čase ticho nič neurobilo | 30 s, pod prstom alebo fokusom čaká; keď je neskoro, povie to |
| stredná | Fokus sa po zmene obrazovky, zatvorení ponuky alebo odškrtnutí stratil na začiatok stránky | pokračuje na nadpise, riadku alebo ďalšej veci |
| stredná | Kroky párovania sa menili bez slova | čítačka ich povie, každý raz |
| stredná | Skratka na samotné písmeno N (WCAG 2.1.4); Ctrl + K nešlo na ruskej klávesnici | Alt + N; skratky sú vypísané v Nastaveniach |
| stredná | iPhone neprenášal veľkosť textu z Nastavení | prenáša sa, najviac dvojnásobok |
| nižšia | Polia a vybraná možnosť sa odlišovali len bledou plochou; vynútené farby a vyšší kontrast nemali vlastné pravidlá | obrys 3 : 1, `styl/kontrast.css` |
| nižšia | Farebné krúžky mali na 360 bodoch šírku 41 bodov | dva riadky, aspoň 44 |
| nižšia | Oznam ležal na poslednom riadku zoznamu a nedalo sa naň ťuknúť | pod zoznamom pribudne miesto; stráži časť `r` |
| nižšia | Okno len s textom sa v Safari klávesnicou neposunulo | dostane fokus |
| nižšia | Názvy −, +, dvojité čítanie počtu, úrovne nadpisov, chýbajúci názov stránky | opravené |

## Neoverené a otvorené

- **Skutočná čítačka** (TalkBack, VoiceOver) a skutočný starý telefón. Strom prístupnosti a poradie ohlásení sa čítali v Chrome; hlas nikto nepočul. Zoznam je nižšie.
- **Veľkosť textu z iPhonu** sa prepočítava podľa `-apple-system-body`; výpočet má test, na iPhone to nikto nevidel.
- Čierna a farebná téma vynútená systémom sa skúšala len v napodobení Chrome, nie vo Windows.
- „Späť“ má dva významy: šípka hore vedie na predošlú obrazovku, tlačidlo v ozname vráti zmazané. Pre staršieho človeka by bolo jasnejšie „Vrátiť“. Zmena názvu je na rozhodnutí vlastníka.

## Čo vyskúšať na telefóne

1. Najväčšie písmo v Nastaveniach telefónu (iPhone aj Android), potom otvoriť appku: text sa má zväčšiť sám a nič nemá trčať do strany.
2. Zapnúť čítačku. Pridať člena rodiny od kódu po „Pripojené“ bez pozerania: má povedať každý krok aj čísla po jednej číslici.
3. S čítačkou odškrtnúť tri veci za sebou: má povedať názov, stav a koľko ostáva, každé raz.
4. Zmazať vec zo zoznamu a chvíľu počkať: „Späť“ má svietiť pol minúty a pod prstom nezmiznúť.
5. Najstarší telefón v rodine, stovky poznámok: otvorenie, písanie, posúvanie zoznamu.
