# 0026 – Hĺbka, farebné znaky častí a vzhľad Krajina

- Stav: želanie vlastníka z 31. 12. 2026, hotové vo vetve verzie 0.6.0.
- **Povedal vlastník:** aplikácia je plochá a málo farebná. Hlavné menu má byť svieže a krásne, textové bloky plastickejšie s jemným tieňom, „ale nie taký, že tam bude príliš veľa farieb, tak akurát“. Obrázky k tomu nakreslil ChatGPT podľa našich zadaní (`docs/obrazky/`).

## Hĺbka

Hodnoty sú len v `app/src/styl/tokeny.css`, kto ich dostane, hovorí `hlbka.css`:

| Premenná | Čo je to |
|---|---|
| `--tien-1` | leží: karta, pole na pridávanie, vybraný riadok menu |
| `--tien-2` | vystupuje: tlačidlo, štítok, dlaždica, vybraná možnosť |
| `--tien-3` | vznáša sa: okno, ponuka, oznam |
| `--hrana` | svetlá horná hrana |
| `--vtlacene` | priehlbina: pole, dráha prepínača, stlačené tlačidlo |
| `--povrch`, `--lesk`, `--lesk-pera` | jemný prechod karty, tlačidla a hlavného tlačidla |
| `--ziara`, `--stol-dole` | prechod pozadia |

- Tieň má celá karta, nikdy riadok zoznamu. Neanimuje sa a pozadie sa nerozmazáva, aby lacný telefón nesekal.
- Pri zapnutom vyššom kontraste sa z tieňov stanú čiary, vynútené farby a tlač ich nemajú (`kontrast.css`).
- **Grafit** ostáva čistý list bez kariet: hĺbku majú len tlačidlá, vybrané veci a okná. **Čiernobiela** má hĺbku, ale znaky aj kresby sú v nej sivé.
- Lístky vo Windows `hlbka.css` nemajú, vyzerajú ako doteraz.
- Kontrast textu na všetkých prechodoch a leskoch a prúžku v menu stráži `app/test/kontrast.test.ts`.

## Farba časti

Každá časť má jednu farbu dlaždice (`.c-<id>` v `tokeny.css`) a jeden obrázok (`menu-<id>.webp`, zástupca `menu-<id>.svg`). Ten istý znak (`prvky/ZnakCasti.svelte`) je v menu, pri nadpise obrazovky, pri bloku na Prehľade, v rýchlom zápise a vo výbere častí. Farba dlaždice je zámerne iná než hlavná farba obrázka, aby z nej vystúpil, a susedia v menu sa nepodobajú.

- Vybraná časť sa pozná aj bez farby: prúžok, tučný názov a vystúpený riadok alebo dlaždica.
- Znaky menu sú v základnej inštalácii, ostatné kresby prídu, až keď ich niekto vidí. Do prvej obrazovky nepribudli ako kód.
- Čiarové ikony ostávajú na malých ovládacích tlačidlách. Maľované nástroje sú len pri riadkoch v Nastaveniach a v oknách (`prvky/Nastroj.svelte`).

## Pozdrav na Prehľade

Kresba podľa času (ráno, deň, večer, od 22:00 noc); 24. až 26. 12. a 31. 12. sviatočná, v deň narodenín niekoho z Dôležitých dní oslava. Stojí vedľa textu. Prednosť má dátum: keď na kresbu nezostane dosť miesta, nie je tam.

## Vzhľad Krajina

Základ je šalvia, pod kartami je maľovaná krajina, ktorá sa mení sama: jar od 1. 3., leto od 1. 6., jeseň od 1. 9., zima od 1. 12., každá vo dne a v noci. Obdobie určuje jediné miesto, `app/src/lib/krajina.ts`. V noci majú karty neutrálnu tmavú, lebo krajina je raz fialová, raz tyrkysová, hnedá alebo modrá. Stiahne sa len obrázok, ktorý práve vidno.
