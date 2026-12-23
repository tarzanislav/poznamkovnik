// SPDX-License-Identifier: MPL-2.0
//
// Tabuľky skutočného servera ako JSON a späť: schéma tak, ako vznikla, a všetky riadky.

import type { SkusobnyServer } from '@poznamkovnik/server/skusobny'

type Hodnota = string | number | null | { readonly hex: string }
export interface VypisObjektu {
  readonly schema: readonly string[]
  readonly tabulky: Readonly<Record<string, readonly Readonly<Record<string, Hodnota>>[]>>
}
export interface VypisServera {
  /** Id priestoru → tabuľky objektu `Priestor`. */
  readonly priestory: Readonly<Record<string, VypisObjektu>>
  /** Meno (`brana`, `z:<id>`) → tabuľky objektu `Schranka`. */
  readonly schranky: Readonly<Record<string, VypisObjektu>>
}
type Sql = <R>(prikaz: string, ...hodnoty: (string | number | null)[]) => Promise<R[]>

const VLASTNE = "name NOT LIKE '\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\'"

export async function tabulky(sql: Sql): Promise<string[]> {
  return (await sql<{ name: string }>(`SELECT name FROM sqlite_master WHERE type = 'table' AND ${VLASTNE} ORDER BY name`)).map((r) => r.name)
}

async function vypis(sql: Sql): Promise<VypisObjektu> {
  const schema = (await sql<{ sql: string }>(`SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND ${VLASTNE} ORDER BY type DESC, name`)).map((r) => r.sql)
  const von: Record<string, Record<string, Hodnota>[]> = {}
  for (const t of await tabulky(sql)) von[t] = await sql<Record<string, Hodnota>>(`SELECT * FROM "${t}"`)
  return { schema, tabulky: von }
}
async function obnov(sql: Sql, v: VypisObjektu): Promise<void> {
  for (const s of v.schema) await sql(s)
  for (const [t, riadky] of Object.entries(v.tabulky)) {
    for (const r of riadky) {
      const stlpce = Object.keys(r)
      const hodnoty = Object.values(r)
      // Bajty sa cez JSON poslať nedajú, preto idú ako zápis x'…' priamo v príkaze.
      const miesta = hodnoty.map((h) => (typeof h === 'object' && h !== null ? `x'${h.hex}'` : '?'))
      await sql(`INSERT INTO "${t}"(${stlpce.map((s) => `"${s}"`).join(', ')}) VALUES(${miesta.join(', ')})`, ...hodnoty.filter((h): h is string | number | null => typeof h !== 'object' || h === null))
    }
  }
}

export async function vypisServer(s: SkusobnyServer, priestory: readonly string[], schranky: readonly string[]): Promise<VypisServera> {
  const von = { priestory: {} as Record<string, VypisObjektu>, schranky: {} as Record<string, VypisObjektu> }
  for (const p of priestory) von.priestory[p] = await vypis((q, ...h) => s.sql(p, q, ...h))
  for (const p of schranky) von.schranky[p] = await vypis((q, ...h) => s.sqlSchranky(p, q, ...h))
  return von
}
/** Naplní čistý server a objekty reštartuje, aby si tabuľky načítali tak ako po nasadení novej verzie. */
export async function obnovServer(s: SkusobnyServer, v: VypisServera): Promise<void> {
  for (const [p, o] of Object.entries(v.priestory)) {
    await obnov((q, ...h) => s.sql(p, q, ...h), o)
    await s.prerus(p)
  }
  for (const [p, o] of Object.entries(v.schranky)) await obnov((q, ...h) => s.sqlSchranky(p, q, ...h), o)
}
