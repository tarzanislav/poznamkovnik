// SPDX-License-Identifier: MPL-2.0
//
// Druhý editor nad tou istou poznámkou (lístok na ploche, docs/rozhodnutia/0023). Väzba editora na Loro zmeny z toho istého
// dokumentu neukáže a krok späť by mal spoločný. Preto píše do vlastnej kópie a tá sa s dokumentom jadra zlučuje pri každej
// zmene. Ukladá a posiela ju stále len jadro.

import type { OtvorenaPoznamka } from '@poznamkovnik/jadro'
import { LoroDoc, type LoroMap } from 'loro-crdt'

export interface KopiaPoznamky extends OtvorenaPoznamka {
  /** Splní sa, keď je v zariadení uložené všetko, čo sa v kópii napísalo. */
  ulozene(): Promise<void>
}

export function kopiaPoznamky(o: OtvorenaPoznamka, zlyhalo: (chyba: unknown) => void): KopiaPoznamky {
  const hlavny = o.dokument as LoroDoc
  const doc = new LoroDoc()
  doc.import(hlavny.export({ mode: 'snapshot' }))

  const zJadra = hlavny.subscribe(() => {
    if (!((doc.oplogVersion().compare(hlavny.oplogVersion()) ?? -1) >= 0)) doc.import(hlavny.export({ mode: 'update', from: doc.oplogVersion() }))
  })
  let zapisy: Promise<unknown> = Promise.resolve()
  const doJadra = doc.subscribeLocalUpdates(() => {
    // Od verzie, ktorú má jadro, nie len poslednú zmenu: keby sa predošlá neprijala, táto by nemala na čom stáť.
    const zapis = o.prijmi(doc.export({ mode: 'update', from: hlavny.oplogVersion() }))
    zapisy = Promise.all([zapisy, zapis.catch(zlyhalo)])
  })

  const ulozene = () => zapisy.then(() => {})
  return {
    ...o,
    dokument: doc,
    kontajner: doc.getContainerById((o.kontajner as LoroMap).id),
    ulozene,
    async zatvor() {
      doc.commit()
      await ulozene()
      zJadra()
      doJadra()
      await o.zatvor()
      doc.free()
    },
  }
}
