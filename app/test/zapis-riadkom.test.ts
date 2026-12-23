// SPDX-License-Identifier: MPL-2.0
// Zápis jedným riadkom: veľká tabuľka viet v piatich jazykoch. Je streda 23. 12. 2026, 14:19.
//
// Riadok je „veta | deň | čas | opakovanie | názov“. Viac možností oddeľuje /, prázdne = v texte nie je.
// Opakovanie je skrátené: D, W, M, Y a interval, potom dni (MO,WE), poradie v mesiaci (1MO, -1FR) alebo deň v mesiaci (#15).
// Vety bez údajov sú rovnako dôležité ako tie s nimi: aplikácia si nesmie domýšľať.
import { describe, expect, it } from 'vitest'
import { nazovBez, rozpoznaj } from '../src/moduly/pripomienky/rozpoznaj'
import type { Jazyk } from '../src/texty/jazyky'

const TERAZ = new Date(2026, 11, 23, 14, 19)

const VETY: Readonly<Record<Jazyk, string>> = {
  sk: `
zajtra 7:00 zobrať kostým | 2026-12-24 | 07:00 | | Zobrať kostým
Zajtra o 7:00 zobrať kostým | 2026-12-24 | 07:00 | | Zobrať kostým
zobrať kostým zajtra 7:00 | 2026-12-24 | 07:00 | | Zobrať kostým
každý prvý pondelok 18:00 krúžok | | 18:00 | M 1MO | Krúžok
kazdy prvy pondelok 18:00 kruzok | | 18:00 | M 1MO | Kruzok
o dva týždne zubár o pol deviatej | 2027-01-06 | 08:30 | | Zubár
o dva tyzdne zubar o pol deviatej | 2027-01-06 | 08:30 | | Zubar
14. 1. 8:30 zubár | 2027-01-14 | 08:30 | | Zubár
14.1. zubár | 2027-01-14 | | | Zubár
14.1 zubár | 2027-01-14 | | | Zubár
14.01.2027 8.30 hod zubár | 2027-01-14 | 08:30 | | Zubár
zubár 14. januára o 8.30 | 2027-01-14 | 08:30 | | Zubár
20. 12. výročie | 2027-12-20 | | | Výročie
29. 2. narodeniny | 2028-02-29 | | | Narodeniny
pozajtra zaplatiť nájom | 2026-12-25 | | | Zaplatiť nájom
dnes večer zavolať mame | 2026-12-23 | 18:00 | | Zavolať mame
zajtra ráno odniesť papier | 2026-12-24 | 08:00 | | Odniesť papier
večer o siedmej kino | | 19:00 | | Kino
o siedmej večer kino | | 19:00 | | Kino
zajtra o piatej poobede kaderníčka | 2026-12-24 | 17:00 | | Kaderníčka
stretnutie zajtra o piatej | 2026-12-24 | 05:00/17:00 | | Stretnutie
stretnutie o 7 | | 07:00 | | Stretnutie
o trištvrte na deväť autobus | | 08:45 | | Autobus
zajtra o štvrť na desať lekár | 2026-12-24 | 09:15 | | Lekár
o pol jednej obed s Janou | | 12:30 | | Obed s Janou
o pol druhej porada | | 01:30/13:30 | | Porada
o 5 minút vypnúť rúru | 2026-12-23 | 14:24 | | Vypnúť rúru
o hodinu vyvesiť prádlo | 2026-12-23 | 15:19 | | Vyvesiť prádlo
o pol hodiny vybrať koláč | 2026-12-23 | 14:49 | | Vybrať koláč
o 3 dni zaliať kvety | 2026-12-26 | | | Zaliať kvety
o mesiac výmena oleja | 2027-01-23 | | | Výmena oleja
o rok obnoviť pas | 2027-12-23 | | | Obnoviť pas
v piatok 15:30 kominár | 2026-12-25 | 15:30 | | Kominár
vo štvrtok lekár | 2026-12-24 | | | Lekár
v stredu plávanie | 2026-12-23/2026-12-30 | | | Plávanie
v stredu 9:00 plávanie | 2026-12-30 | 09:00 | | Plávanie
v pondelok 28. 12. odovzdať kľúče | 2026-12-28 | | | Odovzdať kľúče
v pondelok 29. 12. odovzdať kľúče | 2026-12-28/2026-12-29 | | | Odovzdať kľúče
budúci piatok návšteva | 2026-12-25/2027-01-01 | | | Návšteva
budúci pondelok návšteva | 2026-12-28 | | | Návšteva
cez víkend upratať pivnicu | 2026-12-26/2026-12-27 | | | Upratať pivnicu
o dva týždne v pondelok kontrola | 2027-01-04 | | | Kontrola
odovzdať projekt do piatku | 2026-12-25 | | | Odovzdať projekt do piatku
byť doma pred 17:00 | | 17:00 | | Byť doma pred 17:00
zajtra 8:00 – 9:30 porada | 2026-12-24 | 08:00 | | 8:00 – 9:30 porada
od 14. 1. do 16. 1. lyžovačka | 2027-01-14 | | | Od 14. 1. do 16. 1. lyžovačka
každý deň 7:00 lieky | | 07:00 | D | Lieky
každé ráno tabletka | | 08:00 | D | Tabletka
lieky denne 8:00 | | 08:00 | D | Lieky
každý pondelok a stredu 16:00 tréning | | 16:00 | W MO,WE | Tréning
každý utorok, štvrtok a sobotu cvičiť | | | W TU,TH,SA | Cvičiť
každý druhý pondelok smeti | | | W2 MO/M 2MO | Smeti
každý druhý pondelok v mesiaci schôdza | | | M 2MO | Schôdza
každý druhý deň zaliať | | | D2 | Zaliať
každé dva týždne smeti | | | W2 | Smeti
raz za 3 mesiace filter | | | M3 | Filter
posledný piatok v mesiaci výkaz | | | M -1FR | Výkaz
každého 15. zaplatiť internet | | | M #15 | Zaplatiť internet
15. v mesiaci nájom | | | M #15 | Nájom
posledný deň v mesiaci nájom | | | M #-1 | Nájom
každý pracovný deň 6:30 vstať | | 06:30 | W MO,TU,WE,TH,FR | Vstať
každý rok 14. 1. výročie | 2027-01-14 | | Y | Výročie
pripomeň mi zajtra zaplatiť škôlku | 2026-12-24 | | | Zaplatiť škôlku
zajtra zavolať, že v piatok neprídem | 2026-12-24/2026-12-25 | | | Zavolať, že v piatok neprídem
kúpiť mlieko 1.5 l | | | | Kúpiť mlieko 1.5 l
kúpiť 6 vajec | | | | Kúpiť 6 vajec
kniha o druhej svetovej vojne | | | | Kniha o druhej svetovej vojne
článok o 7 divoch sveta na čítanie | | | | Článok o 7 divoch sveta na čítanie
lístok do Dunajská Streda | | | | Lístok do Dunajská Streda
recept na 3 dni dopredu pre deti | | | | Recept na 3 dni dopredu pre deti
zaplatiť 25,50 € za obedy | | | | Zaplatiť 25,50 € za obedy
lieky 3x denne | | | | Lieky 3x denne
telefón 0905 123 456 | | | | Telefón 0905 123 456
nákup na Veľký piatok do kostola | | | | Nákup na Veľký piatok do kostola
spýtať sa na dnešný obed | | | | Spýtať sa na dnešný obed
lístky do divadla na 14. 1. | 2027-01-14 | | | Lístky do divadla na 14. 1.
úloha na zajtra | 2026-12-24 | | | Úloha na zajtra
14. – 16. 1. lyžovačka | 2027-01-14 | | | 14. – 16. 1. lyžovačka
v pondelok a v stredu cvičiť o 9:00 | 2026-12-28/2026-12-30 | 09:00 | | V pondelok a v stredu cvičiť
26.12. o 10tej omša | 2026-12-26 | 10:00 | | Omša
silvester o 24:00 | | | | Silvester o 24:00
o 5 minút osem autobus | | | | O 5 minút osem autobus
večerné šaty do čistiarne | | | | Večerné šaty do čistiarne
prečítať 14. kapitolu | | | | Prečítať 14. kapitolu
kúpiť zošit 524 | | | | Kúpiť zošit 524
verzia 2.1.3 nefunguje | | | | Verzia 2.1.3 nefunguje`,
  cs: `
zítra 7:00 vzít kostým | 2026-12-24 | 07:00 | | Vzít kostým
zitra v 7:00 vzit kostym | 2026-12-24 | 07:00 | | Vzit kostym
zítra v 7 zubař | 2026-12-24 | 07:00 | | Zubař
zítra v sedm zubař | 2026-12-24 | 07:00 | | Zubař
každé první pondělí v 18:00 kroužek | | 18:00 | M 1MO | Kroužek
za dva týdny zubař v půl deváté | 2027-01-06 | 08:30 | | Zubař
14. 1. 8:30 zubař | 2027-01-14 | 08:30 | | Zubař
14. ledna zubař v 8.30 | 2027-01-14 | 08:30 | | Zubař
5. července 2027 dovolená | 2027-07-05 | | | Dovolená
5. června dovolená | 2027-06-05 | | | Dovolená
pozítří zaplatit nájem | 2026-12-25 | | | Zaplatit nájem
dnes večer zavolat mámě | 2026-12-23 | 18:00 | | Zavolat mámě
dneska ve čtvrt na devět večer film | 2026-12-23 | 20:15 | | Film
zítra odpoledne kadeřnice | 2026-12-24 | 15:00 | | Kadeřnice
schůzka zítra v pět | 2026-12-24 | 05:00/17:00 | | Schůzka
ve tři čtvrtě na devět autobus | | 08:45 | | Autobus
v 19 hodin koncert | | 19:00 | | Koncert
za 5 minut vypnout troubu | 2026-12-23 | 14:24 | | Vypnout troubu
za hodinu pověsit prádlo | 2026-12-23 | 15:19 | | Pověsit prádlo
za půl hodiny vyndat koláč | 2026-12-23 | 14:49 | | Vyndat koláč
za 3 dny zalít kytky | 2026-12-26 | | | Zalít kytky
za týden kontrola | 2026-12-30 | | | Kontrola
za měsíc výměna oleje | 2027-01-23 | | | Výměna oleje
v pátek 15:30 kominík | 2026-12-25 | 15:30 | | Kominík
ve čtvrtek doktor | 2026-12-24 | | | Doktor
ve středu plavání | 2026-12-23/2026-12-30 | | | Plavání
příští pátek návštěva | 2026-12-25/2027-01-01 | | | Návštěva
o víkendu uklidit sklep | 2026-12-26/2026-12-27 | | | Uklidit sklep
odevzdat projekt do pátku | 2026-12-25 | | | Odevzdat projekt do pátku
každý den v 7:00 léky | | 07:00 | D | Léky
každé ráno prášek | | 08:00 | D | Prášek
každé pondělí a středu 16:00 trénink | | 16:00 | W MO,WE | Trénink
každou středu 17:00 zpěv | | 17:00 | W WE | Zpěv
každé druhé pondělí popelnice | | | W2 MO/M 2MO | Popelnice
každý druhý den zalít | | | D2 | Zalít
obden zalít | | | D2 | Zalít
každých 14 dní popelnice | | | D14 | Popelnice
jednou za dva týdny popelnice | | | W2 | Popelnice
poslední pátek v měsíci výkaz | | | M -1FR | Výkaz
každého 15. zaplatit internet | | | M #15 | Zaplatit internet
každý všední den 6:30 vstávat | | 06:30 | W MO,TU,WE,TH,FR | Vstávat
každý rok 14. ledna výročí | 2027-01-14 | | Y | Výročí
připomeň mi zítra zaplatit školku | 2026-12-24 | | | Zaplatit školku
koupit rohlíky v 3 obchodech ve městě | | | | Koupit rohlíky v 3 obchodech ve městě
koupit mléko 1.5 l | | | | Koupit mléko 1.5 l
článek o sedmi divech světa | | | | Článek o sedmi divech světa
zaplatit 25,50 Kč za obědy | | | | Zaplatit 25,50 Kč za obědy
léky 3x denně | | | | Léky 3x denně
nákup na Velký pátek pro babičku | | | | Nákup na Velký pátek pro babičku
večerní šaty do čistírny | | | | Večerní šaty do čistírny
jít po trávě a na houby | | | | Jít po trávě a na houby
přečíst 14. kapitolu | | | | Přečíst 14. kapitolu`,
  en: `
tomorrow 7:00 bring the costume | 2026-12-24 | 07:00 | | Bring the costume
tomorrow at 7am bring the costume | 2026-12-24 | 07:00 | | Bring the costume
bring the costume tomorrow at 7 | 2026-12-24 | 07:00 | | Bring the costume
every first Monday 18:00 club | | 18:00 | M 1MO | Club
the first Monday of every month book club | | | M 1MO | Book club
dentist in two weeks at half past eight | 2027-01-06 | 08:30 | | Dentist
January 14 at 8:30 dentist | 2027-01-14 | 08:30 | | Dentist
14 January 8:30 am dentist | 2027-01-14 | 08:30 | | Dentist
Jan 14th, 2028 passport | 2028-01-14 | | | Passport
on the 14th pay the rent | 2027-01-14 | | | Pay the rent
14/1 dentist | 2027-01-14 | | | Dentist
5/4 dentist | 2027-04-05/2027-05-04 | | | Dentist
day after tomorrow pay rent | 2026-12-25 | | | Pay rent
tonight call mum | 2026-12-23 | 18:00 | | Call mum
call mum this evening at 8 | 2026-12-23 | 20:00 | | Call mum
tomorrow morning take out the paper | 2026-12-24 | 08:00 | | Take out the paper
dentist tomorrow at 2:30 | 2026-12-24 | 02:30/14:30 | | Dentist
dentist tomorrow 2:30 pm | 2026-12-24 | 14:30 | | Dentist
meeting at 5 | | 05:00/17:00 | | Meeting
bus at quarter to nine | | 08:45 | | Bus
lunch with Anna at noon | | 12:00 | | Lunch with Anna
in 5 minutes turn off the oven | 2026-12-23 | 14:24 | | Turn off the oven
in an hour hang the laundry | 2026-12-23 | 15:19 | | Hang the laundry
in half an hour take out the cake | 2026-12-23 | 14:49 | | Take out the cake
in 3 days water the plants | 2026-12-26 | | | Water the plants
in a week check-up | 2026-12-30 | | | Check-up
in a month oil change | 2027-01-23 | | | Oil change
on Friday 3:30pm chimney sweep | 2026-12-25 | 15:30 | | Chimney sweep
Thursday doctor | 2026-12-24 | | | Doctor
swimming on Wednesday | 2026-12-23/2026-12-30 | | | Swimming
next Friday 5pm party | 2026-12-25/2027-01-01 | 17:00 | | Party
next Monday visit | 2026-12-28 | | | Visit
at the weekend tidy the cellar | 2026-12-26/2026-12-27 | | | Tidy the cellar
hand in the project by Friday | 2026-12-25 | | | Hand in the project by Friday
every day at 7:00 pills | | 07:00 | D | Pills
every morning vitamins | | 08:00 | D | Vitamins
every Monday and Wednesday 4pm training | | 16:00 | W MO,WE | Training
every other Monday bins | | | W2 MO | Bins
every second Monday bins | | | W2 MO/M 2MO | Bins
every 2 weeks bins | | | W2 | Bins
last Friday of the month report | | | M -1FR | Report
every 15th pay the internet | | | M #15 | Pay the internet
every weekday 6:30 am wake up | | 06:30 | W MO,TU,WE,TH,FR | Wake up
every year on January 14 anniversary | 2027-01-14 | | Y | Anniversary
remind me to pay the nursery tomorrow | 2026-12-24 | | | Pay the nursery
meeting tomorrow 3-4pm | 2026-12-24 | 15:00 | | Meeting 3-4pm
Sat 10am football | 2026-12-26 | 10:00 | | Football
buy 1.5 l of milk | | | | Buy 1.5 l of milk
buy 6 eggs | | | | Buy 6 eggs
Black Friday shopping list | | | | Black Friday shopping list
read about the seven wonders | | | | Read about the seven wonders
the shop is open 24/7 | | | | The shop is open 24/7
add 1/2 cup of sugar | | | | Add 1/2 cup of sugar
pills three times daily | | | | Pills three times daily
may I borrow the ladder | | | | May I borrow the ladder
evening dress to the cleaner | | | | Evening dress to the cleaner
pay £25.50 for lunches | | | | Pay £25.50 for lunches
read chapter 14 | | | | Read chapter 14`,
  de: `
morgen 7:00 Kostüm mitnehmen | 2026-12-24 | 07:00 | | Kostüm mitnehmen
morgen um 7 Uhr Kostüm mitnehmen | 2026-12-24 | 07:00 | | Kostüm mitnehmen
Kostüm mitnehmen morgen um 7 | 2026-12-24 | 07:00 | | Kostüm mitnehmen
jeden ersten Montag 18:00 Kurs | | 18:00 | M 1MO | Kurs
am ersten Montag im Monat Kurs | | | M 1MO | Kurs
in zwei Wochen Zahnarzt um halb neun | 2027-01-06 | 08:30 | | Zahnarzt
14. 1. 8:30 Zahnarzt | 2027-01-14 | 08:30 | | Zahnarzt
am 14. Januar um 8.30 Uhr Zahnarzt | 2027-01-14 | 08:30 | | Zahnarzt
am 14. Miete zahlen | 2027-01-14 | | | Miete zahlen
3. März Urlaub | 2027-03-03 | | | Urlaub
3. Maerz Urlaub | 2027-03-03 | | | Urlaub
übermorgen Miete zahlen | 2026-12-25 | | | Miete zahlen
uebermorgen Miete zahlen | 2026-12-25 | | | Miete zahlen
heute Abend Mama anrufen | 2026-12-23 | 18:00 | | Mama anrufen
heute Abend um acht Mama anrufen | 2026-12-23 | 20:00 | | Mama anrufen
morgen früh Altpapier | 2026-12-24 | 08:00 | | Altpapier
Montagabend Chor | 2026-12-28 | 18:00 | | Chor
Treffen morgen um fünf | 2026-12-24 | 05:00/17:00 | | Treffen
Bus um Viertel vor neun | | 08:45 | | Bus
um Viertel nach neun Arzt | | 09:15 | | Arzt
Konzert 19 Uhr | | 19:00 | | Konzert
Konzert um 19 Uhr 30 | | 19:30 | | Konzert
in 5 Minuten Ofen ausschalten | 2026-12-23 | 14:24 | | Ofen ausschalten
in einer Stunde Wäsche aufhängen | 2026-12-23 | 15:19 | | Wäsche aufhängen
in einer halben Stunde Kuchen raus | 2026-12-23 | 14:49 | | Kuchen raus
in 3 Tagen Blumen gießen | 2026-12-26 | | | Blumen gießen
in einer Woche Kontrolle | 2026-12-30 | | | Kontrolle
in einem Monat Ölwechsel | 2027-01-23 | | | Ölwechsel
am Freitag 15:30 Kaminkehrer | 2026-12-25 | 15:30 | | Kaminkehrer
Donnerstag Arzt | 2026-12-24 | | | Arzt
am Mittwoch schwimmen | 2026-12-23/2026-12-30 | | | Schwimmen
nächsten Freitag Besuch | 2026-12-25/2027-01-01 | | | Besuch
am Wochenende Keller aufräumen | 2026-12-26/2026-12-27 | | | Keller aufräumen
Projekt bis Freitag abgeben | 2026-12-25 | | | Projekt bis Freitag abgeben
jeden Tag 7:00 Tabletten | | 07:00 | D | Tabletten
jeden Morgen Vitamine | | 08:00 | D | Vitamine
jeden Montag und Mittwoch 16:00 Training | | 16:00 | W MO,WE | Training
montags 16 Uhr Training | | 16:00 | W MO | Training
jeden zweiten Montag Müll | | | W2 MO/M 2MO | Müll
alle zwei Wochen Müll | | | W2 | Müll
am letzten Freitag im Monat Bericht | | | M -1FR | Bericht
jeden 15. Internet zahlen | | | M #15 | Internet zahlen
werktags 6:30 aufstehen | | 06:30 | W MO,TU,WE,TH,FR | Aufstehen
jedes Jahr am 14. Januar Jahrestag | 2027-01-14 | | Y | Jahrestag
erinnere mich morgen an die Kita | 2026-12-24 | | | Die Kita
1.5 l Milch kaufen | | | | 1.5 l Milch kaufen
6 Eier kaufen | | | | 6 Eier kaufen
vom 3. bis 5. März Messe | 2027-03-03 | | | Vom 3. bis 5. März Messe
Mo 9 Uhr Besprechung | 2026-12-28 | 09:00 | | Besprechung
guten Morgen sagen und lächeln | | | | Guten Morgen sagen und lächeln
Artikel über sieben Weltwunder | | | | Artikel über sieben Weltwunder
Einkauf für Karfreitag und Ostern | | | | Einkauf für Karfreitag und Ostern
Tabletten 3 mal täglich | | | | Tabletten 3 mal täglich
Abendkleid in die Reinigung | | | | Abendkleid in die Reinigung
25,50 € fürs Essen zahlen | | | | 25,50 € fürs Essen zahlen
Kapitel 14 lesen | | | | Kapitel 14 lesen
ein Kuchen für vier Leute | | | | Ein Kuchen für vier Leute`,
  ru: `
завтра 7:00 взять костюм | 2026-12-24 | 07:00 | | Взять костюм
завтра в 7 утра взять костюм | 2026-12-24 | 07:00 | | Взять костюм
взять костюм завтра в 7 | 2026-12-24 | 07:00 | | Взять костюм
каждый первый понедельник 18:00 кружок | | 18:00 | M 1MO | Кружок
в первый понедельник месяца кружок | | | M 1MO | Кружок
через две недели стоматолог в половине девятого | 2027-01-06 | 08:30 | | Стоматолог
через две недели стоматолог в полдевятого | 2027-01-06 | 08:30 | | Стоматолог
14 января 8:30 стоматолог | 2027-01-14 | 08:30 | | Стоматолог
14.01 стоматолог | 2027-01-14 | | | Стоматолог
14.01.2027 в 8:30 стоматолог | 2027-01-14 | 08:30 | | Стоматолог
14-го заплатить за квартиру | 2027-01-14 | | | Заплатить за квартиру
5 мая 2027 отпуск | 2027-05-05 | | | Отпуск
послезавтра заплатить за сад | 2026-12-25 | | | Заплатить за сад
сегодня вечером позвонить маме | 2026-12-23 | 18:00 | | Позвонить маме
в 7 вечера позвонить маме | | 19:00 | | Позвонить маме
завтра утром вынести бумагу | 2026-12-24 | 08:00 | | Вынести бумагу
завтра днём парикмахер | 2026-12-24 | 15:00 | | Парикмахер
встреча завтра в пять | 2026-12-24 | 05:00/17:00 | | Встреча
автобус без четверти девять | | 08:45 | | Автобус
концерт в 19 часов | | 19:00 | | Концерт
обед с Анной в час дня | | 13:00 | | Обед с Анной
через 5 минут выключить духовку | 2026-12-23 | 14:24 | | Выключить духовку
через час развесить бельё | 2026-12-23 | 15:19 | | Развесить бельё
через полчаса достать пирог | 2026-12-23 | 14:49 | | Достать пирог
через 3 дня полить цветы | 2026-12-26 | | | Полить цветы
через неделю осмотр | 2026-12-30 | | | Осмотр
через месяц замена масла | 2027-01-23 | | | Замена масла
в пятницу 15:30 мастер | 2026-12-25 | 15:30 | | Мастер
в четверг врач | 2026-12-24 | | | Врач
в среду плавание | 2026-12-23/2026-12-30 | | | Плавание
в следующую пятницу гости | 2026-12-25/2027-01-01 | | | Гости
на выходных убрать подвал | 2026-12-26/2026-12-27 | | | Убрать подвал
сдать проект до пятницы | 2026-12-25 | | | Сдать проект до пятницы
сдать проект к пятнице | 2026-12-25 | | | Сдать проект к пятнице
каждый день в 7:00 таблетки | | 07:00 | D | Таблетки
каждое утро витамины | | 08:00 | D | Витамины
каждый понедельник и среду 16:00 тренировка | | 16:00 | W MO,WE | Тренировка
по вторникам и четвергам бассейн | | | W TU,TH | Бассейн
каждый второй понедельник мусор | | | W2 MO/M 2MO | Мусор
каждые две недели мусор | | | W2 | Мусор
последняя пятница месяца отчёт | | | M -1FR | Отчёт
15 числа каждого месяца интернет | | | M #15 | Интернет
по будням 6:30 подъём | | 06:30 | W MO,TU,WE,TH,FR | Подъём
каждый год 14 января годовщина | 2027-01-14 | | Y | Годовщина
напомни мне завтра заплатить за сад | 2026-12-24 | | | Заплатить за сад
поздравить Олю с днём рождения | | | | Поздравить Олю с днём рождения
купить билеты на 5 января | 2027-01-05 | | | Купить билеты на 5 января
купить 1.5 л молока | | | | Купить 1.5 л молока
купить 6 яиц | | | | Купить 6 яиц
статья о семи чудесах света | | | | Статья о семи чудесах света
окружающая среда, сделать доклад | | | | Окружающая среда, сделать доклад
зайти в 3 магазина за подарками | | | | Зайти в 3 магазина за подарками
вечернее платье в чистку | | | | Вечернее платье в чистку
перейти через дорогу к аптеке | | | | Перейти через дорогу к аптеке
прочитать главу 14 | | | | Прочитать главу 14
таблетки 3 раза в день | | | | Таблетки 3 раза в день`,
}

/** „M 1MO“ → `FREQ=MONTHLY;BYDAY=1MO`. */
function pravidlo(skratka: string): string {
  const [, co = '', n, by] = /^([DWMY])(\d*)(?: (.+))?$/.exec(skratka) ?? []
  const freq = { D: 'DAILY', W: 'WEEKLY', M: 'MONTHLY', Y: 'YEARLY' }[co]
  return `FREQ=${freq}${n ? `;INTERVAL=${n}` : ''}${by ? (by.startsWith('#') ? `;BYMONTHDAY=${by.slice(1)}` : `;BYDAY=${by}`) : ''}`
}

const riadky = (jazyk: Jazyk) => VETY[jazyk].trim().split('\n').map((r) => r.split('|').map((x) => x.trim()) as [string, string, string, string, string])

describe.each(Object.keys(VETY) as Jazyk[])('zápis jedným riadkom: %s', (jazyk) => {
  it.each(riadky(jazyk))('%s', (veta, datum, cas, opakovanie, nazov) => {
    const r = rozpoznaj(veta, jazyk, TERAZ)
    const moznosti = (v: readonly { readonly hodnota: string }[]) => v.map((x) => x.hodnota).join('/')
    expect({
      datum: moznosti(r.datum),
      cas: moznosti(r.cas),
      opakovanie: moznosti(r.opakovanie),
      nazov: nazovBez(veta, [r.datum[0], r.cas[0], r.opakovanie[0]].filter((x) => x !== undefined), jazyk),
    }).toEqual({ datum, cas, opakovanie: opakovanie.split('/').filter(Boolean).map(pravidlo).join('/'), nazov })
  })
  it('viet je aspoň 40 a aspoň osem z nich nič neobsahuje', () => {
    const vsetky = riadky(jazyk)
    expect(vsetky.length).toBeGreaterThanOrEqual(40)
    expect(vsetky.filter(([, d, c, o]) => !d && !c && !o).length).toBeGreaterThanOrEqual(8)
  })
})
