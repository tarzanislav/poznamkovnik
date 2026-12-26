// SPDX-License-Identifier: MPL-2.0
// Tabuľka pre Excel: UTF-8 s BOM a bodkočiarkou, dátum ako RRRR-MM-DD. Výdavok má mínus, aby sa stĺpec dal sčítať.

import type { Mena, Transakcia } from '@poznamkovnik/jadro'
import type { TextyRozpoctu } from '../../texty/rozpocet/sk'

export interface OkolieTabulky {
  readonly t: TextyRozpoctu
  readonly mena: Mena
  readonly kategoria: (t: Transakcia) => string
  readonly platil: (t: Transakcia) => string
}

/**
 * Text, ktorý sa začína ako vzorec, by tabuľka spustila; apostrof to zruší (CSV injection). Poznámku mohol napísať ktokoľvek
 * z rodiny alebo ju človek skopíroval odinakiaľ.
 */
const bezVzorca = (x: string): string => (/^[=+\-@\t\r]/.test(x) ? `'${x}` : x)
const bunka = (x: string): string => (/[;"\r\n]/.test(x) ? `"${x.replaceAll('"', '""')}"` : x)

/** „-1234,50“ bez medzier: desatinnú čiarku spozná slovenský, český, nemecký aj ruský Excel, bodku anglický. */
const cislo = (t: Transakcia, ciarka: string): string => `${t.druh === 'vydavok' ? '-' : ''}${Math.floor(t.suma / 100)}${ciarka}${String(t.suma % 100).padStart(2, '0')}`

export function tabulka(zapisy: readonly Transakcia[], { t, mena, kategoria, platil }: OkolieTabulky, kod: string): string {
  const s = t.csv.stlpce
  const ciarka = kod.startsWith('en') ? '.' : ','
  const riadky = [...zapisy]
    .sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : a.vytvorene - b.vytvorene || (a.id < b.id ? -1 : 1)))
    .map((x) => [x.datum, t.okno[x.druh], bezVzorca(kategoria(x)), cislo(x, ciarka), x.mena ?? mena, bezVzorca(x.poznamka ?? ''), bezVzorca(platil(x))])
  return `\uFEFF${[[s.datum, s.druh, s.kategoria, s.suma, s.mena, s.poznamka, s.platil], ...riadky].map((r) => r.map(bunka).join(';')).join('\r\n')}\r\n`
}
