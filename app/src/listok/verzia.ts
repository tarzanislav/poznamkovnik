// SPDX-License-Identifier: MPL-2.0
import { type PeerID, VersionVector } from 'loro-crdt'

/** Od každého pôvodcu to viac z oboch. */
export function spojVerzie(a: VersionVector, b: VersionVector): VersionVector {
  const spolu = new Map<PeerID, number>(a.toJSON())
  for (const [peer, n] of b.toJSON()) spolu.set(peer, Math.max(n, spolu.get(peer) ?? 0))
  return VersionVector.parseJSON(spolu)
}

/** Má `a` všetko, čo `b`? */
export const maVsetko = (a: VersionVector, b: VersionVector): boolean => (a.compare(b) ?? -1) >= 0
