# Prvé otvorenie, bežné otvorenie a prvé hľadanie: čo sa zmeralo a zrýchlilo

23. 12. 2026. Nadväzuje na [návrhy na zrýchlenie](2026-12-23-navrhy-zrychlenia.md). „Pred“ je `vyvoj` f6f6232, „po“ vetva `praca/rychlost`.

**Podmienky:** Chrome 158 bez okna, 360 × 720, procesor spomalený 6×, ostrá zostava. Behy pred a po sa striedali; v tabuľke je stredná hodnota, v zátvorke najmenej a najviac. Stroj má 2 jadrá a pracovali na ňom aj iní, záťaž je pri každej tabuľke. Skutočný telefón ani skutočný server Cloudflare sa nemerali.

## Prvé otvorenie na „pomalom 3G“ (400 kbit/s, odozva 400 ms)

Sedem behov z každého, záťaž 0,6 až 2,5, súbory stlačené brotli 4. Skúška ťukne hneď, ako sa tlačidlo ukáže.

| | pred | po |
| --- | --- | --- |
| Prvý obsah na obrazovke | 6,2 s (5,9–6,5) | 3,1 s (3,1–3,2) |
| Dá sa ťuknúť na „Začať písať“ | 6,3 s (6,1–6,6) | 3,3 s (3,1–3,6) |
| **Dá sa písať** | **28,0 s** (27,8–28,6) | **6,2 s** (6,0–6,3) |
| Napísaný text je uložený v zariadení | – | 6,5 s (6,4–6,7) |
| Celá aplikácia | 28,0 s (27,9–28,6) | 27,5 s (27,3–28,0) |
| Stiahnuté do uvítania / spolu | 193 / 1 250 kB | 92 / 1 258 kB |

Celkový čas sťahovania sa nezmenil: Loro má stále 986 kB. Zmenilo sa, že sa naň nečaká.

## Bežné otvorenie a prvé hľadanie, 500 poznámok, bez siete

Deväť behov z každého.

| ms | pred | po |
| --- | --- | --- |
| Otvorenie, poznámky odoslané (záťaž 1,3–1,6) | 1 902 (1 710–2 359) | 1 673 (1 423–1 866) |
| Otvorenie, nič neodoslané (záťaž 1,5–3,2) | 1 788 (1 464–2 098) | 1 563 (1 412–1 821) |
| Prvé hľadanie hneď po otvorení, poznámky odoslané | 6 459 (5 520–9 453) | **386** (354–474) |
| Prvé hľadanie, nič neodoslané | 7 456 (4 730–9 456) | 7 192 (5 133–12 018) |

Otvorenie je rýchlejšie asi o osminu, nie viac; rozsahy sa prekrývajú. Prvé výsledky z názvov a začiatkov textov boli do 0,2 s aj predtým, čísla sú za úplné výsledky.

## Čo sa zmenilo

1. **Účet nečaká na Loro.** Účet sa uloží jedným zápisom do úschovy. Kto ťukne skôr, než sa stiahne zvyšok, píše na jednoduchej obrazovke; „uložené“ sa ukáže, až keď to úložisko potvrdí. Zostava je rozdelená: prvá obrazovka 86 kB namiesto 187.
2. **Nájdená staršia chyba:** pád medzi uložením účtu a jeho prvým dokumentom nechal účet, ktorého záchranný kód nemal na serveri zálohu, a nič to neohlásilo. Okno trvalo zlomok sekundy, po rozdelení by trvalo pol minúty. Úschova si preto pamätá, ktorý kód k novému účtu patrí (`novy_kod`, testy U21 až U23).
3. **Vlastné kľúče pri štarte** počíta prehliadač a pred otvorením ich porovná s kartou a osvedčením (0003 §2, test K11). Kľúč autora sa nepočíta pri každom štarte a prvých riadkov zoznamu je 16 namiesto 40.
4. **Texty na hľadanie** sú uložené v obchode `miestne` bez kroku schémy (0001 §7, test U24).

## Čo sa zámerne neurobilo

- **Menšia alebo delená zostava Loro:** balík ponúka jedinú, vlastná by nebola podpísaná.
- **Silnejšie stlačenie** (brotli 11): 796 namiesto 986 kB, na pomalom 3G asi 4 s. Nedalo sa overiť, či Cloudflare podá vopred stlačený súbor, bez nasadenia; po bode 1 na to už človek nečaká.
- **Uložený verejný kľúč overený až po vykreslení:** do overenia by aplikácia mohla otvoriť iný, prázdny priestor.
- **Texty neodoslaných poznámok:** nedá sa bezpečne zistiť, či ich medzitým nezmenila staršia verzia aplikácie. Kto je dlho bez servera, hľadá prvý raz rovnako pomaly ako doteraz.

## Skúšky, ktoré popri tom padli

- **U14:** WebCrypto počíta v skutočnom čase a riadený čas skúšky medzitým prebehol o minútu. Zakladanie účtu padalo 3-krát zo 60 v pokoji a 21-krát zo 60 pod záťažou. Čas teraz počas výpočtu stojí (`test/pomocky/skutocna-praca.ts`); po oprave 0 zo 150 na každej z troch úrovní záťaže.
- **U24:** skúška reštartovala zariadenie tak často, že narazilo na 30 spojení za hodinu (0002 §9).
- U14 aj U24 potom prešli 20 z 20 v pokoji aj pri ôsmich procesoch zaťažujúcich dve jadrá.
- **Časť `u` skúšobne** padla na GitHube v dvoch zo štyroch behov: obnovenie stránky hneď po uložení poznámky sa nikdy nezačalo. Zatvorené okno sa v aplikácii vracia o krok v histórii (`cesta.svelte.ts`) a keď ten krok príde do práve začatého obnovenia, prehliadač obnovenie zruší. Miestne sa to zopakovalo pri kroku oneskorenom o 64 až 96 ms (4 z 25 oneskorení); keď skúška na ten krok počká, 0 z 25. Aplikácia sa tak správala aj predtým a nič sa tým nestratí: kto obnoví stránku do desatiny sekundy po zatvorení okna, musí to urobiť znova. Jedno miesto to však robilo vždy: „Načítať znova“ v okne o odpojenom úložisku zatvorilo okno a nenačítalo nič, až druhé ťuknutie v ozname pomohlo. Opravené 23. 12. (`nacitajStranku` v `cesta.svelte.ts`), stráži to časť `strata` v `skusky/webkit.py`.

## Neoverené a otvorené

- Safari a starší prehliadač bez kriviek Ed25519 a X25519: cesta cez `@noble` má test, v skutočnom starom telefóne ju nikto neskúšal.
- Obrazovka prvého zápisu na iPhone s klávesnicou a so skutočnou čítačkou.
