// SPDX-License-Identifier: MPL-2.0
// Krátke pípnutie v otvorenej aplikácii: skončený časovač a nová vec v nákupe. Zvuk sa vyrobí, žiadny súbor sa nesťahuje.

let zvuk: AudioContext | undefined
let stlmene = false
/** Človek chce mať zariadenie potichu; oznamy na obrazovke ostávajú. */
export const stlm = (ano: boolean): void => void (stlmene = ano)

/**
 * Prehliadač smie zahrať, len keď zvuk vznikol pri ťuknutí; preto sa pripraví vopred. `uspi`: kým netreba hrať, nech
 * zbytočne neberie batériu.
 */
export function pripravZvuk(uspi = false): void {
  try {
    // Pípnutie má znieť popri hudbe a stíšený telefón ho má stíšiť tiež.
    const { audioSession } = navigator as { audioSession?: { type: string } }
    if (audioSession) audioSession.type = 'ambient'
    zvuk ??= new AudioContext()
    const v = zvuk
    void v.resume().then(() => (uspi ? v.suspend() : undefined))
  } catch {
    // Bez zvuku ostane oznam a vibrovanie.
  }
}

export async function pipni(kolko: number, hlasno: number): Promise<void> {
  if (!zvuk || stlmene) return
  await Promise.race([zvuk.resume(), new Promise((s) => setTimeout(s, 300))]).catch(() => {})
  if (zvuk.state !== 'running') return
  for (let i = 0; i < kolko; i++) {
    const [ton, hlasitost] = [zvuk.createOscillator(), zvuk.createGain()]
    const od = zvuk.currentTime + i * 0.25
    ton.frequency.value = 880
    hlasitost.gain.setValueAtTime(0.0001, od)
    hlasitost.gain.exponentialRampToValueAtTime(hlasno, od + 0.02)
    hlasitost.gain.exponentialRampToValueAtTime(0.0001, od + 0.2)
    ton.connect(hlasitost).connect(zvuk.destination)
    ton.start(od)
    ton.stop(od + 0.22)
  }
}
