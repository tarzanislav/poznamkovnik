// SPDX-License-Identifier: MPL-2.0
// Písanie kódu tlačidlami: čo sa stane s textom a kurzorom. Čisté funkcie.

export interface Pole {
  readonly text: string
  readonly od: number
  readonly po: number
}
const ODSAD = '    '
const riadokOd = (t: string, i: number) => t.lastIndexOf('\n', i - 1) + 1
const riadokPo = (t: string, i: number) => {
  const k = t.indexOf('\n', i)
  return k < 0 ? t.length : k
}
const nahrad = (t: string, od: number, po: number, cim: string, kurzor = od + cim.length): Pole => ({ text: t.slice(0, od) + cim + t.slice(po), od: kurzor, po: kurzor })
const medzery = (r: string) => /^ */.exec(r)![0]

/** Príkaz na vlastnom riadku: na prázdnom ostane, inak pribudne pod ním s rovnakým odsadením, po dvojbodke o stupeň viac. */
export function vlozRiadok(p: Pole, prikaz: string, enter = false): Pole {
  const [a, b] = [riadokOd(p.text, p.od), riadokPo(p.text, p.po)]
  const riadok = p.text.slice(a, b)
  if (!enter && riadok.trim() === '') return nahrad(p.text, a, b, medzery(riadok) + prikaz)
  const pred = enter ? p.text.slice(a, p.od) : riadok
  const odsadenie = medzery(riadok).slice(0, pred.length) + (pred.trimEnd().endsWith(':') ? ODSAD : '')
  // `else` a `elif` patria o stupeň vyššie, k svojmu `if`.
  const vyssie = /^(else|elif)\b/.test(prikaz) ? odsadenie.slice(4) : odsadenie
  return enter ? nahrad(p.text, p.od, p.po, `\n${odsadenie}`) : nahrad(p.text, b, b, `\n${vyssie}${prikaz}`)
}

/** Výraz na miesto kurzora. Stojí-li kurzor na inom senzore, čísle alebo porovnaní, nahradí ho. */
export function dopln(p: Pole, co: string, pokracuje = false): Pole {
  if (p.od !== p.po) return nahrad(p.text, p.od, p.po, co)
  const [a, b] = [riadokOd(p.text, p.od), riadokPo(p.text, p.od)]
  const riadok = p.text.slice(a, b)
  const druh = /^\w+\(\)$/.test(co) ? /\b(path_ahead|path_left|path_right|item_here|at_goal|gate_ahead|gears)\(\)/g : /^(\d|n)$/.test(co) && !pokracuje ? /\b(\d+|n(?=\)))/g : /^[<>]=?$|^==$/.test(co) ? /[<>]=?|==|!=/g : undefined
  if (druh) {
    const zhody = [...riadok.matchAll(druh)]
    const pod = zhody.find((m) => a + m.index <= p.od && p.od <= a + m.index + m[0].length)
    // V riadku podmienky je jasné, čo sa má vymeniť, aj keď kurzor stojí na konci.
    const jediny = zhody.length === 1 && /^\s*(while|if|elif|for)\b/.test(riadok) && p.od >= b - 1 ? zhody[0] : undefined
    const m = pod ?? jediny
    if (m) return nahrad(p.text, a + m.index, a + m.index + m[0].length, co)
  }
  return nahrad(p.text, p.od, p.od, co)
}

/** Odsadí alebo vráti všetky vybrané riadky o štyri medzery. */
export function odsad(p: Pole, o: -1 | 1): Pole {
  const [a, b] = [riadokOd(p.text, p.od), riadokPo(p.text, p.po)]
  let [od, po] = [p.od, p.po]
  const nove = p.text.slice(a, b).split('\n').map((r, i) => {
    const dlzka = o > 0 ? 4 : -Math.min(4, medzery(r).length)
    if (i === 0) od = Math.max(a, od + dlzka)
    po += dlzka
    return o > 0 ? ODSAD + r : r.slice(-dlzka)
  })
  return { text: p.text.slice(0, a) + nove.join('\n') + p.text.slice(b), od, po: Math.max(od, po) }
}

/** Zmaže výber, znak pred kurzorom, alebo na začiatku riadka celý stupeň odsadenia. Prázdny riadok zmizne celý. */
export function vymaz(p: Pole): Pole {
  if (p.od !== p.po) return nahrad(p.text, p.od, p.po, '')
  const a = riadokOd(p.text, p.od)
  const pred = p.text.slice(a, p.od)
  if (pred !== '' && pred.trim() === '') return nahrad(p.text, p.od - (pred.length % 4 || 4), p.od, '')
  return p.od === 0 ? p : nahrad(p.text, p.od - 1, p.od, '')
}
