// SPDX-License-Identifier: MPL-2.0
// Príkazy editora: druh bloku, odsadenie, Enter a Backspace v zoznamoch.

import { InputRule, inputRules } from 'prosemirror-inputrules'
import type { Attrs, Node } from 'prosemirror-model'
import type { Command, EditorState, Plugin } from 'prosemirror-state'
import { TextSelection } from 'prosemirror-state'
import { jeVZozname, NAJVIAC_ODSADENIE, schema, type DruhBloku } from './schema'

interface VybranyBlok {
  readonly blok: Node
  readonly kde: number
}

export function vybraneBloky(stav: EditorState): readonly VybranyBlok[] {
  const v: VybranyBlok[] = []
  const { from, to } = stav.selection
  stav.doc.forEach((blok, kde) => {
    // Vrátane prázdneho bloku, v ktorom stojí kurzor.
    if (kde + blok.nodeSize > from && kde < to + (from === to ? 1 : 0)) v.push({ blok, kde })
  })
  return v
}

/** Druh, ktorý majú všetky vybrané bloky, inak `undefined`. */
export function druhVyberu(stav: EditorState): { readonly druh: DruhBloku; readonly uroven: number } | undefined {
  const bloky = vybraneBloky(stav)
  const prvy = bloky[0]?.blok
  if (!prvy || !bloky.every(({ blok }) => blok.type === prvy.type && blok.attrs.uroven === prvy.attrs.uroven)) return undefined
  return { druh: prvy.type.name as DruhBloku, uroven: Number(prvy.attrs.uroven ?? 0) }
}

/** Zmení vybrané bloky na daný druh; ak ním už sú, vráti ich na obyčajný odsek. */
export function prepniBlok(druh: DruhBloku, vlastnosti: Attrs = {}): Command {
  return (stav, posli) => {
    const bloky = vybraneBloky(stav)
    if (bloky.length === 0) return false
    const uzJe = bloky.every(({ blok }) => blok.type.name === druh && Object.entries(vlastnosti).every(([k, h]) => blok.attrs[k] === h))
    const ciel = schema.nodes[uzJe ? 'odsek' : druh]!
    if (posli) {
      const tr = stav.tr
      for (const { blok, kde } of bloky) {
        const odsadenie = jeVZozname(ciel.name) ? { odsadenie: blok.attrs.odsadenie ?? 0 } : {}
        // Nadpis je tučný sám, preto sa v ňom tučný text neukladá.
        if (ciel.name === 'nadpis') tr.removeMark(kde + 1, kde + 1 + blok.content.size, schema.marks.tucne)
        tr.setNodeMarkup(kde, ciel, uzJe ? null : { ...odsadenie, ...vlastnosti })
      }
      posli(tr.scrollIntoView())
    }
    return true
  }
}

export function odsad(oKolko: 1 | -1): Command {
  return (stav, posli) => {
    const zmeny = vybraneBloky(stav).flatMap(({ blok, kde }) => {
      if (!jeVZozname(blok.type.name)) return []
      const nove = Math.max(0, Math.min(NAJVIAC_ODSADENIE, Number(blok.attrs.odsadenie) + oKolko))
      return nove === blok.attrs.odsadenie ? [] : [{ kde, nove }]
    })
    // Keď sa už nedá odsadiť, Tab opustí editor ako inde.
    if (zmeny.length === 0) return false
    if (posli) {
      const tr = stav.tr
      for (const { kde, nove } of zmeny) tr.setNodeAttribute(kde, 'odsadenie', nove)
      posli(tr)
    }
    return true
  }
}

/** Enter: v zozname nová odrážka, v prázdnej odrážke koniec zoznamu, za nadpisom obyčajný odsek. */
export const novyRiadok: Command = (stav, posli) => {
  const { $from, $to } = stav.selection
  const blok = $from.parent
  if (!blok.isTextblock) return false
  if (jeVZozname(blok.type.name) && blok.content.size === 0) {
    if (blok.attrs.odsadenie > 0) return odsad(-1)(stav, posli)
    posli?.(stav.tr.setNodeMarkup($from.before(), schema.nodes.odsek))
    return true
  }
  if (posli) {
    const tr = stav.tr
    if (!stav.selection.empty) tr.delete($from.pos, $to.pos)
    const kde = tr.mapping.map($from.pos)
    const $kde = tr.doc.resolve(kde)
    const naKonci = $kde.parentOffset === $kde.parent.content.size
    const druh = $kde.parent.type
    if ($kde.parentOffset === 0 && $kde.parent.content.size > 0) {
      // Enter na začiatku riadka: nad ním vznikne prázdny riadok, tento ostane, aký je.
      const nad = jeVZozname(druh.name) ? druh.create({ odsadenie: $kde.parent.attrs.odsadenie }) : schema.nodes.odsek!.create()
      tr.insert($kde.before(), nad)
    } else {
      const novy = jeVZozname(druh.name)
        ? { type: druh, attrs: { odsadenie: $kde.parent.attrs.odsadenie } }
        : { type: naKonci || druh.name !== 'nadpis' ? schema.nodes.odsek! : druh, attrs: naKonci ? {} : $kde.parent.attrs }
      tr.split(kde, 1, [novy])
    }
    posli(tr.scrollIntoView())
  }
  return true
}

/** Backspace na začiatku odrážky alebo nadpisu najprv zruší značku, až potom spája riadky. */
export const zrusZnacku: Command = (stav, posli) => {
  const { empty, $from } = stav.selection
  if (!empty || $from.parentOffset > 0) return false
  const blok = $from.parent
  if (jeVZozname(blok.type.name) && blok.attrs.odsadenie > 0) return odsad(-1)(stav, posli)
  if (blok.type.name === 'odsek') return false
  posli?.(stav.tr.setNodeMarkup($from.before(), schema.nodes.odsek))
  return true
}

export const prepniHotovo: Command = (stav, posli) => {
  const ulohy = vybraneBloky(stav).filter(({ blok }) => blok.type.name === 'uloha')
  if (ulohy.length === 0) return false
  if (posli) {
    const hotovo = !ulohy.every(({ blok }) => blok.attrs.hotovo)
    const tr = stav.tr
    for (const { kde } of ulohy) tr.setNodeAttribute(kde, 'hotovo', hotovo)
    posli(tr)
  }
  return true
}

/** Posunie kurzor na koniec textu (otvorenie poznámky, prechod z názvu). */
export const naKoniec: Command = (stav, posli) => {
  posli?.(stav.tr.setSelection(TextSelection.atEnd(stav.doc)).scrollIntoView())
  return true
}

/** Ďalší riadok na konci; po položke zoznamu je to ďalšia položka, prázdny posledný riadok sa len vyplní. */
export const pridajNaKoniec = (text: string): Command => (stav, posli) => {
  const obsah = stav.schema.text(text.trim().replace(/\s+/g, ' '))
  const { doc, tr } = stav
  const posledny = doc.lastChild!
  if (posledny.content.size === 0) posli?.(tr.insert(doc.content.size - 1, obsah))
  else {
    const zoznam = jeVZozname(posledny.type.name)
    posli?.(tr.insert(doc.content.size, stav.schema.node(zoznam ? posledny.type.name : 'odsek', zoznam ? { odsadenie: posledny.attrs.odsadenie } : null, obsah)))
  }
  return true
}

/** „- “ odrážka, „1. “ číslovanie, „[] “ zaškrtávanie, „# “ a „## “ nadpis. */
export function skratky(): Plugin {
  const pravidlo = (vzor: RegExp, druh: DruhBloku, vlastnosti: (m: RegExpMatchArray) => Attrs = () => ({})) =>
    new InputRule(vzor, (stav, m, od, po) => {
      const $od = stav.doc.resolve(od)
      const blok = $od.parent
      if (blok.type.name !== 'odsek' && !(druh === 'uloha' && blok.type.name === 'bod')) return null
      return stav.tr.delete(od, po).setNodeMarkup($od.before(), schema.nodes[druh], vlastnosti(m))
    })
  return inputRules({
    rules: [
      pravidlo(/^[-*•]\s$/, 'bod'),
      pravidlo(/^1[.)]\s$/, 'cislo'),
      pravidlo(/^\[([ xX])?\]\s$/, 'uloha', (m) => ({ hotovo: /x/i.test(m[1] ?? '') })),
      pravidlo(/^(#{1,2})\s$/, 'nadpis', (m) => ({ uroven: m[1]!.length })),
    ],
  })
}
