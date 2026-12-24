// SPDX-License-Identifier: MPL-2.0
// Fotka strany → text, celé v tomto zariadení. Jadro a slovníky sa stiahnu z adresy aplikácie, až keď ich niekto prvý raz
// použije; potom ich drží pomocný skript a funguje to aj bez internetu (0012).

import jadro from 'tesseract.js-core/tesseract-core-simd-lstm.wasm?url'
import ces from '@tesseract.js-data/ces/4.0.0_best_int/ces.traineddata.gz?url'
import slk from '@tesseract.js-data/slk/4.0.0_best_int/slk.traineddata.gz?url'
import { ulozNaNeskor } from '../../../lib/pismo'
import { platforma } from '../../../platforma'
import { opravText, riadkyZTabulky } from './oprav'
import type { Sprava, Zadanie } from './tesseract-robotnik'
import robotnik from './tesseract-robotnik?worker&url'
import { BAJTOV } from './velkost'

/** Dlhšia strana obrazu na čítanie. Väčší je pomalší a presnejší už nie je. */
const STRANA = 2400

export type Stav = { readonly krok: 'stahuje' | 'cita'; readonly podiel: number }
export type Vysledok = { readonly text: string; readonly istota: number } | { readonly chyba: 'siet' | 'nejde' }

/** Je všetko potrebné už v zariadení? Aplikácia pre Android to má v sebe. */
export async function jePripravene(): Promise<boolean> {
  if (platforma.platforma === 'android') return true
  try {
    return (await Promise.all([jadro, slk, ces].map((s) => caches.match(s)))).every(Boolean)
  } catch {
    return false
  }
}

/** Prehliadač fotku pri kreslení sám otočí podľa údaja z fotoaparátu. */
function body(fotka: HTMLImageElement): ImageData {
  const mierka = Math.min(2, STRANA / Math.max(fotka.naturalWidth, fotka.naturalHeight))
  const platno = document.createElement('canvas')
  platno.width = Math.max(1, Math.round(fotka.naturalWidth * mierka))
  platno.height = Math.max(1, Math.round(fotka.naturalHeight * mierka))
  const kresli = platno.getContext('2d', { willReadFrequently: true })
  if (!kresli) throw new Error('Plátno nie je k dispozícii')
  kresli.imageSmoothingQuality = 'high'
  // Obrázok s priehľadným pozadím by bol inak čierny.
  kresli.fillStyle = '#fff'
  kresli.fillRect(0, 0, platno.width, platno.height)
  kresli.drawImage(fotka, 0, 0, platno.width, platno.height)
  return kresli.getImageData(0, 0, platno.width, platno.height)
}

/** Číta fotky jednu po druhej. Medzi nimi si nechá všetko pripravené, po `zavri` pustí aj pamäť. */
export class Citacka {
  private vlakno: Worker | undefined
  private zavreta = false

  async precitaj(fotka: HTMLImageElement, stav: (s: Stav) => void): Promise<Vysledok> {
    let obraz: ImageData
    try {
      obraz = body(fotka)
    } catch {
      return { chyba: 'nejde' }
    }
    // Vlákno, ktoré sa bez internetu nestiahlo, svoju príčinu nepovie, preto sa jeho súbor vypýta najprv takto.
    if (!this.vlakno && !(await fetch(robotnik).catch(() => undefined))) return { chyba: 'siet' }
    if (this.zavreta) return { chyba: 'nejde' }
    const vlakno = (this.vlakno ??= new Worker(robotnik, { type: 'module' }))
    const zadanie: Zadanie = { jadro, slovniky: { slk, ces }, body: obraz.data, sirka: obraz.width, vyska: obraz.height }
    let stiahnute = 0
    const v = await new Promise<Exclude<Sprava, { stiahnute: number } | { podiel: number }>>((hotovo) => {
      vlakno.onerror = () => hotovo({ chyba: 'nejde' })
      vlakno.onmessage = ({ data }: MessageEvent<Sprava>) => {
        if ('stiahnute' in data) stav({ krok: 'stahuje', podiel: Math.min(1, (stiahnute += data.stiahnute) / BAJTOV) })
        else if ('podiel' in data) stav({ krok: 'cita', podiel: data.podiel })
        else hotovo(data)
      }
      vlakno.postMessage(zadanie, [obraz.data.buffer])
    })
    if ('chyba' in v) {
      this.pusti()
      return v
    }
    for (const s of [robotnik, jadro, slk, ces]) ulozNaNeskor(s)
    return { text: opravText(riadkyZTabulky(v.tabulka)), istota: v.istota }
  }

  zavri(): void {
    this.zavreta = true
    this.pusti()
  }

  private pusti(): void {
    this.vlakno?.terminate()
    this.vlakno = undefined
  }
}
