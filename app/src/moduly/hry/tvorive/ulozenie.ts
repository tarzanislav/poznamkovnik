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
import { precitaj, zapis } from '../ulozene'

const kluc = (id: string) => `m17.${id}`
/** Kresby, o ktorých už vieme, čo je z nich uložené, a čítania, ktoré ešte bežia. */
const zname = new Set<string>()
const citania = new Map<string, Promise<unknown>>()
/** `null`, keď nič uložené nie je alebo sa to nedá prečítať; cez neprečítané však `ukladac` nič nezapíše. */
export function nacitaj(id: string): Promise<unknown> {
  zname.delete(id)
  const citanie = precitaj(kluc(id)).then(
    (x) => (zname.add(id), x),
    () => null,
  )
  citania.set(id, citanie)
  return citanie
}

/** Zapisuje po chvíli pokoja; pri odchode zo stránky hneď, lebo telefón ju môže uspať. */
export function ukladac(id: string): { zmena(stav: () => unknown): void; hned(): void } {
  let caka: (() => unknown) | undefined
  let casovac: ReturnType<typeof setTimeout> | undefined
  let [stara, povedane] = [false, false]
  const hned = () => {
    clearTimeout(casovac)
    casovac = undefined
    const stav = caka
    caka = undefined
    if (!stav) return
    // Neúspešný zápis kreslenie neruší, len sa v ňom nedá pokračovať inokedy.
    if (zname.has(id)) void zapis(kluc(id), stav())
    else void poPrecitani(stav)
  }
  /** Telefón ešte číta, alebo mu čítanie zlyhalo: staršia kresba má prednosť pred novou, ktorá o nej nevie. */
  async function poPrecitani(stav: () => unknown) {
    await citania.get(id)
    if (!zname.has(id) && !stara) {
      try {
        if ((await precitaj(kluc(id))) === null) zname.add(id)
        else stara = true
      } catch {
        // Skúsi sa to znova pri ďalšej zmene.
      }
      if (!zname.has(id) && !povedane) {
        povedane = true
        oznamChybu()
      }
    }
    if (zname.has(id)) await zapis(kluc(id), stav())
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
