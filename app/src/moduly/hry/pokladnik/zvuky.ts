// SPDX-License-Identifier: MPL-2.0
// Zvuky pokladnice vyrobené v kóde: pípnutie čítačky, chyba, zásuvka a tlačiareň. Nijaký súbor sa nesťahuje.

export type ZvukPokladnice = 'pip' | 'klaves' | 'chyba' | 'zasuvka' | 'tlac' | 'terminal'
let ctx: AudioContext | undefined

function ton(c: AudioContext, od: number, hz: number, trva: number, sila: number, tvar: OscillatorType = 'square'): void {
  const [o, g] = [c.createOscillator(), c.createGain()]
  o.type = tvar
  o.frequency.value = hz
  g.gain.setValueAtTime(0, od)
  g.gain.linearRampToValueAtTime(sila, od + 0.004)
  g.gain.setValueAtTime(sila, od + trva - 0.01)
  g.gain.linearRampToValueAtTime(0, od + trva)
  o.connect(g).connect(c.destination)
  o.start(od)
  o.stop(od + trva + 0.01)
}
function sum(c: AudioContext, od: number, trva: number, sila: number, hz: number): void {
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * trva), c.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length)
  const [z, f, g] = [c.createBufferSource(), c.createBiquadFilter(), c.createGain()]
  z.buffer = b
  f.type = 'bandpass'
  f.frequency.value = hz
  g.gain.value = sila
  z.connect(f).connect(g).connect(c.destination)
  z.start(od)
}
const HRAJ: Readonly<Record<ZvukPokladnice, (c: AudioContext, t: number) => void>> = {
  pip: (c, t) => ton(c, t, 2300, 0.085, 0.05),
  klaves: (c, t) => ton(c, t, 900, 0.03, 0.02, 'triangle'),
  chyba: (c, t) => (ton(c, t, 320, 0.14, 0.05), ton(c, t + 0.19, 320, 0.2, 0.05)),
  zasuvka: (c, t) => (sum(c, t, 0.05, 0.5, 2600), sum(c, t + 0.05, 0.22, 0.28, 700), ton(c, t + 0.02, 1560, 0.25, 0.03, 'sine')),
  tlac: (c, t) => {
    for (let i = 0; i < 9; i++) sum(c, t + i * 0.075, 0.05, 0.22, 3400)
  },
  terminal: (c, t) => (ton(c, t, 1250, 0.09, 0.05, 'sine'), ton(c, t + 0.13, 1650, 0.14, 0.05, 'sine')),
}

/** Prehliadač pustí zvuk, len keď prvý raz zaznel pri ťuknutí; pokladnica sa otvára tlačidlom, takže to sedí. */
export function zahraj(co: ZvukPokladnice): void {
  try {
    ctx ??= new AudioContext({ latencyHint: 'interactive' })
    void ctx.resume()
    HRAJ[co](ctx, ctx.currentTime)
  } catch {
    // Bez zvuku sa markuje ďalej.
  }
}
