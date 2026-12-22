// SPDX-License-Identifier: MPL-2.0
//
// Členovia rodiny pre rozhranie: kto a s akou rolou hovorí reťaz, mená a farby dokument `clenovia`
// (0001 §2.3). Meno je kozmetika; môže ho prepísať ktorýkoľvek člen.

import type { IdHex } from '@poznamkovnik/protokol'
import type { LoroMap } from 'loro-crdt'
import { cislo, objekt, text } from '../dokumenty/polia'
import type { Dok, SpravcaDokumentov } from '../dokumenty/spravca'
import type { Clen, Profil, Rola } from '../rozhranie'
import type { StavRodiny } from './stav-rodiny'

export class ClenoviaRodiny {
  constructor(
    readonly spravca: SpravcaDokumentov,
    readonly d: Dok,
    readonly stav: StavRodiny,
    readonly ja: IdHex,
  ) {}

  nazov(): string {
    return text(this.d.doc.getMap('rodina').get('nazov'))
  }

  zoznam(): Clen[] {
    const mena = objekt(this.d.doc.getMap('clenovia').toJSON())
    const clenovia = new Map<IdHex, { rola: Rola; pridany: number; odobrany?: number }>()
    for (let n = 0; n <= this.stav.retaz.n; n++) {
      const z = this.stav.retaz.zaznam(n)!
      const je = clenovia.get(z.clen)
      if (z.ukon === 'pridaj') clenovia.set(z.clen, { rola: z.rola!, pridany: this.stav.prijate(n) })
      else if (je !== undefined && z.ukon === 'zmen_rolu') je.rola = z.rola!
      else if (je !== undefined) je.odobrany = this.stav.prijate(n)
    }
    return [...clenovia].map(([id, c]) => {
      const m = objekt(mena[id])
      return {
        id,
        meno: text(m['meno']),
        farba: cislo(m['farba']),
        rola: c.rola,
        pridany: c.pridany,
        ...(c.odobrany === undefined ? {} : { odobrany: c.odobrany }),
        somToJa: id === this.ja,
      }
    })
  }

  zapis(id: IdHex, zmena: Partial<Profil>, nazov?: string): Promise<void> {
    return this.spravca.zmen(this.d, 'clenovia', (doc) => {
      if (nazov !== undefined) doc.getMap('rodina').set('nazov', nazov)
      const m = doc.getMap('clenovia').ensureMergeableMap(id) as LoroMap
      if (zmena.meno !== undefined && m.get('meno') !== zmena.meno) m.set('meno', zmena.meno)
      if (zmena.farba !== undefined && m.get('farba') !== zmena.farba) m.set('farba', zmena.farba)
    })
  }

  premenuj(nazov: string): Promise<void> {
    return this.spravca.zmen(this.d, 'rodina', (doc) => doc.getMap('rodina').set('nazov', nazov))
  }
}
