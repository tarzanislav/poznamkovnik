// SPDX-License-Identifier: MPL-2.0
// Vybrané suroviny na nákupný zoznam cez jadro; vráti sa všetko jedným ťuknutím.

import type { Vratitelne, Zoznamy } from '@poznamkovnik/jadro'
import { novaPolozka, type PlanVeci, zReceptov } from './nakup'

export async function posliNaZoznam(z: Zoznamy, zoznam: string, veci: readonly PlanVeci[]): Promise<Vratitelne> {
  const spat: (() => Promise<unknown>)[] = []
  const nove = veci.filter((p) => p.polozka === undefined).map((p) => novaPolozka(p.vec))
  if (nove.length > 0) {
    const v = await z.pridajPolozky(zoznam, nove, 'recept')
    spat.push(() => v.vrat())
  }
  for (const { polozka: p, vec, dvojnici } of veci) {
    if (p === undefined) continue
    if (dvojnici) await z.spojPolozky(zoznam, p.id, dvojnici)
    if (p.odskrtnute) {
      // Kúpená vec sa vráti medzi nekúpené s novým množstvom.
      const n = novaPolozka(vec)
      await z.upravPolozku(zoznam, p.id, { mnozstvo: n.mnozstvo ?? null, jednotka: n.jednotka ?? null, poznamka: n.poznamka ?? null, z_receptov: n.z_receptov ?? null })
      await z.odskrtni(zoznam, p.id, false)
      spat.push(async () => {
        await z.upravPolozku(zoznam, p.id, { mnozstvo: p.mnozstvo ?? null, jednotka: p.jednotka ?? null, poznamka: p.poznamka ?? null, z_receptov: p.z_receptov ?? null })
        await z.odskrtni(zoznam, p.id, true)
      })
    } else {
      const v = await z.prispejNaPolozku(zoznam, p.id, zReceptov(vec), vec.jednotka)
      spat.push(() => v.vrat())
    }
  }
  return {
    vrat: async () => {
      for (const krok of spat.reverse()) await krok()
    },
  }
}
