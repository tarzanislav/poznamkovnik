// SPDX-License-Identifier: MPL-2.0
// Čo si robot pamätá v zariadení (kľúč m17.robot): hviezdy, rozrobené programy a ako si človek nastavil kód a rýchlosť.

import { pocet, pocetRiadkov, type Program, zmenenych } from './program'
import { POJMY, type Pojem, type Uloha, ULOHY } from './urovne'

export interface Postup {
  readonly hviezdy: Readonly<Record<string, number>>
  /** Rozrobené programy ako text v Pythone. */
  readonly programy: Readonly<Record<string, string>>
  readonly kod: boolean
  readonly jazyk: 'py' | 'js'
  readonly rychlost: number
}
export const RYCHLOSTI = [1, 3, 8] as const
export const ZACIATOK: Postup = { hviezdy: {}, programy: {}, kod: false, jazyk: 'py', rychlost: 0 }

/** Čo nie je v poriadku alebo patrí úlohe, ktorá už nie je, sa vynechá. */
export function overPostup(x: unknown): Postup {
  if (!x || typeof x !== 'object') return ZACIATOK
  const o = x as Readonly<Record<string, unknown>>
  const zaznam = <T>(z: unknown, dobre: (v: unknown) => v is T): Readonly<Record<string, T>> =>
    z && typeof z === 'object' ? Object.fromEntries(Object.entries(z).filter((d): d is [string, T] => ULOHY.some((u) => u.id === d[0]) && dobre(d[1]))) : {}
  return {
    hviezdy: zaznam(o['hviezdy'], (v): v is number => v === 1 || v === 2 || v === 3),
    programy: zaznam(o['programy'], (v): v is string => typeof v === 'string' && v.length < 4000),
    kod: o['kod'] === true,
    jazyk: o['jazyk'] === 'js' ? 'js' : 'py',
    rychlost: [0, 1, 2].includes(o['rychlost'] as number) ? (o['rychlost'] as number) : 0,
  }
}

/** Čím sa úloha meria: kocky, riadky kódu alebo zmenené riadky. */
export const miera = (u: Uloha, text: string, program?: Program): number => (u.cast === 'chyby' ? zmenenych(u.zaciatok!, text) : program ? pocet(program) : pocetRiadkov(text))
export const hviezd = (u: Uloha, m: number): 1 | 2 | 3 => (m <= u.najlepsie ? 3 : m <= u.najlepsie + Math.max(1, Math.ceil(u.najlepsie * 0.3)) ? 2 : 1)

/** Pojmy, po ktorých príde karta „Čo si sa naučil“. */
export const KARTY = ['postupnost', 'cyklus', 'podmienka', 'funkcia', 'premenna', 'ladenie'] as const satisfies readonly Pojem[]
export type Karta = (typeof KARTY)[number]
export const jeKarta = (p: Pojem): p is Karta => (KARTY as readonly Pojem[]).includes(p)
/** Celá kapitola je hotová; kto práve vyriešil jej poslednú úlohu, smel jednu inú preskočiť. */
export const naucil = (p: Postup, prave: Uloha): boolean => {
  const u = ULOHY.filter((x) => x.pojem === prave.pojem)
  const chyba = u.filter((x) => !p.hviezdy[x.id]).length
  return chyba === 0 || (chyba === 1 && u.at(-1) === prave)
}
/** Prvá nevyriešená, potom prvá bez troch hviezd. */
export const dalsia = (p: Postup): Uloha | undefined => ULOHY.find((u) => !p.hviezdy[u.id]) ?? ULOHY.find((u) => p.hviezdy[u.id]! < 3)
export const KAPITOLY = POJMY.map((pojem) => ({ pojem, ulohy: ULOHY.filter((u) => u.pojem === pojem) }))

/** Ten istý nápad v dvoch jazykoch na kartu. */
export const UKAZKY: Readonly<Record<Karta, { readonly py: string; readonly js: string }>> = {
  postupnost: { py: 'forward()\nturn_right()\nforward()', js: 'forward();\nturnRight();\nforward();' },
  cyklus: { py: 'for i in range(3):\n    forward()', js: 'for (let i = 0; i < 3; i++) {\n  forward();\n}' },
  podmienka: { py: 'if path_ahead():\n    forward()\nelse:\n    turn_right()', js: 'if (pathAhead()) {\n  forward();\n} else {\n  turnRight();\n}' },
  funkcia: { py: 'def my_move():\n    forward()\n    take()\n\nmy_move()', js: 'function myMove() {\n  forward();\n  take();\n}\n\nmyMove();' },
  premenna: { py: 'n = 0\nn = n + 1', js: 'let n = 0;\nn = n + 1;' },
  ladenie: { py: 'for i in range(4):  # 5?\n    forward()', js: 'for (let i = 0; i < 4; i++) { // 5?\n  forward();\n}' },
}

/** Ako sa to isté povie v jazykoch z okna „Ktorý jazyk na čo“. SQL cestu nekreslí, pýta sa na údaje. */
export const JAZYKY_UKAZKY: Readonly<Record<string, { readonly meno: string; readonly kod: string }>> = {
  python: { meno: 'Python', kod: 'for i in range(3):\n    forward()' },
  javascript: { meno: 'JavaScript, TypeScript', kod: 'for (let i = 0; i < 3; i++) {\n  forward();\n}' },
  sql: { meno: 'SQL', kod: 'SELECT name FROM robots\nWHERE gears > 3;' },
  cpp: { meno: 'C++', kod: 'for (int i = 0; i < 3; i++) {\n  forward();\n}' },
}
