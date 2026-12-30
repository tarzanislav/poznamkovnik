# 0023 – Lístok s poznámkou na ploche Windows

- Stav: návrh z 31. 12. 2026, čaká na súhlas koordinátora. Želanie vlastníka: „lístok s poznámkou na ploche Windows, to chcem“.
- Odpovedá na otázky z 0015 („Lístky na ploche: čo overiť prototypom“). Drží sa 0002 §4.4 (jadro beží raz) a 0003 §8 (úschova).
- **Len Windows.** Na webe ani v Androide z toho nie je ani kód, ani text.

## Čo človek dostane

| Lístok vie | Lístok nevie |
| --- | --- |
| ukázať jednu poznámku alebo jeden nákupný zoznam | dve veci naraz, zošit, pripomienky, recept |
| písať do poznámky v tom istom editore ako v aplikácii, odškrtávať úlohy, krok späť | zmeniť názov, zošit a štítky, ukázať fotky; lístok povie, že fotky sú v aplikácii, a otvorí ju |
| na nákupe odškrtnúť vec a pridať ďalšiu | meniť množstvo, mazať, vyprázdniť kúpené |
| posunúť sa myšou za hlavičku alebo šípkami, zmeniť veľkosť, jednu z ôsmich farieb vzhľadu | priehľadnosť a obrázok v pozadí: text je vždy na nepriehľadnom papieri s kontrastom ako inde |
| ostať na ploche so zavretým hlavným oknom aj po Windows + D | ostať, keď človek Poznámkovník ukončí; vtedy zmiznú aj lístky |

Prilepí sa cez tri bodky pri poznámke a pri zozname: „Prilepiť na plochu“, najviac desať. Krížik, Alt + F4 a „Zložiť z plochy“ ho zložia, poznámka ostane. Kto prilepí prvý a nemá zapnuté „Spúšťať s Windows“, dostane ponuku zapnúť to; bez toho by lístky po zapnutí počítača neboli.

## Ako to funguje

1. **Lístok je samostatné okno s vlastnou malou stránkou** (`app/listok.html`, `app/src/listok`). Jadro, úložisko, kľúče ani internet nemá.
2. **Obsah mu posiela hlavné okno a ono aj ukladá.** Správy idú cez Rust (`listky.rs`), ktorý ich len podáva a nečíta. Tvar správ je v `app/src/listok/spravy.ts`.
3. **Poznámka:** lístok má vlastnú kópiu dokumentu, do nej píše obyčajný editor a zmeny posiela hlavnému oknu. To ich dá uložiť jadru (`OtvorenaPoznamka.prijmi`) a až potom ich potvrdí. Kým potvrdenie nepríde, lístok posiela znova všetko, čo potvrdené nie je, a po štyroch sekundách to povie.
4. **Ten istý riadok na dvoch miestach naraz:** zlúči sa ako z dvoch zariadení, oba texty ostanú. Krok späť na lístku berie späť len to, čo sa napísalo na lístku.
5. **Nákup:** lístok dostane hotový zoznam v tom istom poradí ako v Nákupoch a pýta sa „odškrtni“ a „pridaj“.

## Práva okna

| Vec | Rozhodnutie |
| --- | --- |
| príkazy | štyri vlastného doplnku `listok`: pripojiť sa, povedať správu hlavnému oknu, ťahať a posunúť **seba**. Z hlavného okna nič, ani úschovu; overuje to test na skutočnom Windows. |
| adresa | vlastná, `https://listok.localhost`. Preto nevidí databázu, `localStorage` ani stránku hlavného okna. |
| pravidlá stránky | žiadny internet, žiadne cudzie súbory; Rust mu vydá len `listok.html` a `/assets` |
| čo smie žiadať | hlavné okno mu neverí: správu overí a urobí ju len s vecou, ktorá je na tom lístku. Lístok nemôže povedať, ktorej poznámky sa zmena týka. |
| názov okna | „Lístok na ploche“; vidia ho aj iné programy, preto v ňom názov poznámky nie je |

**Prečo nie jednoduchšie okno, do ktorého kreslí priamo hlavná stránka.** Bolo postavené a zmerané prvé: desať lístkov malo navyše len 82 MB a nebolo treba posielať nič. Windows však jeho volania nevie odlíšiť od hlavného okna: **príkaz na čítanie úschovy z lístka prešiel.** To je proti 0015 bod 6, preto sa nepoužilo.
