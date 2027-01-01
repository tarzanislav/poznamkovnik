// SPDX-License-Identifier: MPL-2.0
// Hlasy vtákov ako zoznam tónov. Z toho istého zoznamu sa hrá aj kreslí, preto obrázok presne sedí so zvukom a hru zvládne aj
// ten, kto nepočuje. Sú to napodobeniny podľa opisu v učebniciach, nie nahrávky.

import { nahodaZo } from '../nahoda'
import { aparatura, pripravZvuky, zvuk } from '../zvuky.svelte'
import type { K } from './stetec'
import type { IdVtaka } from './vtaky'

export interface Ton {
  /** Začiatok a dĺžka v sekundách. */
  readonly od: number
  readonly d: number
  /** Výška v hertzoch, cez ktorú tón prejde od začiatku po koniec. */
  readonly f: readonly number[]
  readonly g?: number
  /** Čistý pískaný tón, bohatší tón, drsný hlas alebo klopnutie. */
  readonly t?: 'cisty' | 'plny' | 'drsny' | 'klop'
  /** Chvenie: koľkokrát za sekundu a o koľko hertzov. */
  readonly chvenie?: readonly [number, number]
}
const rad = (kolko: number, co: (i: number) => Ton | readonly Ton[]): Ton[] => Array.from({ length: kolko }, (_, i) => co(i)).flat()

export const HLASY = {
  kukucka: rad(3, (i) => [{ od: i * 1.3, d: 0.17, f: [670, 690, 660], t: 'plny' }, { od: i * 1.3 + 0.3, d: 0.3, f: [545, 550, 525], t: 'plny' }]),
  sykorka: rad(4, (i) => [{ od: i * 0.68, d: 0.1, f: [5500, 5350] }, { od: i * 0.68 + 0.16, d: 0.1, f: [5500, 5350] }, { od: i * 0.68 + 0.33, d: 0.17, f: [3950, 3800] }]),
  drozd: [
    { od: 0, d: 0.24, f: [1850, 2250, 2200], t: 'plny' }, { od: 0.28, d: 0.18, f: [2300, 1750], t: 'plny' }, { od: 0.5, d: 0.34, f: [1720, 1760, 2420], t: 'plny' }, { od: 0.9, d: 0.2, f: [2060, 2040], t: 'plny' }, { od: 1.14, d: 0.36, f: [2650, 2300, 1800], t: 'plny' },
    ...rad(8, (i): Ton => ({ od: 1.56 + i * 0.07, d: 0.05, f: i % 2 ? [5200, 4300] : [3900, 5400], g: 0.35 })),
    { od: 2.6, d: 0.3, f: [1600, 2050, 2000], t: 'plny' }, { od: 2.96, d: 0.24, f: [2450, 1900], t: 'plny' }, { od: 3.26, d: 0.4, f: [1950, 1700, 1650], t: 'plny' },
  ],
  vrabec: [0, 0.38, 0.72, 1.24, 1.56, 1.98, 2.5, 2.78].map((od, i): Ton => ({ od, d: 0.11, f: [[2900, 4700, 3300], [3200, 4300, 2900], [2700, 5000, 3500]][i % 3]!, t: 'plny', g: 0.8 })),
  pinka: [
    ...(() => {
      const von: Ton[] = []
      let [od, k] = [0, 0.17]
      for (let i = 0; i < 12; i++) {
        const f = 5000 - i * 190
        von.push({ od, d: k * 0.72, f: [f + 500, f - 350], t: 'plny', g: 0.6 + i * 0.03 })
        od += k
        k *= 0.94
      }
      return von
    })(),
    { od: 1.56, d: 0.13, f: [2600, 4600], t: 'plny' }, { od: 1.71, d: 0.22, f: [4700, 3300, 2200], t: 'plny' },
  ],
  skovranok: (() => {
    const n = nahodaZo(11)
    const von: Ton[] = []
    let od = 0
    while (od < 3.6) {
      const f = 2700 + n() * 2300
      const kolko = 2 + Math.floor(n() * 5)
      const smer = n() * 1500 - 750
      for (let i = 0; i < kolko; i++) {
        von.push({ od, d: 0.05, f: [f, f + smer], g: 0.7 })
        od += 0.068
      }
    }
    return von
  })(),
  sova: [{ od: 0, d: 0.75, f: [770, 860, 850, 780], t: 'plny' }, { od: 1.9, d: 0.13, f: [770, 790], t: 'plny', g: 0.5 }, { od: 2.16, d: 0.13, f: [780, 800], t: 'plny', g: 0.6 }, { od: 2.44, d: 1.25, f: [810, 870, 850, 760], t: 'plny', chvenie: [9, 26] }],
  vyr: [0, 2].flatMap((od): Ton[] => [{ od, d: 0.4, f: [300, 345, 340], t: 'plny' }, { od: od + 0.44, d: 0.26, f: [290, 265], t: 'plny', g: 0.7 }]),
  datel: [0, 1.7].flatMap((z) => rad(13, (i): Ton => ({ od: z + i * 0.052 - i * i * 0.0006, d: 0.035, f: [900], t: 'klop', g: 1 - i * 0.055 }))),
  kacica: [0, 0.34, 0.64, 0.92, 1.18, 1.44].map((od, i): Ton => ({ od, d: 0.2 - i * 0.012, f: [300, 330, 255], t: 'drsny', g: 1 - i * 0.13 })),
  bocian: (() => {
    const von: Ton[] = []
    let od = 0
    for (let i = 0; i < 34; i++) {
      von.push({ od, d: 0.045, f: [1250 - (i % 3) * 70], t: 'klop', g: 0.5 + 0.5 * Math.sin((i / 33) * Math.PI) })
      od += 0.15 - 0.075 * Math.sin((i / 33) * Math.PI)
    }
    return von
  })(),
  mysiak: [0, 1.6].map((od): Ton => ({ od, d: 0.85, f: [2500, 3100, 2900, 2150], t: 'plny', g: 0.8, chvenie: [13, 30] })),
} as const satisfies Partial<Record<IdVtaka, readonly Ton[]>>
export type IdHlasu = keyof typeof HLASY
export const ID_HLASOV = Object.keys(HLASY) as IdHlasu[]
export const maHlas = (id: IdVtaka): id is IdHlasu => id in HLASY
export const dlzkaHlasu = (id: IdHlasu): number => Math.max(...HLASY[id].map((t) => t.od + t.d))

let hraju: AudioScheduledSourceNode[] = []
export function stopHlas(): void {
  for (const z of hraju) {
    try {
      z.stop()
    } catch {
      // Už dohral.
    }
  }
  hraju = []
}
/** Zahrá hlas; pri vypnutom zvuku neurobí nič a obrazovka ukáže len obrázok. Vráti, či je čo počuť. */
export function zahrajHlas(id: IdHlasu): boolean {
  stopHlas()
  if (!zvuk.zapnuty) return false
  pripravZvuky()
  const a = aparatura()
  if (!a) return false
  const { c, kam, sum } = a
  const zac = c.currentTime + 0.06
  try {
    for (const t of HLASY[id] as readonly Ton[]) {
      const od = zac + t.od
      const g = c.createGain()
      const sila = (t.g ?? 1) * (t.t === 'klop' ? 3.4 : t.t === 'drsny' ? 1.1 : t.f[0]! > 3000 ? 0.3 : 0.5)
      g.gain.setValueAtTime(0.0001, od)
      g.gain.exponentialRampToValueAtTime(sila, od + Math.min(0.03, t.d * 0.25))
      if (t.t !== 'klop') g.gain.setValueAtTime(sila, od + t.d * 0.6)
      g.gain.exponentialRampToValueAtTime(0.0001, od + t.d + (t.t === 'klop' ? 0.03 : 0))
      g.connect(kam)
      if (t.t === 'klop') {
        // drevené klopnutie: krátky šum cez úzky filter
        const [z, p] = [c.createBufferSource(), c.createBiquadFilter()]
        z.buffer = sum
        p.type = 'bandpass'
        p.frequency.value = t.f[0]!
        p.Q.value = 3.4
        z.connect(p).connect(g)
        z.start(od, Math.random() * 0.3, t.d + 0.05)
        hraju.push(z)
        continue
      }
      const nasobky: readonly (readonly [number, number, OscillatorType])[] = t.t === 'plny' ? [[1, 1, 'sine'], [2, 0.16, 'sine'], [3, 0.05, 'sine']] : t.t === 'drsny' ? [[1, 0.8, 'sawtooth'], [1.02, 0.5, 'sawtooth']] : [[1, 1, 'sine']]
      let vstup: AudioNode = g
      if (t.t === 'drsny') {
        const p = c.createBiquadFilter()
        p.type = 'bandpass'
        p.frequency.setValueAtTime(1100, od)
        p.frequency.linearRampToValueAtTime(1700, od + t.d * 0.4)
        p.frequency.linearRampToValueAtTime(900, od + t.d)
        p.Q.value = 1.3
        p.connect(g)
        vstup = p
      }
      for (const [n, h, druh] of nasobky) {
        const [o, v] = [c.createOscillator(), c.createGain()]
        o.type = druh
        v.gain.value = h
        o.frequency.setValueAtTime(t.f[0]! * n, od)
        t.f.slice(1).forEach((f, i) => o.frequency.linearRampToValueAtTime(f * n, od + (t.d * (i + 1)) / (t.f.length - 1)))
        if (t.chvenie) {
          const [l, s] = [c.createOscillator(), c.createGain()]
          l.frequency.value = t.chvenie[0]
          s.gain.value = t.chvenie[1] * n
          l.connect(s).connect(o.frequency)
          l.start(od)
          l.stop(od + t.d + 0.05)
          hraju.push(l)
        }
        o.connect(v).connect(vstup)
        o.start(od)
        o.stop(od + t.d + 0.05)
        hraju.push(o)
      }
    }
    return true
  } catch {
    return false
  }
}

const [NAJMENEJ, NAJVIAC] = [200, 7000]
/** Výška tónu na obrázku: 0 dolu, 1 hore; rovnaké kroky sú rovnaké intervaly. */
export const vyska = (f: number): number => Math.max(0, Math.min(1, Math.log(f / NAJMENEJ) / Math.log(NAJVIAC / NAJMENEJ)))

/** Obrázok hlasu. `po` je čas, po ktorý je už zahraný; zvyšok je bledší. */
export function kresliHlas(k: K, w: number, h: number, id: IdHlasu, po: number | undefined, farba: string, bleda: string): void {
  const dl = dlzkaHlasu(id)
  const X = (t: number): number => 10 + (t / dl) * (w - 20)
  const Y = (f: number): number => h - 10 - vyska(f) * (h - 20)
  k.clearRect(0, 0, w, h)
  k.strokeStyle = bleda
  k.globalAlpha = 0.35
  k.lineWidth = 1
  for (const f of [400, 800, 1600, 3200, 6400]) {
    k.beginPath()
    k.moveTo(6, Y(f))
    k.lineTo(w - 6, Y(f))
    k.stroke()
  }
  k.lineCap = k.lineJoin = 'round'
  for (const t of HLASY[id] as readonly Ton[]) {
    const zahrane = po === undefined || po >= t.od
    const s = 2 + (t.g ?? 1) * 3
    k.strokeStyle = zahrane ? farba : bleda
    if (t.t === 'klop') {
      // Klopnutie nemá výšku: je to zvislá čiarka cez celý obrázok.
      k.globalAlpha = (zahrane ? 0.9 : 0.55) * (0.35 + 0.65 * (t.g ?? 1))
      k.lineWidth = 3
      k.beginPath()
      k.moveTo(X(t.od), Y(330))
      k.lineTo(X(t.od), Y(4200))
      k.stroke()
      continue
    }
    const kresli = (nas: number, a: number, hr: number): void => {
      k.globalAlpha = a * (zahrane ? 1 : 0.6)
      k.lineWidth = hr
      k.beginPath()
      const N = t.chvenie ? 60 : 14
      for (let i = 0; i <= N; i++) {
        const q = (i / N) * (t.f.length - 1)
        const j = Math.min(t.f.length - 2, Math.floor(q))
        const f0 = t.f.length > 1 ? t.f[j]! + (t.f[j + 1]! - t.f[j]!) * (q - j) : t.f[0]!
        const f = (f0 + (t.chvenie ? Math.sin((i / N) * t.d * t.chvenie[0] * Math.PI * 2) * t.chvenie[1] * 1.6 : 0)) * nas
        if (f > NAJVIAC * 1.05) break
        k.lineTo(X(t.od + (i / N) * t.d), Y(f))
      }
      k.stroke()
    }
    kresli(1, 0.2, s * 2.6)
    if (t.t === 'drsny') for (const q of [2, 3, 4, 5, 6, 7]) kresli(q, 0.72 - q * 0.05, 2.4)
    else if (t.t === 'plny') kresli(2, 0.26, 1.6)
    kresli(1, 1, s)
  }
  if (po !== undefined && po < dl + 0.1) {
    k.globalAlpha = 0.9
    k.strokeStyle = farba
    k.lineWidth = 2
    k.beginPath()
    k.moveTo(X(po), 4)
    k.lineTo(X(po), h - 4)
    k.stroke()
  }
  k.globalAlpha = 1
}
