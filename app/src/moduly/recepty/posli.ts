// SPDX-License-Identifier: MPL-2.0
// Vybrané suroviny na nákupný zoznam cez jadro; vráti sa všetko jedným ťuknutím.

import type { Vratitelne, Zoznamy } from '@poznamkovnik/jadro'
import { dopln, novaPolozka, type PlanVeci } from './nakup'

export async function posliNaZoznam(z: Zoznamy, zoznam: string, veci: readonly PlanVeci[]): Promise<Vratitelne> {
  const spat: (() => Promise<unknown>)[] = []
  const nove = veci.filter((p) => p.polozka === undefined).map((p) => novaPolozka(p.vec))
  if (nove.length > 0) {
    const v = await z.pridajPolozky(zoznam, nove, 'recept')
    spat.push(() => v.vrat())
  }
  for (const { polozka: p, vec } of veci) {
    if (p === undefined) continue
    const pred = { mnozstvo: p.mnozstvo ?? null, jednotka: p.jednotka ?? null, poznamka: p.poznamka ?? null, z_receptov: p.z_receptov ?? null }
    if (p.odskrtnute) {
      // Kúpená vec sa vráti medzi nekúpené s novým množstvom.
      const n = novaPolozka(vec)
      await z.upravPolozku(zoznam, p.id, { mnozstvo: n.mnozstvo ?? null, jednotka: n.jednotka ?? null, poznamka: n.poznamka ?? null, z_receptov: n.z_receptov ?? null })
      await z.odskrtni(zoznam, p.id, false)
      spat.push(() => z.odskrtni(zoznam, p.id, true))
    } else await z.upravPolozku(zoznam, p.id, dopln(p, vec))
    spat.push(() => z.upravPolozku(zoznam, p.id, pred))
  }
  return {
    vrat: async () => {
      for (const krok of spat.reverse()) await krok()
    },
  }
}
