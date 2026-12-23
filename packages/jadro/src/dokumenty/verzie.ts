// SPDX-License-Identifier: MPL-2.0
import { decodeImportBlobMeta, type LoroDoc, type PeerID, VersionVector } from 'loro-crdt'

/** Verzia Loro ako obyčajná mapa: zariadenie (peer) → koľko jeho operácií poznám. */
export type Verzia = ReadonlyMap<PeerID, number>

const PRAZDNA: Verzia = new Map()

function naMapu(vv: VersionVector): Verzia {
  const m = vv.toJSON() as Map<PeerID, number>
  vv.free()
  return m
}

export const verziaDokumentu = (doc: LoroDoc): Verzia => naMapu(doc.oplogVersion())
export const zBajtov = (b: Uint8Array | undefined): Verzia => (b === undefined ? PRAZDNA : naMapu(VersionVector.decode(b)))

export function doBajtov(v: Verzia): Uint8Array {
  const vv = new VersionVector(new Map(v))
  const b = vv.encode()
  vv.free()
  return b
}

export function naVektor(v: Verzia): VersionVector {
  return new VersionVector(new Map(v))
}

/** Kópia dokumentu v stave, ktorý mal pri verzii `odoslane` (čo z neho server potvrdil). */
export function vPotvrdenejVerzii(doc: LoroDoc, odoslane: Uint8Array): LoroDoc {
  const vv = naVektor(zBajtov(odoslane))
  try {
    return doc.forkAt(doc.vvToFrontiers(vv))
  } catch {
    // Po zlyhanom zápise môže `odoslane` siahať za to, čo dokument má; vtedy je potvrdené všetko, čo tu je.
    return doc
  } finally {
    vv.free()
  }
}

/** Pozná `a` všetko, čo `b`? */
export function pokryva(a: Verzia, b: Verzia): boolean {
  for (const [p, n] of b) if ((a.get(p) ?? 0) < n) return false
  return true
}

export interface RozsahZmeny {
  readonly od: Verzia
  readonly po: Verzia
}

/** Ktoré operácie nesie balík zmien. Pri poškodenom balíku vyhodí chybu. */
export function rozsahZmeny(bajty: Uint8Array): RozsahZmeny {
  const m = decodeImportBlobMeta(bajty, true)
  return { od: naMapu(m.partialStartVersionVector), po: naMapu(m.partialEndVersionVector) }
}

/** Pridá rozsah k verzii, ale len tam, kde nadväzuje bez medzery. */
export function spojRozsah(v: Verzia, r: RozsahZmeny): Verzia {
  let von: Map<PeerID, number> | undefined
  for (const [p, po] of r.po) {
    const mam = v.get(p) ?? 0
    if (mam >= (r.od.get(p) ?? 0) && po > mam) {
      von ??= new Map(v)
      von.set(p, po)
    }
  }
  return von ?? v
}

/**
 * Zmeny od verzie `od` rozdelené na balíky do `limit` bajtov. Spravidla vznikne jeden. Balíky idú
 * v príčinnom poradí, takže prijímateľ po každom z nich má platný dokument.
 */
export function exportPoCastiach(doc: LoroDoc, od: Verzia, limit: number): Uint8Array[] {
  const vektor = naVektor(od)
  const cely = doc.export({ mode: 'update', from: vektor })
  vektor.free()
  if (cely.length <= limit) return [cely]

  // Úseky operácií, ktoré prijímateľ nemá, v poradí Lamportovho času.
  const useky: { peer: PeerID; counter: number; len: number; lamport: number }[] = []
  for (const [peer, zmeny] of doc.getAllChanges()) {
    const mam = od.get(peer) ?? 0
    for (const z of zmeny) {
      const preskoc = Math.max(0, mam - z.counter)
      if (preskoc < z.length) useky.push({ peer, counter: z.counter + preskoc, len: z.length - preskoc, lamport: z.lamport + preskoc })
    }
  }
  useky.sort((a, b) => a.lamport - b.lamport || (a.peer < b.peer ? -1 : 1))

  const exportuj = (u: readonly { peer: PeerID; counter: number; len: number }[]): Uint8Array =>
    doc.export({ mode: 'updates-in-range', spans: u.map(({ peer, counter, len }) => ({ id: { peer, counter }, len })) })
  const von: Uint8Array[] = []
  const rozdel = (u: readonly { peer: PeerID; counter: number; len: number }[]): void => {
    const b = exportuj(u)
    if (b.length <= limit) {
      von.push(b)
      return
    }
    if (u.length > 1) {
      const pol = u.length >> 1
      rozdel(u.slice(0, pol))
      rozdel(u.slice(pol))
      return
    }
    const x = u[0]!
    if (x.len < 2) throw new Error('jedna operácia je väčšia než obálka')
    const pol = x.len >> 1
    rozdel([{ ...x, len: pol }])
    rozdel([{ ...x, counter: x.counter + pol, len: x.len - pol }])
  }
  rozdel(useky)
  return von
}
