# 0006 – Úsporné odosielanie: čo hneď a čo v dávke

- Stav: prijaté 23. 12. 2026 na pokyn vlastníka: „aplikácie nech neodosielajú údaje po jednom… zmena sa v zariadení prejaví hneď, ale odošle sa v dávke, ktorá je plná a efektívna… nákupné zoznamy musia byť v telefóne okamžite, aby sa nestalo, že sa pôjde na nákup a zoznam príde neskoro.“
- Nahrádza „Zberný čas“ v 0002 §4. Súvisí: 0002 §5, §9, §10.

## Zásady

1. **V zariadení sa zmena ukáže a uloží hneď.** Odosielanie na ňu nikdy nečaká a ona nikdy nečaká na odosielanie.
2. **Rozhoduje, či na zmenu niekto čaká**, nie ako dlho trvá písanie. Čo niekto potrebuje v obchode, ide hneď. Čo si človek píše pre seba, počká.
3. **Pred odchodom ide všetko.** Zatvorenie poznámky, zoznamu, okna, odchod do pozadia, zhasnutie obrazovky a návrat internetu odošlú všetko, čo čaká, bez ohľadu na triedu.
4. **Jedna dávka, jedna obálka na dokument.** Dvadsať položiek pridaných za sebou je jedna obálka, nie dvadsať. Počet obálok je najdrahší (jeden zapísaný riadok navždy, denný strop služby), veľkosť až druhá.

## Triedy (po nezávislej kontrole 23. 12. 2026)

Dve triedy, nie tri. Najviac sa ušetrí pri písaní poznámok: tvoria vyše polovice zapísaných riadkov bežného dňa, zoznamy asi pätinu. Zoznam sa preto kvôli šetreniu nikdy nezdržuje.

| Trieda | Čo sem patrí | Po poslednej zmene | Najneskôr pri nepretržitej práci |
| --- | --- | --- | --- |
| **hneď** | nákupné zoznamy, zdieľanie s rodinou a jeho zrušenie, správa rodiny, trvalé zmazanie | 1,5 s | 6 s |
| **pokojne** | poznámky (vlastné aj spoločné), zošity, štítky, poradie, nastavenia účtu | 45 s | 3 min |

Skrátenie triedy „pokojne“ podľa toho, kto je práve pripojený v tom istom priestore:

| Kto je pripojený | Po poslednej zmene | Najneskôr |
| --- | --- | --- |
| iný **člen rodiny** (rodinný priestor) | 5 s | 20 s |
| len moje druhé zariadenie | 15 s | 60 s |
| nikto | 45 s | 3 min |

- Počet pripojených posiela server **novou správou** `pritomni`, nie poľom v existujúcej (dekodér je prísny; neznámu správu starší klient ignoruje). Nič pri nej nezapisuje. **Kým správa nepríde, klient predpokladá, že niekto pripojený je.**
- **Nákup sám, nikto iný nie je pripojený:** odškrtnutia sa zbierajú 60 s / 3 min. Platí len odškrtnutie v režime v obchode, nie pridanie položky, a len keď je správa o prítomných spoľahlivá. Len čo sa niekto pripojí, platí „hneď“.
- Keď niečo odchádza, vezme so sebou aj ostatné, čo v tom istom priestore čaká a čoho sa človek **aspoň 5 s nedotkol**. Rozpísané ostáva.
- Na počítači odošle čakajúce aj strata zamerania okna.
- Hodnoty sú na jednom mieste v kóde: `packages/jadro/src/siet/planovac.ts`. Plánovač nevie nič o spôsobe prenosu, aby ho mohlo použiť aj priame spojenie zariadení (0007).

### Čo sa pri zavádzaní zmenilo a prečo

1. **Nevezme sa „všetko“, len dopísané.** Rozpísaná poznámka by inak odišla s každou položkou zoznamu a o chvíľu ešte raz.
2. **Našepkávač položiek je „pokojne“.** Pri pridaní položky sa popri zozname zapisuje aj do dokumentu `nakup`; pri triede „hneď“ by každá položka stála dve obálky namiesto jednej.
3. **Prestávka v písaní už nič neodosiela.** Hlavný dôvod dnešných 81 obálok nebol 15-sekundový zber, ale to, že po každých 3 s bez písania sa poznámka poslala hneď. Prestávka odteraz len pustí do editora cudzie zmeny.
4. **E5 nemôže mať zároveň tretinu obálok a text do 20 s.** Kto píše 20 minút bez prestávky a druhý má text vidieť do 20 s, potrebuje najmenej 60 dávok. Prednosť má ten, kto číta; tretina by znamenala čakať 45 až 60 s.

**Hlavný prínos je miesto:** 81 obálok za 20 minút písania je dnes 26 kB na 4 000 znakov, v 7 až 8 dávkach to bude odhadom 6 až 8 kB. Dáta sa na serveri nikdy nemažú, takže toto je najlacnejšia náhrada zhutňovania.

## Aby zoznam nebol v obchode neskoro

1. Počítač pošle zoznam do 1,5 s od poslednej zmeny a pri zatvorení hneď.
2. Telefón sa po otvorení pripája ako prvé, čo robí. Kým to trvá, ukáže uložený stav. Zoznamy sa **nesťahujú zvlášť pred ostatným**: rad okruhu má jedno poradie, podľa ktorého zariadenie vie, že nič nechýba, a dopyt len na zoznamy by ho obišiel. Bežný prírastok od posledného otvorenia je jediná dávka do 1 MB, takže zoznam príde naraz s ním.
3. V zozname a v režime v obchode je pravda o čerstvosti: „Aktuálne“, alebo „Bez internetu, stav z 14:32“. Nikdy netvrdí, že je aktuálny, keď si to neoveril.
4. Kto zoznam píše, vidí, či už odišiel. Ak pri zatváraní niečo neodišlo, aplikácia povie: „Zoznam ešte neodišiel. Nechaj aplikáciu chvíľu otvorenú.“
5. „Ísť nakupovať“ najprv v okamihu dotiahne novinky, ale nikdy na ne nečaká dlhšie než 2 s.
6. Telefón vo vrecku s vypnutou aplikáciou sa sám nezobudí, to web nedovoľuje. Zoznam dostane pri otvorení. Upozornenie „niekto doplnil zoznam“ je vec ďalšej verzie.
7. **Návrat s mŕtvym spojením.** Dnes telefón po návrate čaká 10 s, kým zistí, že spojenie nežije, a dovtedy ukazuje starý zoznam. Preto pri odchode do pozadia po odoslaní spojenie zavrieť (telefón hneď, počítač po 5 minútach) a pri návrate otvoriť nové. „Prítomný“ tak znamená „niekto sa pozerá“.
8. **Slabý signál.** Do stropu spojení (30 za hodinu) sa počítajú len spojenia, na ktoré server odpovedal; inak by telefón v obchode ostal hodinu bez pripojenia. Kým je aplikácia viditeľná a niečo čaká, odstup pokusov je najviac 30 s.
9. **iPhone odoslanie pri skrytí nezaručí.** Nič sa nestratí, ale posledné sekundy môžu odísť až pri ďalšom otvorení. Hlásenie pri odchode sa na telefóne ukázať nedá, preto je pri zozname stály stav (odoslané / čaká). Čerstvosť sa ráta od posledného potvrdeného dočítania radu, nie od otvoreného spojenia.

## Čo to má ušetriť (overí skúška)

Počet obálok, zapísaných a prečítaných riadkov, správ a bajtov pred zmenou a po nej:

| Scenár | Obálok predtým | Obálok teraz | Bajtov teraz | Oneskorenie u druhého |
| --- | --- | --- | --- | --- |
| E1: 30 položiek zapísaných za 4 minúty (s našepkávačom) | 30 a našepkávač | 31 | 14,7 kB | na serveri do 3 s od poslednej |
| E2: nákup sám, 30 odškrtnutí za 25 minút | 30 | **7** | 4,0 kB | kto sa pripojí, dostane ich hneď |
| E3: nákup dvoch ľudí naraz, 30 odškrtnutí, signál s oneskorením 200 ms | 30 | 30 | 11,5 kB | najviac 1,9 s |
| E4: vlastná poznámka písaná 20 minút | 81 (26 kB) | **7** | **7,8 kB** | po zatvorení hneď |
| E5: spoločná poznámka, ktorú druhý práve číta, 20 minút | 82 | 57 | 21,4 kB | najviac 16,5 s |

„Predtým“ zmerala nezávislá kontrola proti Miniflare, „teraz“ testy E1 až E5 v `packages/jadro/test/odosielanie.test.ts` proti serveru v pamäti s rovnakým scenárom. Jedna obálka je jeden zapísaný riadok. Testy sú trvalá stráž: padnú, keď počet obálok stúpne alebo zoznam príde neskoro.

Podmienky:
- **E1:** zoznam je na serveri do 3 s od poslednej položky. Šetriť sa tu nemá: položky sú 8 s od seba a spojiť by ich vedel len odklad, v ktorom človek zaklapne počítač.
- **E2:** najviac 12 obálok; po pripojení druhého do 3 s.
- **E3:** druhý vidí odškrtnutie do 3 s pri 95 zo 100.
- **E4:** najviac 10 obálok.
- **E5:** najviac jedna dávka za 20 s, druhý vidí text do 20 s.
- Nič sa nestratí pri páde, zhasnutí obrazovky ani výpadku siete tesne pred odoslaním, a „Všetko odoslané“ nikdy neklame (S2 s odchodmi do pozadia, S24, S37, E6, E11).

## Koľko ľudí to unesie

Zmerané a spočítané kontrolou pre dnešný kód (docs/kontroly/2026-12-23-kapacita-a-odosielanie.md): bezplatný plán bezpečne asi 300 ľudí denne, 5 USD mesačne asi 1 000, potom 1 až 3 USD mesačne za každých ďalších 1 000. Prvé dôjde miesto.
