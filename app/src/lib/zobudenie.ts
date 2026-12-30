// SPDX-License-Identifier: MPL-2.0
// Krátke zobudenie telefónu s Androidom (0020): čo sa urobí, keď aplikácia otvorená nie je (pozadie.ts) aj keď čaká na pozadí.

import type { Jadro } from '@poznamkovnik/jadro'
import { textyV } from '../moduly/pripomienky/texty.svelte'
import type { PlochaTelefonu } from '../platforma/rozhranie'
import { obnovPlochu, obsahPlochy, type Slova } from './nakup-na-ploche'
import { ohlasNaPozadi, uzVie } from './ohlas-na-pozadi'

/** Dotiahne novinky, prekreslí nákup na ploche a povie, čo je nové od rodiny. Výsledok sú len počty, ide do záznamov telefónu. */
export async function poZobudeni(jadro: Jadro, plocha: Pick<PlochaTelefonu, 'ukaz' | 'ohlas'>, slova: Slova): Promise<{ readonly aktualne: number; readonly ohlasene: number }> {
  const aktualne = await obnovPlochu(jadro, plocha, slova)
  return { aktualne, ohlasene: await ohlasNaPozadi(jadro, plocha, await textyV(slova.jazyk)) }
}

/**
 * Kým aplikácia žije. Plochu vidno, až keď človek z aplikácie odíde, preto sa kreslí vtedy, nie po každej zmene. Zobudenie
 * príde, keď aplikácia čaká na pozadí a druhé jadro sa otvoriť nesmie (0002 §4.1). Vracia odpojenie.
 */
export function drzPlochu(jadro: Jadro, plocha: PlochaTelefonu, slova: () => Slova, vPozadi: () => boolean): () => void {
  let koniec = false
  const ukaz = async () => {
    const obsah = await obsahPlochy(jadro, slova())
    if (!koniec) await plocha.ukaz(obsah)
  }
  const zmena = () => void (vPozadi() && ukaz().then(() => (koniec ? undefined : uzVie(jadro))).catch(() => {}))
  document.addEventListener('visibilitychange', zmena)
  const zrus = plocha.priZobudeni(async () => {
    if (koniec) return
    if (!vPozadi()) return ukaz()
    await poZobudeni(jadro, plocha, slova())
    // Človek sa mohol medzitým vrátiť; vtedy sa spojenie nezatvára.
    if (vPozadi()) await jadro.synchronizacia.predPozadim({ zavriPo: 0 })
  })
  return () => {
    koniec = true
    document.removeEventListener('visibilitychange', zmena)
    zrus()
  }
}
