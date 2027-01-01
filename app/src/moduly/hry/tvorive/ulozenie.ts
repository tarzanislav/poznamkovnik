// SPDX-License-Identifier: MPL-2.0
// Rozrobené kresby: nastavenie zariadenia `m17.<id>` ako pri hrách, na server nejdú. Hotový obrázok sa ukladá tou istou
// cestou ako fotka z poznámky (stiahnutie, na iPhone okno zdieľania).

import { jadro } from '../../../lib/app.svelte'
import { denSuboru } from '../../../lib/cas'
import { zaznamenajChybu } from '../../../lib/chyby'
import { prijmi } from '../../../lib/prijate.svelte'
import { oznam, oznamChybu } from '../../../lib/toasty.svelte'
import { txt } from '../../../lib/vzhlad.svelte'
import { platforma } from '../../../platforma'
import { htxt } from '../texty.svelte'

const kluc = (id: string) => `m17.${id}`
export const nacitaj = (id: string): Promise<unknown> => jadro().nastavenia.nacitajZariadenie<unknown>(kluc(id), null).catch(() => null)

/** Zapisuje po chvíli pokoja; pri odchode zo stránky hneď, lebo telefón ju môže uspať. */
export function ukladac(id: string): { zmena(stav: () => unknown): void; hned(): void } {
  let caka: (() => unknown) | undefined
  let casovac: ReturnType<typeof setTimeout> | undefined
  const hned = () => {
    clearTimeout(casovac)
    casovac = undefined
    const stav = caka?.()
    caka = undefined
    // Neúspešný zápis kreslenie neruší, len sa v ňom nedá pokračovať inokedy.
    if (stav !== undefined) void jadro().nastavenia.nastavZariadenie(kluc(id), stav).catch(() => {})
  }
  return {
    zmena(stav) {
      caka = stav
      casovac ??= setTimeout(hned, 900)
    },
    hned,
  }
}

export async function ulozObrazok(meno: string, kresli: () => HTMLCanvasElement, hotovy?: Blob): Promise<void> {
  try {
    const png = hotovy ?? (await new Promise<Blob | null>((s) => kresli().toBlob(s, 'image/png')))
    if (!png) return oznamChybu()
    const subor = new File([png], `${meno}-${denSuboru(new Date())}.png`, { type: 'image/png' })
    const v = await platforma.ulozSubor(subor.name, png)
    const t = htxt().tvorive
    // Kresbu ide rovno ukázať doma: otvorí sa „Kam to dáme?“, kde si človek vyberie aj to, kto ju uvidí.
    if (v === 'hotovo') oznam(t.ulozeny, jadro().nastavenia.ucet.hodnota().moduly.nastenka !== false ? { ms: 6000, akcia: { text: txt().moduly.pripnutNaNastenku, spusti: () => prijmi({ text: '', fotky: [subor] }) } } : { ms: 2500 })
    // iPhone otvorí okno na uloženie len krátko po ťuknutí; keď obrázok vznikal dlhšie, treba ťuknúť ešte raz.
    else if (v === 'treba_tuknut') oznam(t.pripraveny, { trvaly: true, akcia: { text: txt().spolocne.ulozit, spusti: () => void ulozObrazok(meno, kresli, png) } })
    else if (v === 'nejde') oznamChybu()
  } catch (chyba) {
    zaznamenajChybu(chyba)
    oznamChybu()
  }
}
