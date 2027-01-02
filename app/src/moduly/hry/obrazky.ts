// SPDX-License-Identifier: MPL-2.0
// Obrázky hier. Nový súbor hra-<meno>.webp stačí položiť medzi obrázky, hry si ho nájdu samy; kým nie je, použijú náhradu.

import { ulozNaNeskor } from '../../lib/pismo'
import { obrazokPochvaly } from '../../lib/pochvaly'
import { SUBORY_SYMBOLOV } from '../../lib/symboly-subory'
import { obrazokZvierata } from '../../lib/zvierata'
import { suborKresby } from '../../prvky/Kresba.svelte'

const HRA = import.meta.glob<string>('../../obrazky/hra-*.webp', { eager: true, query: '?url', import: 'default' })

/** Adresa obrázka `hra-<meno>.webp`, ak už je. */
export const obrazokHry = (meno: string): string | undefined => HRA[`../../obrazky/hra-${meno}.webp`]
const KARTY = import.meta.glob<string>('../../obrazky/karta-*.webp', { eager: true, query: '?url', import: 'default' })
/** Adresa obrázka `karta-<meno>.webp` (rub kariet), ak už je. */
export const obrazokKarty = (meno: string): string | undefined => KARTY[`../../obrazky/karta-${meno}.webp`]
/** Adresa maľovaného obrázka podľa celého mena súboru bez prípony (symbol-liska, clen-drak, kresba-…). */
export function obrazok(meno: string): string {
  const [, druh, id] = /^(\w+?)-(.*)$/.exec(meno) ?? []
  const zdroje: Readonly<Record<string, (id: string) => string | undefined>> = { symbol: (x) => (SUBORY_SYMBOLOV as Readonly<Record<string, string>>)[x], clen: obrazokZvierata, pochvala: obrazokPochvaly, kresba: suborKresby }
  return zdroje[druh ?? '']?.(id!) ?? ''
}

/** Obrázky hry sa pripravia naraz, aby kamene a karty nepreblikli, a ostanú v zariadení aj bez internetu. */
export async function pripravObrazky(adresy: readonly string[]): Promise<void> {
  await Promise.allSettled(
    adresy.filter(Boolean).map((a) => {
      if (a.startsWith('/')) ulozNaNeskor(a)
      const o = new Image()
      o.src = a
      return o.decode()
    }),
  )
}

/** Obrázok ako prvok na kreslenie do plátna. */
export async function nacitajObrazok(adresa: string | undefined): Promise<HTMLImageElement | undefined> {
  if (!adresa) return undefined
  const o = new Image()
  o.src = adresa
  if (adresa.startsWith('/')) ulozNaNeskor(adresa)
  return o.decode().then(() => o, () => undefined)
}

/** Súbory kódu otvorenej hry ostanú v zariadení, aby sa dala hrať aj bez internetu (zostavenie/sw.js). */
export function ulozKodHry(): void {
  for (const l of document.querySelectorAll<HTMLLinkElement>('link[href*="/assets/hry-"]')) ulozNaNeskor(new URL(l.href).pathname)
}
