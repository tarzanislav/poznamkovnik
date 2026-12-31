// SPDX-License-Identifier: MPL-2.0
//
// Text poznámky na strane lístka: vlastná kópia dokumentu, do ktorej píše obyčajný editor aplikácie. Nič neukladá. Čo človek
// napíše, posiela hlavnému oknu, kým nedostane potvrdenie, že je to v zariadení.

import type { OtvorenaPoznamka, Sledovane } from '@poznamkovnik/jadro'
import { decodeImportBlobMeta, LoroDoc, VersionVector } from 'loro-crdt'
import { naBase64, zBase64 } from '../platforma/android-most'
import type { OdListka } from './spravy'
import { maVsetko, spojVerzie } from './verzia'

/** Keď sa uloženie nepodarilo (plný disk), skúsi sa znova. */
const ZNOVA_PO = 5_000
const NIC_NECAKA: Sledovane<number> = { hodnota: () => 0, nacitane: () => true, pripravene: async () => 0, subscribe: (f) => (f(0), () => {}) }

export interface TextNaListku {
  readonly otvorena: OtvorenaPoznamka
  /** Pribudlo niečo inde: v hlavnom okne alebo na inom zariadení. */
  pridaj(zmeny: string): void
  ulozene(verzia: string): void
  neulozene(): void
  /** Splní sa, keď je v zariadení všetko, čo je na lístku. */
  dopis(): Promise<void>
}

/** `caka` sa zavolá, keď na lístku pribudne niečo neuložené, a znova, keď už je uložené všetko. */
export function textNaListku(prvy: string, lenCitanie: boolean, posli: (s: OdListka) => void, caka: (ano: boolean) => void): TextNaListku {
  const doc = new LoroDoc()
  doc.import(zBase64(prvy))
  /** Po túto verziu je všetko uložené v zariadení. */
  let ulozene = doc.oplogVersion()
  /** Na ceste je najviac jedna správa; čo sa napíše medzitým, odíde v ďalšej, vždy so všetkým, čo potvrdené nie je. */
  let naCeste = false
  const cakaju: (() => void)[] = []

  const jeUlozene = () => maVsetko(ulozene, doc.oplogVersion())
  function odosli() {
    if (naCeste || jeUlozene()) return
    naCeste = true
    posli({ co: 'zmena', zmeny: naBase64(doc.export({ mode: 'update', from: ulozene })), verzia: naBase64(doc.oplogVersion().encode()) })
  }
  doc.subscribeLocalUpdates(() => {
    caka(true)
    // Až po dokončení zápisu, ktorý práve ohlasuje.
    queueMicrotask(odosli)
  })

  return {
    otvorena: {
      id: 'listok',
      dokument: doc,
      kontajner: doc.getMap('telo'),
      lenNaCitanie: lenCitanie,
      cakajuceZmeny: NIC_NECAKA,
      pouziCakajuce: async () => {},
      oznamPisanie: () => posli({ co: 'pise' }),
      prijmi: async () => {},
      zatvor: async () => {},
    },
    pridaj(zmeny) {
      const bajty = zBase64(zmeny)
      doc.import(bajty)
      ulozene = spojVerzie(ulozene, decodeImportBlobMeta(bajty, false).partialEndVersionVector)
    },
    ulozene(verzia) {
      naCeste = false
      ulozene = spojVerzie(ulozene, VersionVector.decode(zBase64(verzia)))
      if (!jeUlozene()) return odosli()
      caka(false)
      for (const f of cakaju.splice(0)) f()
    },
    neulozene() {
      naCeste = false
      setTimeout(odosli, ZNOVA_PO)
    },
    dopis: () => (jeUlozene() ? Promise.resolve() : new Promise((h) => (cakaju.push(h), odosli()))),
  }
}
