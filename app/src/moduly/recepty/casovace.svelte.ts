// SPDX-License-Identifier: MPL-2.0
//
// Kuchynské časovače. Bežia v otvorenej aplikácii na ktorejkoľvek obrazovke a prežijú obnovenie stránky; zavretá aplikácia
// ani zamknutý telefón ich zazvoniť nenechá a obrazovka to hovorí (0012).

import { strazCinnost } from '../../lib/pokoj'
import { oznam, oznamy, zavriToast } from '../../lib/toasty.svelte'
import { zastavCitanie } from './citanie.svelte'
import { rtxt } from './texty.svelte'

const KLUC = 'poznamkovnik-casovace'
/** Čo skončilo dávno, kým bola aplikácia zavretá, už nikomu nepomôže. */
const ZABUDNI_PO = 3_600_000
/** Ako dlho zvoní, keď ho nikto nevypne. */
const ZVONI = 120_000

export interface Casovac {
  readonly id: string
  /** „Guláš, krok 2“ */
  readonly co: string
  readonly recept: string
  readonly krok: number
  /** Text, z ktorého sa spustil: „15 minút“. */
  readonly cas: string
  readonly koniec: number
}

export const zUlozenych = (text: string | null, teraz: number): readonly Casovac[] => {
  try {
    const v = JSON.parse(text ?? '[]') as unknown
    return (Array.isArray(v) ? (v as Partial<Casovac>[]) : []).filter((c): c is Casovac => typeof c?.id === 'string' && typeof c.co === 'string' && typeof c.koniec === 'number' && c.koniec > teraz - ZABUDNI_PO)
  } catch {
    return []
  }
}
const precitaj = (): string | null => {
  try {
    return localStorage.getItem(KLUC)
  } catch {
    return null
  }
}

let bezia = $state.raw<readonly Casovac[]>(zUlozenych(precitaj(), Date.now()))
let teraz = $state(Date.now())
let tik: ReturnType<typeof setInterval> | undefined

/** Zvuk smie prehliadač púšťať, len keď vznikol pri ťuknutí; preto sa pripraví pri spustení časovača. */
let zvuk: AudioContext | undefined
/** Oznam o skončenom časovači → dokedy pri ňom zvoniť. */
const zvonia = new Map<number, number>()

export const casovace = {
  get vsetky(): readonly Casovac[] {
    return bezia
  },
  ostava: (c: Casovac): number => c.koniec - teraz,
  zvoni: (): boolean => oznamy.vsetky.some((o) => zvonia.has(o.id)),
  /** Beží už časovač z tohto miesta receptu? */
  bezi: (recept: string, krok: number, cas: string): Casovac | undefined => bezia.find((c) => c.recept === recept && c.krok === krok && c.cas === cas),
}

function uloz(nove: readonly Casovac[]): void {
  bezia = nove
  try {
    if (nove.length > 0) localStorage.setItem(KLUC, JSON.stringify(nove))
    else localStorage.removeItem(KLUC)
  } catch {
    // Bez úložiska časovač beží, len neprežije obnovenie stránky.
  }
  bez()
}

/** Druhé ťuknutie na ten istý čas nespustí druhý časovač. */
export function spusti(c: Omit<Casovac, 'id' | 'koniec'>, sekund: number): void {
  if (casovace.bezi(c.recept, c.krok, c.cas)) return
  try {
    zvuk ??= new AudioContext()
    void zvuk.resume()
  } catch {
    // Bez zvuku ostane oznam a vibrovanie.
  }
  teraz = Date.now()
  uloz([...bezia, { ...c, id: crypto.randomUUID(), koniec: teraz + sekund * 1000 }].sort((a, b) => a.koniec - b.koniec))
}

export const zrus = (id: string): void => uloz(bezia.filter((c) => c.id !== id))

function pipni(): void {
  navigator.vibrate?.([300, 150, 300])
  if (zvuk?.state !== 'running') return
  for (const posun of [0, 0.25, 0.5]) {
    const [ton, hlasitost] = [zvuk.createOscillator(), zvuk.createGain()]
    const od = zvuk.currentTime + posun
    ton.frequency.value = 880
    hlasitost.gain.setValueAtTime(0.0001, od)
    hlasitost.gain.exponentialRampToValueAtTime(0.35, od + 0.02)
    hlasitost.gain.exponentialRampToValueAtTime(0.0001, od + 0.2)
    ton.connect(hlasitost).connect(zvuk.destination)
    ton.start(od)
    ton.stop(od + 0.22)
  }
}

function krok(): void {
  teraz = Date.now()
  const hotove = bezia.filter((c) => c.koniec <= teraz)
  if (hotove.length > 0) {
    zastavCitanie()
    uloz(bezia.filter((c) => c.koniec > teraz))
    for (const c of hotove) {
      const t = rtxt().varenie
      const id: number = oznam(t.uplynul(c.co), { trvaly: true, akcia: { text: t.vypnut, spusti: () => zavriToast(id) } })
      zvonia.set(id, teraz + ZVONI)
    }
  }
  // Zvoní, kým človek oznam nezavrie. Viac časovačov naraz znie ako jeden.
  for (const [id, dokedy] of [...zvonia]) if (teraz > dokedy || !oznamy.vsetky.some((o) => o.id === id)) zvonia.delete(id)
  if (zvonia.size > 0 && Math.floor(teraz / 1000) % 2 === 0) pipni()
  if (bezia.length === 0 && zvonia.size === 0) {
    clearInterval(tik)
    tik = undefined
  }
}
/** Hodiny idú, len keď niečo beží. */
function bez(): void {
  if (bezia.length > 0) tik ??= setInterval(krok, 1000)
}

/** Volá sa po načítaní modulu; dobehne aj to, čo bežalo pred obnovením stránky. */
let pripojene = false
export function pripojCasovace(): void {
  if (pripojene) return
  pripojene = true
  strazCinnost(() => (bezia.length > 0 || zvonia.size > 0) && 'casovac')
  // Uspaná stránka hodiny zastaví; po návrate sa hneď ukáže, čo medzitým uplynulo.
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && bezia.length > 0 && krok())
  bez()
}
