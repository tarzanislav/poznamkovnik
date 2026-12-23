// SPDX-License-Identifier: MPL-2.0
//
// Tvar uložených dát: obchody, tabuľky, stĺpce a mená polí bez hodnôt. Dve vzorky tej istej verzie majú iné kľúče,
// Id aj časy, ale rovnaký tvar. Keď sa líši, vzorku vyrobil iný kód než ten, ktorý sa vydáva (S7).

import { zB64 } from '@poznamkovnik/protokol'
import type { VypisObjektu } from './server'
import type { Vzorka } from './vzorka'

/** Id, odtlačok alebo poradové číslo v úlohe kľúča. */
const PREMENNE = /[0-9a-f]{16,}|[0-9a-f]{8}-[0-9a-f-]{27}|[A-Za-z0-9_-]{22,}|\d+/g
const meno = (k: unknown): string => String(typeof k === 'object' ? JSON.stringify(k) : k).replace(PREMENNE, '*')

function json(text: string): unknown {
  try {
    const h = JSON.parse(text) as unknown
    return typeof h === 'object' ? h : undefined
  } catch {
    return undefined
  }
}

/** Mená všetkých polí v hodnote, do hĺbky. Čo je zapísané ako JSON v texte alebo v bajtoch, sa rozbalí tiež. */
function polia(h: unknown, kde: string, von: Set<string>): void {
  if (typeof h === 'string') h = /^[{[]/.test(h) ? json(h) : undefined
  if (Array.isArray(h)) {
    for (const x of h) polia(x, `${kde}[]`, von)
    return
  }
  if (typeof h !== 'object' || h === null) return
  const bajty = '$b' in h ? String(h.$b) : undefined
  if (bajty !== undefined) return polia(textZBajtov(bajty), kde, von)
  if ('hex' in h || '$n' in h) return
  for (const [k, x] of Object.entries(h)) {
    von.add(`${kde}.${meno(k)}`)
    polia(x, `${kde}.${meno(k)}`, von)
  }
}
const textZBajtov = (b64: string): string => new TextDecoder().decode(zB64(b64).subarray(0, 1 << 20))

/** @returns zoradené riadky, napr. `zariadenie dokumenty.spinavy` alebo `server meta[zalozeny]` */
export function tvar(v: Vzorka): string[] {
  const von = new Set<string>()
  for (const { databaza, uschova } of Object.values(v.zariadenia)) {
    von.add(`zariadenie verzia úložiska ${databaza.verzia}`)
    for (const [o, { keyPath, autoIncrement, indexy, riadky }] of Object.entries(databaza.obchody)) {
      von.add(`zariadenie ${o} (${JSON.stringify(keyPath)}, ${autoIncrement}, ${JSON.stringify(indexy)})`)
      for (const [kluc, h] of riadky) {
        // Bez vlastného kľúča v riadku je menom samotný kľúč, napr. nastavenie.
        const kde = keyPath === null && typeof kluc === 'string' ? `zariadenie ${o}[${meno(kluc)}]` : `zariadenie ${o}`
        von.add(kde)
        polia(h, kde, von)
      }
    }
    for (const [k, h] of Object.entries(uschova)) {
      von.add(`úschova ${meno(k)}`)
      polia(textZBajtov(h), `úschova ${meno(k)}`, von)
    }
  }
  const objekty: (readonly [string, VypisObjektu])[] = [...Object.values(v.server.priestory).map((o) => ['priestor', o] as const), ...Object.entries(v.server.schranky)]
  for (const [id, { schema, tabulky }] of objekty) {
    const kde = `server ${meno(id)}`
    for (const s of schema) von.add(`${kde} ${s.replace(/\s+/g, ' ')}`)
    for (const [t, riadky] of Object.entries(tabulky)) {
      for (const r of riadky) {
        for (const [stlpec, h] of Object.entries(r)) polia(h, `${kde} ${t}.${stlpec}`, von)
        // Tabuľky typu kľúč a hodnota: menom je kľúč.
        if ('k' in r) von.add(`${kde} ${t}[${meno(r['k'])}]`)
      }
    }
  }
  return [...von].sort()
}
