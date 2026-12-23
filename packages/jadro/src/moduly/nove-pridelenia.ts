// SPDX-License-Identifier: MPL-2.0
import type { IdHex } from '@poznamkovnik/protokol'
import { objekt } from '../dokumenty/polia'
import { jeDokumentUloh, type PridelenaUloha, prideleneHlavicky } from '../dokumenty/projekcie'
import type { UdalostJadra } from '../rozhranie'
import type { RiadokDokumentu } from '../ulozisko/databaza'

type Pridelene = Readonly<Record<string, PridelenaUloha>>

/** Zistí, čo niekto pridelil práve mne: porovná, komu veci patrili a komu patria teraz (udalosť `pridelene_mne`). */
export class NovePridelenia {
  readonly #predtym = new Map<IdHex, Pridelene>()
  /** Čo priniesla novšia verzia, kým táto pripomienky nepoznala, nie je novinka. */
  readonly #prvyRaz = new Set<IdHex>()

  constructor(
    readonly ja: () => IdHex,
    readonly oznam: (u: UdalostJadra) => void,
  ) {}

  /** Stav uložený pred štartom. */
  zaciatok(r: RiadokDokumentu): void {
    const teraz = zRiadku(r)
    if (teraz !== undefined) this.#predtym.set(r.dok, teraz)
    else if (jeDokumentUloh(r.druh)) this.#prvyRaz.add(r.dok)
  }

  zmena(r: RiadokDokumentu): void {
    const teraz = zRiadku(r)
    if (teraz === undefined) return
    const predtym = this.#predtym.get(r.dok)
    this.#predtym.set(r.dok, teraz)
    if (this.#prvyRaz.delete(r.dok)) return
    for (const [id, x] of Object.entries(teraz)) {
      const bolo = predtym?.[id]
      if (x.komu !== this.ja() || x.pridelil === x.komu || x.pridelil === '' || x.videne || (bolo?.komu === x.komu && bolo.kedy === x.kedy)) continue
      this.oznam({ druh: 'pridelene_mne', co: r.druh === 'zoznam' ? 'zoznam' : r.druh === 'terminy' ? 'termin' : 'pripomienka', id, pridelil: x.pridelil })
    }
  }
}

const zRiadku = (r: RiadokDokumentu): Pridelene | undefined => (r.druh === 'zoznam' ? prideleneHlavicky({ [r.dok]: objekt(r.hlavicka) }) : r.pridelene)
