// SPDX-License-Identifier: MPL-2.0
// Ostrovy a úlohy. Znaky mapy sú v svet.ts, názvy a znenie úloh v obsah/objavy/obj-robot-<jazyk>.json pod tým istým id.
// Každé riešenie je program v Pythone a skúška ho naozaj vykoná (app/test/hry-robot.test.ts). Id sa po vydaní nemenia, sú v postupe.

import type { Druh, Podmienka } from './program'

export const POJMY = ['postupnost', 'cyklus', 'podmienka', 'funkcia', 'premenna', 'spolu', 'ladenie', 'text'] as const
export type Pojem = (typeof POJMY)[number]
export type Cast = 'kocky' | 'pisem' | 'chyby'

export interface Uloha {
  readonly id: string
  readonly cast: Cast
  readonly pojem: Pojem
  /** Ten istý program musí platiť na všetkých ostrovoch. */
  readonly mapy: readonly (readonly string[])[]
  /** Čo leží pod robotom na začiatku. */
  readonly podRobotom?: string
  /** Polička s kockami; bez nej sa program píše. */
  readonly bloky?: readonly Druh[]
  readonly podmienky?: readonly Podmienka[]
  /** Opakovať sa dá aj n-krát. */
  readonly podlaN?: true
  /** Najviac toľko kociek, alebo riadkov pri písaní. */
  readonly strop?: number
  readonly zaciatok?: string
  readonly riesenie: string
  /** Najmenej známych kociek, riadkov alebo zmenených riadkov (pri hľadaní chyby). */
  readonly najlepsie: number
}

const kod = (s: TemplateStringsArray): string => s[0]!.replace(/^\n/, '').replace(/\n *$/, '')
const KROKY = ['dopredu', 'vlavo', 'vpravo'] as const
const SO_VSETKYM = ['dopredu', 'vlavo', 'vpravo', 'vezmi', 'vloz', 'otvor', 'opakuj', 'kym', 'ak', 'akinak'] as const

export const ULOHY: readonly Uloha[] = [
  // ───────── Postupnosť ─────────
  { id: 'krok', cast: 'kocky', pojem: 'postupnost', mapy: [[' .T.  ', '>...C.', ' ..R. ']], bloky: ['dopredu'], najlepsie: 4, riesenie: kod`
forward()
forward()
forward()
forward()
` },
  { id: 'zakruta', cast: 'kocky', pojem: 'postupnost', mapy: [['>..T', 'T...', ' .C.']], bloky: KROKY, najlepsie: 5, riesenie: kod`
forward()
forward()
turn_right()
forward()
forward()
` },
  { id: 'most', cast: 'kocky', pojem: 'postupnost', mapy: [['>.  T', 'T.=..', ' R RC']], bloky: KROKY, najlepsie: 9, riesenie: kod`
forward()
turn_right()
forward()
turn_left()
forward()
forward()
forward()
turn_right()
forward()
` },
  { id: 'suciastka', cast: 'kocky', pojem: 'postupnost', mapy: [[' T.C', '>.s.', ' ..R']], bloky: [...KROKY, 'vezmi'], najlepsie: 6, riesenie: kod`
forward()
forward()
take()
forward()
turn_left()
forward()
` },
  { id: 'brana', cast: 'kocky', pojem: 'postupnost', mapy: [[' T.T  ', '>.kB.C', ' ..R  ']], bloky: [...KROKY, 'vezmi', 'otvor'], najlepsie: 7, riesenie: kod`
forward()
forward()
take()
open_gate()
forward()
forward()
forward()
` },
  // ───────── Cyklus ─────────
  { id: 'dlhy-most', cast: 'kocky', pojem: 'cyklus', mapy: [['T      .', '>======C', '.      T']], bloky: [...KROKY, 'opakuj'], strop: 3, najlepsie: 2, riesenie: kod`
for i in range(7):
    forward()
` },
  { id: 'zber', cast: 'kocky', pojem: 'cyklus', mapy: [['.T.  .T', '>sssssC', 'T  .R. ']], bloky: [...KROKY, 'vezmi', 'opakuj'], strop: 5, najlepsie: 4, riesenie: kod`
for i in range(5):
    forward()
    take()
forward()
` },
  { id: 'schody', cast: 'kocky', pojem: 'cyklus', mapy: [['>. T ', 'T..  ', ' R.. ', '. T.C']], bloky: [...KROKY, 'opakuj'], strop: 7, najlepsie: 6, riesenie: kod`
for i in range(3):
    forward()
    turn_right()
    forward()
    turn_left()
forward()
` },
  { id: 'rohy', cast: 'kocky', pojem: 'cyklus', mapy: [['>.s', '.T.', 's.s']], podRobotom: 's', bloky: [...KROKY, 'vezmi', 'opakuj'], strop: 6, najlepsie: 5, riesenie: kod`
for i in range(4):
    forward()
    forward()
    take()
    turn_right()
` },
  { id: 'okolo-jazera', cast: 'kocky', pojem: 'cyklus', mapy: [['>sss', 's  s', 's  s', 'ssss']], podRobotom: 's', bloky: [...KROKY, 'vezmi', 'opakuj'], strop: 6, najlepsie: 5, riesenie: kod`
for i in range(4):
    for j in range(3):
        forward()
        take()
    turn_right()
` },
  // ───────── Podmienka ─────────
  { id: 'kym-volno', cast: 'kocky', pojem: 'podmienka', mapy: [[' T.   ', '>...C ', ' .R   '], ['  .T. ', '>....C', ' R. . '], ['.T    ', '>.C   ', ' .    ']], bloky: [...KROKY, 'opakuj', 'kym'], podmienky: ['volno'], strop: 3, najlepsie: 2, riesenie: kod`
while path_ahead():
    forward()
` },
  { id: 'kym-ciel', cast: 'kocky', pojem: 'podmienka', mapy: [['>.T  ', '...  ', ' .C. ', '  T  '], ['>.  T', 'R..  ', ' ... ', '  ...', '   .C']], bloky: [...KROKY, 'opakuj', 'kym'], podmienky: ['nieciel', 'volno'], strop: 6, najlepsie: 5, riesenie: kod`
while not at_goal():
    forward()
    turn_right()
    forward()
    turn_left()
` },
  { id: 'mozno', cast: 'kocky', pojem: 'podmienka', mapy: [[' T  .  ', '>s.ss.C', '  .  T '], ['.   T  ', '>.s..sC', ' R.    ']], bloky: [...KROKY, 'vezmi', 'opakuj', 'kym', 'ak'], podmienky: ['vec', 'nieciel', 'volno'], strop: 5, najlepsie: 4, riesenie: kod`
while not at_goal():
    forward()
    if item_here():
        take()
` },
  { id: 'kopy', cast: 'kocky', pojem: 'podmienka', mapy: [['  .  T', '>3.2.D', ' T  . '], ['.  T  ', '>s.4sD', '  .  R']], bloky: [...KROKY, 'vezmi', 'vloz', 'opakuj', 'kym', 'ak'], podmienky: ['vec', 'volno', 'mam'], strop: 7, najlepsie: 6, riesenie: kod`
while path_ahead():
    forward()
    while item_here():
        take()
while gears() > 0:
    drop()
` },
  { id: 'do-stredu', cast: 'kocky', pojem: 'podmienka', mapy: [['>....', '    .', ' .C .', ' .  .', ' ....'], ['T>...', '    .', '. C .', 'T ...']], bloky: [...KROKY, 'opakuj', 'kym', 'ak', 'akinak'], podmienky: ['volno', 'nieciel'], strop: 5, najlepsie: 4, riesenie: kod`
while not at_goal():
    if path_ahead():
        forward()
    else:
        turn_right()
` },
  { id: 'kam', cast: 'kocky', pojem: 'podmienka', mapy: [['>.. ...', 'T . . .', '  ... C'], ['  ...  ', 'T . . T', '>.. . C', '    ...']], bloky: [...KROKY, 'opakuj', 'kym', 'ak', 'akinak'], podmienky: ['volno', 'vlavo', 'vpravo', 'nieciel'], strop: 7, najlepsie: 6, riesenie: kod`
while not at_goal():
    if path_ahead():
        forward()
    else:
        if path_left():
            turn_left()
        else:
            turn_right()
` },
  { id: 'bludisko', cast: 'kocky', pojem: 'podmienka', mapy: [['>..T...', ' R. . .', '..... .', '. .  R.', '... C..'], ['...T C', '. . ..', '>.... ', ' .T . ', ' ...  ']], bloky: [...KROKY, 'opakuj', 'kym', 'ak', 'akinak'], podmienky: ['volno', 'vlavo', 'vpravo', 'nieciel'], strop: 9, najlepsie: 7, riesenie: kod`
while not at_goal():
    if path_right():
        turn_right()
        forward()
    else:
        if path_ahead():
            forward()
        else:
            turn_left()
` },
  // ───────── Vlastný príkaz ─────────
  { id: 'vrecka', cast: 'kocky', pojem: 'funkcia', mapy: [['Ts  s sT', '>......C', '. T .R  ']], bloky: [...KROKY, 'vezmi', 'opakuj', 'zavolaj'], strop: 17, najlepsie: 16, riesenie: kod`
def my_move():
    turn_left()
    forward()
    take()
    turn_left()
    turn_left()
    forward()
    turn_left()

forward()
my_move()
for i in range(3):
    forward()
my_move()
forward()
forward()
my_move()
forward()
` },
  { id: 'kaluze', cast: 'kocky', pojem: 'funkcia', mapy: [['... ... ', '>o...o. ', '  T   ..', ' .  R o.', '    T ..', '      C ']], bloky: [...KROKY, 'zavolaj'], strop: 17, najlepsie: 16, riesenie: kod`
def my_move():
    turn_left()
    forward()
    turn_right()
    forward()
    forward()
    turn_right()
    forward()
    turn_left()

my_move()
forward()
forward()
my_move()
turn_right()
forward()
my_move()
forward()
` },
  { id: 'hlbky', cast: 'kocky', pojem: 'funkcia', mapy: [['    s  ', 's   .  ', '. s . T', '>.....C', ' T . R '], ['  s   T', '  . s  ', 's . .  ', '>.....C', ' . R . ']], bloky: [...KROKY, 'vezmi', 'opakuj', 'kym', 'zavolaj'], podmienky: ['volno'], strop: 15, najlepsie: 13, riesenie: kod`
def my_move():
    turn_left()
    while path_ahead():
        forward()
    take()
    turn_left()
    turn_left()
    while path_ahead():
        forward()
    turn_left()

for i in range(3):
    my_move()
    forward()
    forward()
` },
  // ───────── Premenná ─────────
  { id: 'tam-a-spat', cast: 'kocky', pojem: 'premenna', mapy: [[' .  T  ', '..>..s ', 'T  .   '], ['  T .  ', '..>...s', ' .   R ']], podRobotom: 'C', bloky: [...KROKY, 'vezmi', 'opakuj', 'kym', 'nula', 'plus'], podmienky: ['volno'], podlaN: true, strop: 10, najlepsie: 9, riesenie: kod`
n = 0
while path_ahead():
    forward()
    n = n + 1
take()
turn_left()
turn_left()
for i in range(n):
    forward()
` },
  { id: 'spirala', cast: 'kocky', pojem: 'premenna', mapy: [['.....C', '.     ', '. >.  ', '.  .  ', '....  ']], bloky: [...KROKY, 'opakuj', 'nula', 'plus'], podlaN: true, strop: 7, najlepsie: 6, riesenie: kod`
n = 0
for i in range(5):
    n = n + 1
    for j in range(n):
        forward()
    turn_right()
` },
  { id: 'debna', cast: 'kocky', pojem: 'premenna', mapy: [['.T .   ', '>s.ss.D', '  .  T '], ['   T . ', '>.s..sD', 'R .    '], [' T  R  ', '>sss.sD', ' .   . ']], bloky: [...KROKY, 'vezmi', 'vloz', 'opakuj', 'ak', 'nula', 'plus'], podmienky: ['vec'], podlaN: true, strop: 9, najlepsie: 8, riesenie: kod`
n = 0
for i in range(5):
    forward()
    if item_here():
        take()
        n = n + 1
for i in range(n):
    drop()
` },
  // ───────── Všetko spolu ─────────
  { id: 'strazena-cesta', cast: 'kocky', pojem: 'spolu', mapy: [['T .  . ', '>k.B..N', '  T  . '], ['.T     ', '>..k.BN', '   .T  ']], bloky: SO_VSETKYM, podmienky: ['volno', 'nieciel', 'vec', 'brana'], strop: 8, najlepsie: 6, riesenie: kod`
while not at_goal():
    if item_here():
        take()
    if gate_ahead():
        open_gate()
    forward()
` },
  { id: 'uroda', cast: 'kocky', pojem: 'spolu', mapy: [['v.s. ', '.s   ', '...ss', 'N T  '], ['vs  T', '..s..', '.s.  ', '..s  ', 'N  R ']], bloky: SO_VSETKYM, podmienky: ['volno', 'nieciel', 'vec'], strop: 14, najlepsie: 12, riesenie: kod`
while not at_goal():
    turn_left()
    while path_ahead():
        forward()
        if item_here():
            take()
    turn_left()
    turn_left()
    while path_ahead():
        forward()
    turn_left()
    forward()
` },
  { id: 'velka-vyprava', cast: 'kocky', pojem: 'spolu', mapy: [['>.. ...', '  . B s', '.k. . .', '.   . .', '..... N'], ['..s ...', '. . . .', '> ..B N', '.   .  ', 'k.. ...']], bloky: SO_VSETKYM, podmienky: ['volno', 'vlavo', 'vpravo', 'nieciel', 'vec', 'brana'], najlepsie: 11, riesenie: kod`
while not at_goal():
    if item_here():
        take()
    if gate_ahead():
        open_gate()
    if path_right():
        turn_right()
        forward()
    else:
        if path_ahead():
            forward()
        else:
            turn_left()
` },

  // ───────── Píšem sám ─────────
  { id: 'dopis', cast: 'pisem', pojem: 'text', mapy: [['>..T', 'T...', ' .C.']], najlepsie: 5, zaciatok: kod`
forward()
forward()
`, riesenie: kod`
forward()
forward()
turn_right()
forward()
forward()
` },
  { id: 'oprav-cislo', cast: 'pisem', pojem: 'text', mapy: [['.     T', '>=====C', 'T     .']], strop: 2, najlepsie: 2, zaciatok: kod`
for i in range(3):
    forward()
`, riesenie: kod`
for i in range(6):
    forward()
` },
  { id: 'vlastny-cyklus', cast: 'pisem', pojem: 'text', mapy: [[' T .  ', '>sssss', '.  T .']], strop: 4, najlepsie: 3, zaciatok: '', riesenie: kod`
for i in range(5):
    forward()
    take()
` },
  { id: 'dva-cykly', cast: 'pisem', pojem: 'text', mapy: [['>...', 'T  .', ' R .', 'C...'], ['>..  ', ' T.  ', 'C.. .'], ['>....', '    .', 'T   .', '    .', 'C....']], strop: 8, najlepsie: 4, zaciatok: kod`
while path_ahead():
    forward()
turn_right()
`, riesenie: kod`
while not at_goal():
    while path_ahead():
        forward()
    turn_right()
` },
  { id: 'dopln-inak', cast: 'pisem', pojem: 'text', mapy: [['>.. ', 'T . ', '  ..', 'C.T.', ' ...'], ['>... ', ' T . ', ' ... ', ' . R ', 'C.   ']], strop: 10, najlepsie: 7, zaciatok: kod`
while not at_goal():
    if path_ahead():
        forward()
`, riesenie: kod`
while not at_goal():
    if path_ahead():
        forward()
    elif path_left():
        turn_left()
    else:
        turn_right()
` },
  { id: 'vlastna-funkcia', cast: 'pisem', pojem: 'text', mapy: [['T s  s', '>.....', '  . T ']], strop: 15, najlepsie: 14, zaciatok: kod`
def pocket():
    turn_left()
    forward()
    take()


forward()
forward()
pocket()
for i in range(3):
    forward()
pocket()
`, riesenie: kod`
def pocket():
    turn_left()
    forward()
    take()
    turn_left()
    turn_left()
    forward()
    turn_left()

forward()
forward()
pocket()
for i in range(3):
    forward()
pocket()
` },
  { id: 'pocitaj', cast: 'pisem', pojem: 'text', mapy: [['T  .  ', '>s.ssD', ' .  T '], ['  T . ', '>.s..D', 'R   . ']], strop: 9, najlepsie: 8, zaciatok: kod`
n = 0
while path_ahead():
    forward()
    if item_here():
        take()

for i in range(n):
    drop()
`, riesenie: kod`
n = 0
while path_ahead():
    forward()
    if item_here():
        take()
        n = n + 1
for i in range(n):
    drop()
` },
  { id: 'parameter', cast: 'pisem', pojem: 'text', mapy: [['>...  ', ' T .  ', '   .  ', '. T.R ', 'C.... ']], strop: 8, najlepsie: 8, zaciatok: kod`
def go(steps):
    for i in range(steps):
        forward()

go(3)
`, riesenie: kod`
def go(steps):
    for i in range(steps):
        forward()

go(3)
turn_right()
go(4)
turn_right()
go(3)
` },
  { id: 'porovnaj', cast: 'pisem', pojem: 'text', mapy: [['  T C', '    .', '>sss.', ' .  .', ' R  .'], ['.   .', ' T  .', '>.s..', '    .', ' .  C']], strop: 13, najlepsie: 12, zaciatok: kod`
n = 0
while path_ahead():
    forward()
    if item_here():
        take()
        n = n + 1
if n > 0:
    turn_left()
else:
    turn_right()
forward()
forward()
`, riesenie: kod`
n = 0
while path_ahead():
    forward()
    if item_here():
        take()
        n = n + 1
if n > 2:
    turn_left()
else:
    turn_right()
forward()
forward()
` },
  { id: 'od-nuly', cast: 'pisem', pojem: 'text', mapy: [['>.. C', ' . ..', '.... ', '.  . ', '..T..'], ['... ..', '. . .C', '>. T..', '.  ...', '.... .']], najlepsie: 8, zaciatok: '', riesenie: kod`
while not at_goal():
    if path_right():
        turn_right()
        forward()
    elif path_ahead():
        forward()
    else:
        turn_left()
` },
  // ───────── Nájdi chybu ─────────
  { id: 'o-krok', cast: 'chyby', pojem: 'ladenie', mapy: [['T .   ', '>...C ', '  R   ']], bloky: [...KROKY, 'opakuj'], najlepsie: 1, zaciatok: kod`
for i in range(5):
    forward()
`, riesenie: kod`
for i in range(4):
    forward()
` },
  { id: 'zla-strana', cast: 'chyby', pojem: 'ladenie', mapy: [['.T ..', '.. .C', '>...T', ' .   ']], bloky: [...KROKY, 'opakuj'], najlepsie: 1, zaciatok: kod`
for i in range(3):
    forward()
turn_right()
forward()
turn_right()
forward()
`, riesenie: kod`
for i in range(3):
    forward()
turn_left()
forward()
turn_right()
forward()
` },
  { id: 'poradie', cast: 'chyby', pojem: 'ladenie', mapy: [[' T  . ', '>ssssN', '.  T  ']], bloky: [...KROKY, 'vezmi', 'opakuj'], najlepsie: 1, zaciatok: kod`
for i in range(4):
    take()
    forward()
forward()
`, riesenie: kod`
for i in range(4):
    forward()
    take()
forward()
` },
  { id: 'mimo-cyklu', cast: 'chyby', pojem: 'ladenie', mapy: [['>..s', '.  .', '.  .', 's..s']], podRobotom: 's', bloky: [...KROKY, 'vezmi', 'opakuj'], najlepsie: 1, zaciatok: kod`
for i in range(4):
    for j in range(3):
        forward()
        turn_right()
    take()
`, riesenie: kod`
for i in range(4):
    for j in range(3):
        forward()
    turn_right()
    take()
` },
  { id: 'otocena', cast: 'chyby', pojem: 'ladenie', mapy: [[' T  ', '>..C', '.  R'], ['. T   ', '>....C', '  .  T']], bloky: [...KROKY, 'kym'], podmienky: ['volno', 'prekazka'], najlepsie: 1, zaciatok: kod`
while not path_ahead():
    forward()
`, riesenie: kod`
while path_ahead():
    forward()
` },
  { id: 'odsadenie', cast: 'chyby', pojem: 'ladenie', mapy: [['T  .  ', '>s.ssC', ' .  T '], ['  T . ', '>.ss.C', 'R   . ']], najlepsie: 1, zaciatok: kod`
while not at_goal():
    if item_here():
        take()
        forward()
`, riesenie: kod`
while not at_goal():
    if item_here():
        take()
    forward()
` },
  { id: 'hranica', cast: 'chyby', pojem: 'ladenie', mapy: [['.  T .', '>...N ', ' T   .']], najlepsie: 1, zaciatok: kod`
n = 0
while n <= 4:
    forward()
    n = n + 1
`, riesenie: kod`
n = 0
while n < 4:
    forward()
    n = n + 1
` },
  { id: 'nula-v-cykle', cast: 'chyby', pojem: 'ladenie', mapy: [['T  . .', '>s.ssD', ' .  T ']], najlepsie: 1, zaciatok: kod`
for i in range(4):
    n = 0
    forward()
    if item_here():
        take()
        n = n + 1
for i in range(n):
    drop()
`, riesenie: kod`
n = 0
for i in range(4):
    forward()
    if item_here():
        take()
        n = n + 1
for i in range(n):
    drop()
` },
  { id: 'opacne-vetvy', cast: 'chyby', pojem: 'ladenie', mapy: [['>.. ...', 'T . . .', '  ... C'], ['  ... ', 'T . . ', '>.. . ', '  R . ', 'T   .C']], najlepsie: 1, zaciatok: kod`
while not at_goal():
    if path_ahead():
        forward()
    elif path_right():
        turn_left()
    else:
        turn_right()
`, riesenie: kod`
while not at_goal():
    if path_ahead():
        forward()
    elif path_left():
        turn_left()
    else:
        turn_right()
` },
  { id: 'dve-chyby', cast: 'chyby', pojem: 'ladenie', mapy: [['T  C', '  ..', ' .. ', '>. T']], najlepsie: 2, zaciatok: kod`
def stair():
    forward()
    turn_left()
    forward
    turn_right()

for i in range(3)
    stair()
`, riesenie: kod`
def stair():
    forward()
    turn_left()
    forward()
    turn_right()

for i in range(3):
    stair()
` },
]
