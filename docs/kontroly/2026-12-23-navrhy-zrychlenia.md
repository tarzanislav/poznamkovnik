# Návrhy na zrýchlenie jadra (na neskôr)

Zmerané 23. 12. 2026 pri kontrole prístupnosti na účte s 2 000 poznámkami, jeden beh na vývojovom stroji; na lacnom telefóne je to asi šesťkrát pomalšie. Nič z toho nehorí. Čísla treba pred prácou zmerať znova.

| # | Kde | Zmerané | Čo by sa dalo urobiť | Na čo pozor |
| --- | --- | --- | --- | --- |
| 1 | Prvé stiahnutie aplikácie | Loro má 986 kB z asi 1 240 kB. Na „pomalom 3G“ je to okolo 20 z 28 sekúnd pred prvou poznámkou (dopočítané z veľkosti, nie zmerané). | Založiť účet (`novyUcet`) bez čakania na Loro: kľúče ho nepotrebujú, prvý dokument vznikne, až keď sa stiahne. | Medzi tým nesmie obrazovka sľubovať, že je niečo uložené. Pád v tom okamihu musí skončiť čistým zariadením alebo hotovým účtom. |
| 2 | Každé otvorenie, `nacitajZariadenie()` | asi 100 zo 606 ms procesora, z toho `kluceUctu` 64 ms | Verejné kľúče uložiť vedľa tajných; vlastné osvedčenie a kartu overiť až po prvom vykreslení. | Uložený verejný kľúč, ktorý k tajnému nepatrí, by sa prejavil až podpisom, ktorý nikto neprijme. Overiť ho treba skôr, než sa čokoľvek odošle. Posúdiť spolu s 0003. |
| 3 | Prvé hľadanie, `nacitajObsah()` | asi 395 z 1 450 ms: kvôli textu sa stavia celý dokument Loro | Holý text uložiť do riadku dokumentu pri zápise. | Väčší riadok sa pri písaní prepisuje celý a riadky sú všetky v pamäti. Text preto radšej do vlastného obchodu; to je krok schémy (0001 §7). |

**Body 1 až 3 sú vyriešené**, bod 2 inak, než sa tu navrhuje: verejné kľúče sa neukladajú, počíta ich prehliadač a overujú sa pred otvorením. Bod 3 nepotreboval krok schémy. Čísla a dôvody sú v [2026-12-23-prve-otvorenie.md](2026-12-23-prve-otvorenie.md).

Hotové: pri zmene jedného záznamu sa už neprechádzajú všetky riadky, vymení sa len ten jeden (`CeleDokumenty.#vymen`, test U17).
