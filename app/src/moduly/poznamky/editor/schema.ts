// SPDX-License-Identifier: MPL-2.0
//
// Tvar tela poznámky v editore. Formát je TRVALÝ a zhodný s jadrom (0001 §5 M2,
// packages/jadro/src/telo.ts): plochý zoznam blokov. Nové druhy sa smú len pridávať.

import { Schema, type Node } from 'prosemirror-model'

export const NAJVIAC_ODSADENIE = 4

const odsadenie = { odsadenie: { default: 0 } }
const uroven = (n: Node): string => String(Math.max(0, Math.min(NAJVIAC_ODSADENIE, Number(n.attrs.odsadenie) || 0)))

export const schema = new Schema({
  topNode: 'telo',
  nodes: {
    telo: { content: 'blok+' },
    odsek: { group: 'blok', content: 'text*', toDOM: () => ['p', 0] },
    nadpis: {
      group: 'blok',
      content: 'text*',
      marks: 'kurziva',
      defining: true,
      attrs: { uroven: { default: 1 } },
      toDOM: (n) => [n.attrs.uroven === 2 ? 'h3' : 'h2', 0],
    },
    bod: { group: 'blok', content: 'text*', attrs: odsadenie, toDOM: (n) => ['div', { class: 'bod', 'data-o': uroven(n) }, 0] },
    cislo: { group: 'blok', content: 'text*', attrs: odsadenie, toDOM: (n) => ['div', { class: 'cislo', 'data-o': uroven(n) }, 0] },
    uloha: {
      group: 'blok',
      content: 'text*',
      attrs: { ...odsadenie, hotovo: { default: false } },
      toDOM: (n) => ['div', { class: 'uloha', 'data-o': uroven(n), 'data-hotovo': String(n.attrs.hotovo) }, 0],
    },
    text: { group: 'vnutri' },
  },
  marks: {
    tucne: { toDOM: () => ['strong', 0] },
    kurziva: { toDOM: () => ['em', 0] },
  },
})

export type DruhBloku = 'odsek' | 'nadpis' | 'bod' | 'cislo' | 'uloha'

/** Bloky, ktoré majú značku na okraji a dajú sa odsadiť. */
export const jeVZozname = (druh: string): boolean => druh === 'bod' || druh === 'cislo' || druh === 'uloha'

interface UzolLora {
  readonly nodeName?: unknown
  readonly children?: unknown
}

/**
 * Pozná táto verzia všetko, čo je v tele? Neznámy blok alebo formát by väzba editora
 * pri prvej úprave zmazala, preto sa taká poznámka otvorí len na čítanie.
 * `telo` je výsledok `toJSON()`, `znacky` sú mená formátov použitých v texte.
 */
export function poznaTelo(telo: unknown, znacky: readonly string[]): boolean {
  if (znacky.some((z) => !(z in schema.marks))) return false
  const uzol = telo as UzolLora
  if (uzol?.nodeName !== 'telo' || !Array.isArray(uzol.children)) return false
  return (uzol.children as unknown[]).every((d) => {
    const blok = d as UzolLora
    return (
      typeof blok === 'object' &&
      blok !== null &&
      typeof blok.nodeName === 'string' &&
      blok.nodeName !== 'telo' &&
      blok.nodeName !== 'text' &&
      blok.nodeName in schema.nodes &&
      (blok.children === undefined || (Array.isArray(blok.children) && blok.children.every((t) => typeof t === 'string')))
    )
  })
}
