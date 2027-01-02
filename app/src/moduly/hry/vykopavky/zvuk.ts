// SPDX-License-Identifier: MPL-2.0
// Zvuky náleziska: šuchot štetca, kladivko na kameni a sypanie. Hrajú do tej istej aparatúry ako ostatné zvuky hier.

import { aparatura, pripravZvuky, zvuk } from '../zvuky.svelte'

function hraj(co: (a: NonNullable<ReturnType<typeof aparatura>>, t: number) => void): void {
  if (!zvuk.zapnuty) return
  pripravZvuky()
  const a = aparatura()
  if (!a) return
  try {
    co(a, a.c.currentTime)
  } catch {
    // Zvuk je len ozdoba.
  }
}
type A = NonNullable<ReturnType<typeof aparatura>>
function sum(a: A, t: number, dlzka: number, f1: number, f2: number, hlasno: number, q: number): void {
  const [z, p, g] = [a.c.createBufferSource(), a.c.createBiquadFilter(), a.c.createGain()]
  z.buffer = a.sum
  p.type = 'bandpass'
  p.Q.value = q
  p.frequency.setValueAtTime(f1, t)
  p.frequency.exponentialRampToValueAtTime(f2, t + dlzka)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(hlasno, t + dlzka * 0.35)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dlzka)
  z.connect(p).connect(g).connect(a.kam)
  z.start(t, Math.random() * 0.2, dlzka + 0.02)
}
function ton(a: A, t: number, f: number, dlzka: number, hlasno: number, kam = f): void {
  const [o, g] = [a.c.createOscillator(), a.c.createGain()]
  o.type = 'triangle'
  o.frequency.setValueAtTime(f, t)
  o.frequency.exponentialRampToValueAtTime(kam, t + dlzka)
  g.gain.setValueAtTime(hlasno, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dlzka)
  o.connect(g).connect(a.kam)
  o.start(t)
  o.stop(t + dlzka + 0.02)
}
let naposledy = 0
/** Šuchot; najviac osemkrát za sekundu, aby splýval. */
export function suchot(sila: number): void {
  const teraz = performance.now()
  if (teraz - naposledy < 120) return
  naposledy = teraz
  hraj((a, t) => sum(a, t, 0.17, 2600 + Math.random() * 1400, 4200 + Math.random() * 1600, 0.05 + Math.min(0.16, sila * 0.05), 0.7))
}
export const buchnutie = (odpadlo: boolean): void =>
  hraj((a, t) => {
    const f = 880 + Math.random() * 260
    ton(a, t, f, 0.09, 0.55, f * 0.72)
    ton(a, t, f * 2.7, 0.045, 0.24)
    sum(a, t, 0.04, 3200, 1800, 0.5, 1)
    if (!odpadlo) return
    sum(a, t + 0.05, 0.3, 900, 380, 0.5, 0.8)
    for (let i = 0; i < 5; i++) ton(a, t + 0.08 + i * 0.045 + Math.random() * 0.02, 360 + Math.random() * 420, 0.05, 0.16, 210)
  })
/** Kosť sadla na miesto. */
export const cvaknutie = (n: number): void =>
  hraj((a, t) => {
    ton(a, t, 520 + n * 60, 0.07, 0.6, 330 + n * 40)
    ton(a, t + 0.05, 1040 + n * 90, 0.2, 0.18)
  })
