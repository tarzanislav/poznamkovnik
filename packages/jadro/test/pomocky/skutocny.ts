// SPDX-License-Identifier: MPL-2.0
import type { Soket } from '../../src/siet/spojenie'
import type { Siet } from './zariadenie'

export interface RamecSiete {
  readonly smer: 'na_server' | 'od_servera'
  readonly url: string
  readonly kto: string
  readonly data: Uint8Array | string
}

/** Skutočné spojenia so skúšobným Workerom; vie zaznamenávať rámce a odpojiť jedno zariadenie. */
export class SkutocnaSiet implements Siet {
  readonly ramce: RamecSiete[] = []
  readonly #offline = new Set<string>()
  readonly #otvorene = new Map<string, Set<WebSocket>>()
  #posun = 0

  constructor(readonly url: string) {}

  hodiny = (): number => Date.now() + this.#posun
  /** Posunie hodiny všetkých zariadení; hodiny servera posúva skúšobný server. */
  posunHodiny(ms: number): void {
    this.#posun = ms
  }

  soket(kto: string, url: string): Soket {
    if (this.#offline.has(kto)) {
      const s: Soket = { binaryType: '', onopen: null, onmessage: null, onclose: null, onerror: null, send: () => {}, close: () => {} }
      setTimeout(() => s.onclose?.({ code: 1006 }), 0)
      return s
    }
    const s = new WebSocket(url)
    const moje = this.#otvorene.get(kto) ?? new Set()
    this.#otvorene.set(kto, moje.add(s))
    s.addEventListener('close', () => moje.delete(s))
    const zapis = (smer: RamecSiete['smer'], data: unknown): void => {
      this.ramce.push({ smer, url, kto, data: typeof data === 'string' ? data : Uint8Array.from(data instanceof ArrayBuffer ? new Uint8Array(data) : (data as Uint8Array)) })
    }
    s.addEventListener('message', (e) => zapis('od_servera', e.data))
    const posli = s.send.bind(s)
    s.send = (d) => {
      zapis('na_server', d)
      posli(d)
    }
    return s as unknown as Soket
  }

  fetch = async (kto: string, url: string, m?: { method?: string; body?: Uint8Array<ArrayBuffer> }): Promise<Response> => {
    if (this.#offline.has(kto)) throw new TypeError('sieť')
    if (m?.body !== undefined) this.ramce.push({ smer: 'na_server', url, kto, data: m.body })
    return fetch(url, m as RequestInit)
  }

  /** Spojenie zmizne z pohľadu zariadenia hneď; server sa to dozvie zatvorením. */
  pretrhni(kto?: string): void {
    for (const [meno, spojenia] of this.#otvorene) {
      if (kto !== undefined && meno !== kto) continue
      for (const s of [...spojenia]) {
        spojenia.delete(s)
        const koniec = s.onclose
        s.onclose = null
        s.onmessage = null
        s.close()
        koniec?.call(s, { code: 1006 } as CloseEvent)
      }
    }
  }
  vypni(kto: string): void {
    this.#offline.add(kto)
    this.pretrhni(kto)
  }
  zapni(kto: string): void {
    this.#offline.delete(kto)
  }
}
