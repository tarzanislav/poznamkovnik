// SPDX-License-Identifier: MPL-2.0
// Krátke zvuky hier vyrobené v kóde: drevené klopnutie, marimba, šum krídel. Žiadny súbor sa nesťahuje. Hrajú potichu,
// popri hudbe človeka, stíšený telefón ich stíši tiež a jedným tlačidlom sa dajú vypnúť.

import { jadro } from '../../lib/app.svelte'
import { zavibruj } from './pohyb'

const KLUC = 'm17.zvuk'
let zapnuty = $state(true)
let nacitane = false

let ctx: AudioContext | undefined
let hlavny: GainNode | undefined
let sumenie: AudioBuffer | undefined

export const zvuk = {
  get zapnuty() {
    return zapnuty
  },
  prepni() {
    zapnuty = !zapnuty
    if (zapnuty) zahraj('vyber')
    void jadro().nastavenia.nastavZariadenie(KLUC, zapnuty).catch(() => {})
  },
}

export async function nacitajZvuk(): Promise<void> {
  if (nacitane) return
  nacitane = true
  zapnuty = (await jadro().nastavenia.nacitajZariadenie<unknown>(KLUC, true).catch(() => true)) !== false
}

/** Prehliadač pustí zvuk, len keď vznikol pri ťuknutí; preto sa volá z tlačidla Hrať. */
export function pripravZvuky(): void {
  if (!zapnuty) return
  try {
    const { audioSession } = navigator as { audioSession?: { type: string } }
    if (audioSession) audioSession.type = 'ambient'
    if (!ctx) {
      ctx = new AudioContext({ latencyHint: 'interactive' })
      const stlac = ctx.createDynamicsCompressor()
      hlavny = ctx.createGain()
      hlavny.gain.value = 0.34
      // Krátka ozvena dodá tónom priestor malej miestnosti.
      const [ozvena, spat, tien, mokre] = [ctx.createDelay(0.4), ctx.createGain(), ctx.createBiquadFilter(), ctx.createGain()]
      ozvena.delayTime.value = 0.11
      spat.gain.value = 0.26
      tien.type = 'lowpass'
      tien.frequency.value = 1900
      mokre.gain.value = 0.2
      hlavny.connect(stlac)
      hlavny.connect(ozvena).connect(tien).connect(mokre).connect(stlac)
      tien.connect(spat).connect(ozvena)
      stlac.connect(ctx.destination)
      sumenie = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate)
      const d = sumenie.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      // Na pozadí je ticho, aj keby práve pršalo alebo hral bzučiak.
      document.addEventListener('visibilitychange', () => void (document.hidden || otvorenych === 0 ? ctx?.suspend() : ctx?.resume())?.catch(() => {}))
    }
    void ctx.resume()
  } catch {
    // Bez zvuku sa hrá ďalej.
  }
}
/** Pre časť Hudba, ktorá má vlastné nástroje: rovnaká hlasitosť a ozvena ako pri zvukoch hier. */
export const aparatura = (): { readonly c: AudioContext; readonly kam: AudioNode; readonly sum: AudioBuffer } | undefined => (ctx && hlavny && sumenie ? { c: ctx, kam: hlavny, sum: sumenie } : undefined)
/** Koľko obrazoviek hier a aktivít je otvorených. */
let otvorenych = 0
/**
 * Volá ju rám hry alebo aktivity pri svojom vzniku; vrátenú funkciu pri odchode. Keď nie je otvorená žiadna, nič nezahrá, ani
 * čo sa ešte len malo ozvať, a zvuk neberie batériu.
 */
export function otvorZvuky(): () => void {
  otvorenych++
  void nacitajZvuk()
  return () => {
    if (--otvorenych === 0) void ctx?.suspend().catch(() => {})
  }
}

function ton(f: number, od: number, dlzka: number, hlasno: number, druh: OscillatorType = 'sine', kam = f): void {
  const [o, g] = [ctx!.createOscillator(), ctx!.createGain()]
  const t = ctx!.currentTime + od
  o.type = druh
  o.frequency.setValueAtTime(f, t)
  if (kam !== f) o.frequency.exponentialRampToValueAtTime(kam, t + dlzka)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(hlasno, t + 0.006)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dlzka)
  o.connect(g).connect(hlavny!)
  o.start(t)
  o.stop(t + dlzka + 0.03)
}
/** Marimba: základ a krátky vysoký úder paličky. */
function marimba(f: number, od = 0, hlasno = 0.5, dlzka = 0.42): void {
  ton(f, od, dlzka, hlasno)
  ton(f * 3.93, od, 0.09, hlasno * 0.28)
}
function sum(od: number, dlzka: number, f1: number, f2: number, hlasno: number, q = 1): void {
  const [z, p, g] = [ctx!.createBufferSource(), ctx!.createBiquadFilter(), ctx!.createGain()]
  const t = ctx!.currentTime + od
  z.buffer = sumenie!
  p.type = 'bandpass'
  p.Q.value = q
  p.frequency.setValueAtTime(f1, t)
  p.frequency.exponentialRampToValueAtTime(f2, t + dlzka)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(hlasno, t + dlzka * 0.25)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dlzka)
  z.connect(p).connect(g).connect(hlavny!)
  z.start(t, Math.random() * 0.2, dlzka + 0.02)
}
/** Kameň alebo drevo na stole. */
function klop(f = 420, od = 0, hlasno = 0.5): void {
  ton(f, od, 0.075, hlasno, 'triangle', f * 0.55)
  sum(od, 0.03, 2600, 1400, hlasno * 0.6)
}

/** Pentatonika od c²: tóny, ktoré spolu znejú vždy. */
const STUPNE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98]
const stupen = (i: number) => STUPNE[Math.max(0, Math.min(STUPNE.length - 1, Math.round(i)))]!

const ZVUKY = {
  /** položenie kameňa, karty alebo čísla */
  poloz: () => klop(300, 0, 1.3),
  /** sklenený alebo bridlicový kameň na drevenej doske: klopnutie a cinknutie */
  kamen: (n) => (klop(250, 0, 1.2), ton(2350 + n * 260, 0.004, 0.16, 0.2), ton(3710 + n * 300, 0.006, 0.09, 0.1)),
  /** kamene padajú do misky */
  miska: (n) => [...Array(Math.min(8, Math.max(1, n))).keys()].forEach((i) => (klop(520 + ((i * 97) % 180), 0.06 * i, 0.55), ton(2500 + ((i * 311) % 900), 0.06 * i, 0.1, 0.13))),
  /** krok figúrky, výber políčka */
  vyber: () => klop(560, 0, 0.9),
  /** otočenie karty */
  otoc: () => (sum(0, 0.13, 900, 2600, 0.6, 0.8), klop(480, 0.1, 0.6)),
  /** nájdená dvojica; `n` = koľká za sebou, tým vyšší tón */
  dvojica: (n) => (marimba(stupen(n), 0, 0.46), marimba(stupen(n + 2), 0.085, 0.5), marimba(stupen(n + 4), 0.17, 0.42)),
  /** zjedené ovocie, získaný bod */
  bod: (n) => (ton(290, 0, 0.09, 0.5, 'sine', 720), sum(0.02, 0.07, 1500, 3200, 0.22), marimba(stupen(n % 6), 0.06, 0.3, 0.3)),
  /** veľký bod: dokončený rad, hviezda */
  hviezda: () => [0, 2, 4, 5, 7].forEach((s, i) => marimba(stupen(s), i * 0.06, 0.34, 0.5)),
  /** toto nejde */
  zle: () => (ton(196, 0, 0.16, 0.34, 'triangle', 165), ton(147, 0.09, 0.2, 0.3, 'triangle', 131)),
  zamiesaj: () => [...Array(9).keys()].forEach((i) => klop(300 + ((i * 137) % 260), i * 0.045, 0.3)),
  pomoc: () => (marimba(stupen(4), 0, 0.3, 0.6), marimba(stupen(7), 0.12, 0.26, 0.8)),
  /** krok späť */
  spat: () => (sum(0, 0.14, 2200, 700, 0.8, 0.9), klop(240, 0.09, 0.6)),
  vyhra: () => ([0, 2, 3, 5].forEach((s, i) => marimba(stupen(s), i * 0.11, 0.42, 0.6)), [3, 5, 7].forEach((s) => marimba(stupen(s), 0.5, 0.26, 1.1))),
  /** voda z krhly: tiché kvapky rôznej výšky */
  voda: () => (sum(0, 0.75, 2400, 3400, 0.07, 0.7), [0, 5, 2, 7, 4, 8, 3].forEach((s, i) => ton(stupen(s) * 1.5, 0.05 + i * 0.1, 0.09, 0.12, 'sine', stupen(s) * 2.1))),
  /** bzučiak v obvode: krátke tiché bzuknutie */
  bzuk: () => (ton(392, 0, 0.34, 0.1, 'square'), ton(396, 0, 0.34, 0.07, 'square')),
  /** zdvih pumpy: tlmené buchnutie a syk */
  pumpa: () => (ton(92, 0, 0.16, 0.4, 'sine', 58), sum(0.05, 0.2, 700, 420, 0.1, 0.7)),
  /** hrom v diaľke: hlboké dunenie, ktoré sa odvaľuje */
  hrom: () => (sum(0, 1.9, 130, 48, 2.2, 0.6), sum(0.25, 2.4, 82, 40, 1.9, 0.7), ton(54, 0, 1.3, 0.4, 'sine', 34)),
  /** kladivo na nákove: jasný zvonivý úder */
  nakova: () => (klop(190, 0, 1.3), ton(1480, 0, 0.5, 0.2), ton(2310, 0.002, 0.34, 0.14), ton(3720, 0.003, 0.2, 0.08)),
  /** rozžeravené železo vo vode */
  para: () => (sum(0, 1.7, 5200, 2300, 0.55, 0.5), sum(0.1, 1.1, 800, 300, 0.5, 0.7)),
  /** rastlinka vyrástla */
  rast: () => [0, 2, 3, 5, 7, 8].forEach((s, i) => marimba(stupen(s), i * 0.075, 0.26, 0.75)),
  prehra: () => [4, 3, 1, 0].forEach((s, i) => marimba(stupen(s) / 2, i * 0.15, 0.42, 0.5)),
} satisfies Record<string, (n: number) => void>
export type MenoZvuku = keyof typeof ZVUKY

export function zahraj(meno: MenoZvuku, n = 0): void {
  if (!zapnuty || otvorenych === 0) return
  if (!ctx) pripravZvuky()
  if (!ctx || ctx.state === 'closed') return
  if (ctx.state !== 'running') void ctx.resume()
  try {
    ZVUKY[meno](n)
  } catch {
    // Zvuk je len ozdoba.
  }
}

/** Zvuk so zavibrovaním: výhra, prehra a iné dôležité okamihy. */
export function zahrajSilno(meno: MenoZvuku, vzor: number | number[] = 18, n = 0): void {
  zahraj(meno, n)
  zavibruj(vzor)
}
