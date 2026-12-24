// SPDX-License-Identifier: MPL-2.0
// Rozpoznanie textu z fotky vo vlastnom vlákne, aby sa obrazovka nezasekla. Fotka ani text nikam neodchádzajú: zo siete sa
// čítajú len súbory aplikácie, ktorých adresy dostane.

import spusti, { type TessBaseAPI } from 'tesseract.js-core/tesseract-core-simd-lstm.js'
import { akoPgm, naruby, naSedu, vyrovnajSvetlo } from './obraz'

export interface Zadanie {
  readonly jadro: string
  /** Kód jazyka → adresa slovníka. */
  readonly slovniky: Readonly<Record<string, string>>
  readonly body: Uint8ClampedArray
  readonly sirka: number
  readonly vyska: number
}
export type Sprava =
  /** Bajty, ktoré práve prišli. */
  | { readonly stiahnute: number }
  /** Koľko z fotky je prečítané, 0 až 1. */
  | { readonly podiel: number }
  | { readonly tabulka: string; readonly istota: number }
  | { readonly chyba: 'siet' | 'nejde' }

/** Text hore nohami vyjde ako nezmysel s istotou okolo 50, správne otočený nad 85. */
const NARUBY = 65

const posli = (s: Sprava): void => postMessage(s)

async function stiahni(adresa: string): Promise<ArrayBuffer> {
  const odpoved = await fetch(adresa).catch(() => undefined)
  if (!odpoved) throw new Error('siet')
  if (!odpoved.ok || !odpoved.body) throw new Error('nejde')
  const kusy: Uint8Array<ArrayBuffer>[] = []
  const citac = odpoved.body.getReader()
  for (;;) {
    const { done, value } = await citac.read().catch(() => {
      throw new Error('siet')
    })
    if (done) break
    kusy.push(value)
    posli({ stiahnute: value.length })
  }
  const cely = new Blob(kusy)
  // Slovník je zbalený; server ho mohol cestou rozbaliť sám.
  const [a, b] = new Uint8Array(await cely.slice(0, 2).arrayBuffer())
  return a === 0x1f && b === 0x8b ? new Response(cely.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : cely.arrayBuffer()
}

type Motor = (obraz: Uint8Array) => { readonly tabulka: string; readonly istota: number }

async function priprav({ jadro, slovniky }: Zadanie): Promise<Motor> {
  const [wasmBinary, ...subory] = await Promise.all([jadro, ...Object.values(slovniky)].map(stiahni))
  const modul = await spusti({
    wasmBinary: wasmBinary!,
    // Prvých 30 percent je hľadanie riadkov, ktoré trvá len chvíľu.
    TesseractProgress: (percent) => posli({ podiel: Math.max(0, (percent - 30) / 70) }),
    print() {},
    printErr() {},
  })
  const jazyky = Object.keys(slovniky)
  jazyky.forEach((j, i) => modul.FS.writeFile(`./${j}.traineddata`, new Uint8Array(subory[i]!)))
  const api: TessBaseAPI = new modul.TessBaseAPI()
  // 1 = neurónová sieť, 3 = stĺpce a odseky si nájde samo.
  if (api.Init(null, jazyky.join('+'), 1) === -1) throw new Error('nejde')
  api.SetVariable('tessedit_pageseg_mode', '3')
  const vloz = (uhol: number) => {
    if (api.SetImageFile(1, uhol) === 1) throw new Error('nejde')
  }
  return (obraz) => {
    modul.FS.writeFile('/input', obraz)
    vloz(0)
    // Šikmo odfotená strana by sa rozpadla na kúsky a stĺpce by sa pomiešali, preto sa najprv vyrovná.
    api.FindLines()
    const uhol = api.GetGradient()
    if (Math.abs(uhol) >= 0.005) vloz(uhol)
    api.Recognize(null)
    return { tabulka: api.GetTSVText(0), istota: api.MeanTextConf() }
  }
}

let motor: Promise<Motor> | undefined

addEventListener('message', ({ data }: MessageEvent<Zadanie>) => {
  void (async () => {
    try {
      const precitaj = await (motor ??= priprav(data))
      const { sirka, vyska } = data
      const obraz = vyrovnajSvetlo(naSedu(data.body, sirka * vyska), sirka, vyska)
      const prvy = precitaj(akoPgm(obraz, sirka, vyska))
      if (prvy.istota >= NARUBY) return posli(prvy)
      const druhy = precitaj(akoPgm(naruby(obraz), sirka, vyska))
      posli(druhy.istota > prvy.istota ? druhy : prvy)
    } catch (chyba) {
      motor = undefined
      posli({ chyba: chyba instanceof Error && chyba.message === 'siet' ? 'siet' : 'nejde' })
    }
  })()
})
