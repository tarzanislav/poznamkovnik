// SPDX-License-Identifier: MPL-2.0
//
// Členovia rodiny pre rozhranie: kto a s akou rolou hovorí reťaz, mená a farby dokument `clenovia`
// (0001 §2.3). Meno je kozmetika; môže ho prepísať ktorýkoľvek člen.

import { type IdHex, naB64, rovnakeBajty, zB64 } from '@poznamkovnik/protokol'
import type { LoroMap } from 'loro-crdt'
import { Chyba } from '../chyby'
import { textAleboNic } from '../dokumenty/hodnoty'
import { cislo, nastavPole, objekt, text } from '../dokumenty/polia'
import type { Dok, SpravcaDokumentov } from '../dokumenty/spravca'
import { jeMenoSymbolu } from '../nastenka/zaznamy'
import type { Clen, Profil, Rola, ZmenaClena } from '../rozhranie'
import { overKartu2, type OverenaKarta2 } from '../sifrovanie/karta'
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
      else if (je !== undefined && z.ukon === 'odober') je.odobrany = this.stav.prijate(n)
    }
    return [...clenovia].map(([id, c]) => {
      const m = objekt(mena[id])
      return {
        id,
        meno: text(m['meno']),
        farba: cislo(m['farba']),
        ...(jeMenoSymbolu(m['zviera']) ? { zviera: m['zviera'] } : {}),
        rola: c.rola,
        pridany: c.pridany,
        ...(c.odobrany === undefined ? {} : { odobrany: c.odobrany }),
        somToJa: id === this.ja,
      }
    })
  }

  zapis(id: IdHex, zmena: ZmenaClena, nazov?: string): Promise<void> {
    if (zmena.zviera !== undefined && zmena.zviera !== null && !jeMenoSymbolu(zmena.zviera)) throw new Chyba('neplatne', 'zviera')
    return this.spravca.zmen(this.d, 'clenovia', (doc) => {
      if (nazov !== undefined) doc.getMap('rodina').set('nazov', nazov)
      const m = doc.getMap('clenovia').ensureMergeableMap(id) as LoroMap
      if (zmena.meno !== undefined && m.get('meno') !== zmena.meno) m.set('meno', zmena.meno)
      if (zmena.farba !== undefined && m.get('farba') !== zmena.farba) m.set('farba', zmena.farba)
      // Id nepozná každá verzia; tá, ktorá nie, ho nechá tak a ukáže začiatočné písmeno (0001 §7).
      if (zmena.zviera !== undefined && m.get('zviera') !== zmena.zviera) nastavPole(m, 'zviera', zmena.zviera)
    })
  }

  // ───────── Karty ochrany 2 (0026 §4.2) ─────────

  /**
   * Karty členov, ktorí novú ochranu už vedia; ostatní chýbajú. Do dokumentu píše ktokoľvek z rodiny, preto platí len
   * karta podpísaná oboma kľúčmi, z ktorých prvý je ten, čo má člen v reťazi.
   */
  karty(): ReadonlyMap<IdHex, OverenaKarta2> {
    const von = new Map<IdHex, OverenaKarta2>()
    const vsetky = objekt(this.d.doc.getMap('karty').toJSON())
    for (const [id, c] of this.stav.retaz.stav.clenovia) {
      const t = textAleboNic(vsetky[id])
      if (t === undefined) continue
      const k = this.#overena(t)
      if (k?.id === id && rovnakeBajty(k.identita.krivka, c.identitaPk)) von.set(id, k)
    }
    return von
  }
  readonly #overene = new Map<string, OverenaKarta2 | undefined>()
  #overena(t: string): OverenaKarta2 | undefined {
    if (!this.#overene.has(t)) {
      let k: OverenaKarta2 | undefined
      try {
        k = overKartu2(zB64(t))
      } catch {
        // Poškodená alebo podvrhnutá; pravú zapíše znova zariadenie toho, komu patrí.
      }
      this.#overene.set(t, k)
    }
    return this.#overene.get(t)
  }
  zapisKartu(karta: OverenaKarta2): Promise<void> {
    return this.spravca.zmen(this.d, 'clenovia', (doc) => doc.getMap('karty').set(karta.id, naB64(karta.bajty)))
  }

  premenuj(nazov: string): Promise<void> {
    return this.spravca.zmen(this.d, 'rodina', (doc) => doc.getMap('rodina').set('nazov', nazov))
  }
}
