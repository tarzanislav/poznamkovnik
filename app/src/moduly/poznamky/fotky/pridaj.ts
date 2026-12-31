// SPDX-License-Identifier: MPL-2.0
// Pridanie fotiek do poznámky (a jednej k receptu, 0021): z fotoaparátu, zo súboru, zo schránky, pretiahnutím aj z inej aplikácie.

import type { Id, Poznamka, Priestor } from '@poznamkovnik/jadro'
import { jadro, skus } from '../../../lib/app.svelte'
import { zaznamenajChybu } from '../../../lib/chyby'
import { oznam, oznamChybu } from '../../../lib/toasty.svelte'
import { NARAZ, obrazky, pripravFotku, type PripravenaFotka, V_POZNAMKE } from '../fotky'
import { ftxt } from './texty.svelte'

/** `ostava` sa volá pred každou fotkou a na konci s nulou. Vráti, koľko fotiek je uložených. */
export async function pridajFotky(subory: readonly File[], p: Pick<Poznamka, 'id' | 'priestor' | 'okruh' | 'prilohy'>, ostava: (n: number) => void = () => {}, druh: 'poznamka' | 'recept' = 'poznamka'): Promise<number> {
  const t = ftxt()
  const vsetky = obrazky(subory)
  if (vsetky.length === 0) {
    oznamChybu(t.lenObrazky)
    return 0
  }
  const volnych = Math.max(0, V_POZNAMKE - p.prilohy.length)
  const beriem = vsetky.slice(0, Math.min(NARAZ, volnych))
  let ulozene = 0
  let neotvorene = 0
  let bezMiesta = 0
  try {
    // Po jednej: dvanásťmegapixelová fotka zaberie pri zmenšovaní asi 50 MB pamäte.
    for (const [i, subor] of beriem.entries()) {
      ostava(beriem.length - i)
      let f: PripravenaFotka
      try {
        f = await pripravFotku(subor)
      } catch (chyba) {
        zaznamenajChybu(chyba)
        neotvorene++
        continue
      }
      const v = await skus(() => jadro().prilohy.uloz(f.obsah, f.nahlad, { priestor: p.priestor, okruh: p.okruh, druh, id: p.id }, { sirka: f.sirka, vyska: f.vyska }))
      // Chybu zápisu už oznámilo `skus`; ďalšia by dopadla rovnako.
      if (!v) return ulozene
      ulozene++
      if (!v.zdielana) bezMiesta++
    }
  } finally {
    ostava(0)
  }
  // Jeden oznam, ten najdôležitejší.
  if (neotvorene > 0) oznamChybu(t.neotvorila)
  else if (bezMiesta > 0) oznam(`${t.plno} ${t.plnoRada}`, { ms: 15_000 })
  else if (vsetky.length > volnych) oznam(t.vPoznamke(V_POZNAMKE))
  else if (vsetky.length > NARAZ) oznam(t.naraz(NARAZ))
  return ulozene
}

/**
 * Poznámka, ktorá vznikne rovno s fotkou (0025). Založí sa, až keď je fotka pripravená, a keď sa fotka neuloží, nič po nej
 * neostane. `undefined`: nepodarilo sa, človek už vie prečo.
 */
export async function zalozSFotkou(subor: File, priestor: Priestor, nazov: string): Promise<{ readonly poznamka: Id; readonly fotka: Id } | undefined> {
  const t = ftxt()
  let f: PripravenaFotka
  try {
    f = await pripravFotku(subor)
  } catch (chyba) {
    zaznamenajChybu(chyba)
    return void oznamChybu(t.neotvorila)
  }
  const p = await skus(() => priestor.poznamky.vytvor({ nazov }, { okruh: 'vsetci' }))
  if (!p) return undefined
  const v = await skus(() => jadro().prilohy.uloz(f.obsah, f.nahlad, { priestor: p.priestor, okruh: p.okruh, druh: 'poznamka', id: p.id }, { sirka: f.sirka, vyska: f.vyska }))
  if (!v) {
    await priestor.poznamky.zmaz(p.id).catch(zaznamenajChybu)
    return undefined
  }
  if (!v.zdielana) oznam(`${t.plno} ${t.plnoRada}`, { ms: 15_000 })
  return { poznamka: p.id, fotka: v.id }
}
