// SPDX-License-Identifier: MPL-2.0
// Čo sa dá s rozpočtom urobiť. Sumy ani poznámky nejdú do záznamov chýb.

import type { Id, KategoriaRozpoctu, Novy, OtvorenyRozpocet, PravidelnaPlatba, Transakcia } from '@poznamkovnik/jadro'
import { skus } from '../../lib/app.svelte'
import { chod } from '../../lib/cesta.svelte'
import { oznam, oznamChybu, oznamSoSpat } from '../../lib/toasty.svelte'
import { txt } from '../../lib/vzhlad.svelte'
import { platforma } from '../../platforma'
import { btxt } from './texty.svelte'
import type { ZdrojRozpoctu } from './zdroje.svelte'

/** Zápis do zvoleného rozpočtu. Prvý mu určí menu; chybu povie človeku a vráti `undefined`. */
export function zapisDo<T>({ otvoreny, rozpocty, hlavicka, mena }: ZdrojRozpoctu, uloha: (r: OtvorenyRozpocet) => Promise<T>): Promise<T | undefined> {
  return skus(async () => {
    if (hlavicka!.vytvorene === 0) await rozpocty!.uprav(hlavicka!.id, { mena })
    return uloha(otvoreny!)
  })
}

export async function pridajZapis(z: ZdrojRozpoctu, novy: Novy<Transakcia>, popis: string, otvorit = false): Promise<boolean> {
  const r = z.otvoreny!
  const t = await zapisDo(z, () => r.pridajTransakciu(novy))
  if (t) oznamSoSpat(btxt().zapis.pridane(popis), { vrat: async () => void (await r.zmazTransakciu(t.id)) }, 'pridane', undefined, otvorit ? () => chod('rozpocet') : undefined)
  return t !== undefined
}
export async function zmazZapis(z: ZdrojRozpoctu, id: Id, popis: string): Promise<void> {
  const v = await zapisDo(z, (r) => r.zmazTransakciu(id))
  if (v) oznamSoSpat(btxt().okno.zmazane(popis), v, 'zmazane', id)
}
export async function presunZapis(z: ZdrojRozpoctu, id: Id): Promise<void> {
  if (await zapisDo(z, (r) => r.presunTransakciu(id, z.druhyPriestor!).then(() => true))) oznam(btxt().okno.presunute)
}

export async function zaplat(z: ZdrojRozpoctu, p: PravidelnaPlatba): Promise<void> {
  const v = await zapisDo(z, (r) => r.zaplat(p.id))
  if (v) oznamSoSpat(btxt().platby.zaplateneCo(p.nazov), v, 'pridane')
}
export async function zmazPlatbu(z: ZdrojRozpoctu, p: PravidelnaPlatba): Promise<void> {
  const v = await zapisDo(z, (r) => r.pravidelne.zmaz(p.id))
  if (v) oznamSoSpat(btxt().okno.zmazane(p.nazov), v, 'zmazane', p.id)
}
export async function zmazKategoriu(z: ZdrojRozpoctu, k: KategoriaRozpoctu, nazov: string): Promise<void> {
  const v = await zapisDo(z, (r) => r.kategorie.zmaz(k.id))
  if (v) oznamSoSpat(btxt().kategorie.zmazana(nazov), v, 'zmazane', k.id)
}

export async function ulozTabulku(nazov: string, obsah: string): Promise<void> {
  const subor = new Blob([obsah], { type: 'text/csv;charset=utf-8' })
  const v = await platforma.ulozSubor(nazov, subor)
  if (v === 'hotovo') oznam(btxt().csv.hotovo)
  // iPhone otvorí okno na uloženie len krátko po ťuknutí.
  else if (v === 'treba_tuknut') oznam(btxt().csv.nadpis, { trvaly: true, akcia: { text: txt().spolocne.ulozit, spusti: () => void ulozTabulku(nazov, obsah) } })
  else if (v === 'nejde') oznamChybu()
}
