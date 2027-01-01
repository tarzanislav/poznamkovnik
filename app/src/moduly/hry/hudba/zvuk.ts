// SPDX-License-Identifier: MPL-2.0
// Nástroje vyrobené v kóde. Ten istý kód hrá naživo aj do súboru, preto uložená pesnička znie rovnako.

import { dlzkaKroku, DOB, kolkoTaktov, type Nalada, type Nastroj, type Piesen, RIADKOV, vyska, znie } from './logika'

export interface Aparatura {
  readonly c: BaseAudioContext
  readonly kam: AudioNode
  readonly sum: AudioBuffer
}

function obalka(a: Aparatura, t: number, nabeh: number, dlzka: number, hlasno: number): GainNode {
  const g = a.c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(hlasno, t + nabeh)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dlzka)
  g.connect(a.kam)
  return g
}
function ton(a: Aparatura, f: number, t: number, dlzka: number, hlasno: number, druh: OscillatorType = 'sine', nabeh = 0.005): OscillatorNode {
  const o = a.c.createOscillator()
  o.type = druh
  o.frequency.setValueAtTime(f, t)
  o.connect(obalka(a, t, nabeh, dlzka, hlasno))
  o.start(t)
  o.stop(t + dlzka + 0.02)
  return o
}
function sum(a: Aparatura, t: number, dlzka: number, druh: BiquadFilterType, f: number, hlasno: number, q = 0.8): void {
  const [z, p] = [a.c.createBufferSource(), a.c.createBiquadFilter()]
  z.buffer = a.sum
  p.type = druh
  p.frequency.value = f
  p.Q.value = q
  z.connect(p).connect(obalka(a, t, 0.002, dlzka, hlasno))
  // Stále iný kúsok šumu, aby činel neznel ako stroj; z času, nie z náhody, aby súbor vyšiel rovnako.
  z.start(t, (t * 7.3) % 0.2, dlzka + 0.02)
}

const MELODIA: Readonly<Record<Nastroj, (a: Aparatura, f: number, t: number) => void>> = {
  marimba: (a, f, t) => (ton(a, f, t, 0.55, 0.5), ton(a, f * 3.93, t, 0.1, 0.13)),
  skrinka: (a, f, t) => (ton(a, f * 2, t, 1.5, 0.28), ton(a, f * 5.52, t, 0.5, 0.06), ton(a, f * 10.9, t, 0.12, 0.03)),
  flauta: (a, f, t) => {
    ton(a, f, t, 0.5, 0.34, 'triangle', 0.045)
    ton(a, f * 2, t, 0.42, 0.05, 'sine', 0.06)
    sum(a, t, 0.09, 'bandpass', Math.min(f * 3, 6000), 0.05)
  },
  klavir: (a, f, t) => [1, 2, 3.01, 4.02].forEach((n, i) => ton(a, f * n, t, 1.15 / (i * 0.7 + 1), 0.34 / (i * 1.9 + 1), i ? 'sine' : 'triangle')),
}
export function basa(a: Aparatura, f: number, t: number): void {
  ton(a, f, t, 0.48, 0.62, 'triangle', 0.008)
  ton(a, f / 2, t, 0.4, 0.3)
}
/** Zhora: činel, tlesknutie, malý bubon, veľký bubon. */
export const BICIE: readonly ((a: Aparatura, t: number) => void)[] = [
  (a, t) => sum(a, t, 0.06, 'highpass', 7200, 0.2),
  (a, t) => [0, 0.012, 0.026].forEach((od) => sum(a, t + od, od ? 0.12 : 0.02, 'bandpass', 1500, 0.5, 1.4)),
  (a, t) => (sum(a, t, 0.15, 'bandpass', 2100, 0.5, 0.6), ton(a, 190, t, 0.09, 0.34, 'triangle')),
  (a, t) => ton(a, 150, t, 0.3, 1, 'sine', 0.003).frequency.exponentialRampToValueAtTime(44, t + 0.12),
]
export function zahrajTon(a: Aparatura, p: Pick<Piesen, 'nastroj'>, nalada: Nalada, vrstva: keyof typeof RIADKOV, riadok: number, t: number): void {
  if (vrstva === 'melodia') MELODIA[p.nastroj](a, vyska(nalada, vrstva, riadok), t)
  else if (vrstva === 'basa') basa(a, vyska(nalada, vrstva, riadok), t)
  else BICIE[riadok]!(a, t)
}
export function zahrajKrok(a: Aparatura, p: Piesen, nalada: Nalada, krok: number, t: number): void {
  for (const v of ['melodia', 'basa', 'bicie'] as const) for (let r = 0; r < RIADKOV[v]; r++) if (znie(p, v, krok, r)) zahrajTon(a, p, nalada, v, r, t)
}

/** WAV so 16 bitmi: prehrá ho každý telefón aj počítač. */
export function wav(vzorky: Float32Array, frekvencia: number): Blob {
  const d = new DataView(new ArrayBuffer(44 + vzorky.length * 2))
  const slovo = (kde: number, s: string) => [...s].forEach((z, i) => d.setUint8(kde + i, z.charCodeAt(0)))
  slovo(0, 'RIFF')
  d.setUint32(4, 36 + vzorky.length * 2, true)
  slovo(8, 'WAVEfmt ')
  d.setUint32(16, 16, true)
  d.setUint16(20, 1, true)
  d.setUint16(22, 1, true)
  d.setUint32(24, frekvencia, true)
  d.setUint32(28, frekvencia * 2, true)
  d.setUint16(32, 2, true)
  d.setUint16(34, 16, true)
  slovo(36, 'data')
  d.setUint32(40, vzorky.length * 2, true)
  vzorky.forEach((x, i) => d.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, x)) * 32_767), true))
  return new Blob([d.buffer], { type: 'audio/wav' })
}
/** Celá pesnička toľkokrát dookola, aby mala aspoň 15 sekúnd, s dozvukom na konci. */
export async function doSuboru(p: Piesen, nalada: Nalada): Promise<Blob> {
  const [krok, krokov, F] = [dlzkaKroku(p.tempo), kolkoTaktov(p) * DOB, 32_000]
  const kol = Math.max(1, Math.ceil(15 / (krok * krokov)))
  const c = new OfflineAudioContext(1, Math.ceil((krok * krokov * kol + 1.6) * F), F)
  const [stlac, hlavny, buf] = [c.createDynamicsCompressor(), c.createGain(), c.createBuffer(1, F / 2, F)]
  hlavny.gain.value = 0.5
  hlavny.connect(stlac).connect(c.destination)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  for (let k = 0; k < krokov * kol; k++) zahrajKrok({ c, kam: hlavny, sum: buf }, p, nalada, k % krokov, 0.02 + k * krok)
  return wav((await c.startRendering()).getChannelData(0), F)
}
