// SPDX-License-Identifier: MPL-2.0
//
// Text poznámky na strane hlavného okna: drží ju otvorenú v jadre, lístku posiela, čo v nej pribudlo, a jeho zmeny dáva uložiť
// jadru. Lístok má vlastnú kópiu dokumentu (text-na-listku.ts); keď píšu obaja naraz, zlúčia sa ako z dvoch zariadení.

import type { OtvorenaPoznamka } from '@poznamkovnik/jadro'
import { type LoroDoc, VersionVector } from 'loro-crdt'
import { naBase64, zBase64 } from '../platforma/android-most'
import type { DoListka, OdListka } from './spravy'
import { maVsetko, spojVerzie } from './verzia'

export interface TextUOkna {
  readonly prijmi: (s: Extract<OdListka, { co: 'zmena' }>) => Promise<void>
  readonly zatvor: () => Promise<void>
}

export function textUOkna(o: OtvorenaPoznamka, posli: (s: DoListka) => void): TextUOkna {
  const doc = o.dokument as LoroDoc
  const text = (bajty: Uint8Array) => posli({ co: 'text', zmeny: naBase64(bajty), lenCitanie: o.lenNaCitanie })
  /** Po túto verziu lístok všetko má. */
  let ma = doc.oplogVersion()
  text(doc.export({ mode: 'snapshot' }))

  const zrus = doc.subscribe(() => {
    if (maVsetko(ma, doc.oplogVersion())) return
    const zmeny = doc.export({ mode: 'update', from: ma })
    ma = doc.oplogVersion()
    text(zmeny)
  })

  return {
    async prijmi({ zmeny, verzia }) {
      // Čo prišlo z lístka, netreba posielať späť.
      ma = spojVerzie(ma, VersionVector.decode(zBase64(verzia)))
      await o.prijmi(zBase64(zmeny))
      posli({ co: 'ulozene', verzia })
    },
    async zatvor() {
      zrus()
      await o.zatvor()
    },
  }
}
