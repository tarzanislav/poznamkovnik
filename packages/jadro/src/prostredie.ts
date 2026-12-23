// SPDX-License-Identifier: MPL-2.0
import { Chyba } from './chyby'
import type { BudikyTelefonu, MoznostiJadra, Uschova } from './rozhranie'
import { type OtvorSoket, otvorWebSocket } from './siet/spojenie'
import { MENO_ZAMKU } from './ulozisko/databaza'

/** Čo sa dá v testoch nahradiť; v aplikácii platia objekty prehliadača. */
export interface Napojenie {
  readonly idb?: IDBFactory
  readonly zamky?: Pick<LockManager, 'request'>
  readonly otvorSoket?: OtvorSoket
  readonly fetch?: (url: string, moznosti?: { method?: string; body?: Uint8Array<ArrayBuffer> }) => Promise<Pick<Response, 'ok' | 'status' | 'arrayBuffer'>>
  readonly jeSiet?: () => boolean
}

export interface Prostredie {
  readonly server: string
  readonly platforma: MoznostiJadra['platforma']
  readonly aplikacia: string
  readonly nazovZariadenia: string
  readonly uschova: Uschova
  readonly telefon: BudikyTelefonu | undefined
  readonly idb: IDBFactory
  readonly otvorSoket: OtvorSoket
  readonly fetch: NonNullable<Napojenie['fetch']>
  readonly autor: string
  teraz(): number
  /** `false` = prehliadač hlási, že zariadenie nemá sieť. `true` nesľubuje, že sa server ozve. */
  jeSiet(): boolean
}

export function prostredie(m: MoznostiJadra, n: Napojenie): Prostredie {
  return {
    server: m.server.replace(/\/$/u, ''),
    platforma: m.platforma,
    aplikacia: m.verziaAplikacie,
    nazovZariadenia: m.nazovZariadenia,
    uschova: m.uschova,
    telefon: m.telefon,
    idb: n.idb ?? indexedDB,
    otvorSoket: n.otvorSoket ?? otvorWebSocket,
    // Na sieti, ktorá spojenie prijme a potom mlčí, by sa inak čakalo celé minúty.
    fetch: n.fetch ?? ((url, x) => fetch(url, { ...(x as RequestInit), signal: AbortSignal.timeout(30_000) })),
    autor: m.autor ?? '',
    teraz: m.teraz ?? (() => Date.now()),
    jeSiet: n.jeSiet ?? (() => typeof navigator === 'undefined' || navigator.onLine !== false),
  }
}

/**
 * Jadro beží v zariadení raz (0002 §4.4, B9). Vráti funkciu na uvoľnenie zámku, alebo
 * `undefined`, ak ho drží iné okno. Prehliadač zámok uvoľní aj po páde.
 */
export async function zamkni(zamky: Pick<LockManager, 'request'> | undefined): Promise<(() => void) | undefined> {
  const z = zamky ?? (typeof navigator === 'undefined' ? undefined : navigator.locks)
  if (z === undefined) throw new Chyba('ine', 'prehliadač nemá zámky (navigator.locks)')
  return new Promise((splnene, zlyhalo) => {
    z.request(MENO_ZAMKU, { ifAvailable: true }, (zamok) => {
      if (zamok === null) {
        splnene(undefined)
        return undefined
      }
      return new Promise<void>((uvolni) => splnene(uvolni))
    }).catch(zlyhalo)
  })
}
