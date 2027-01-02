// SPDX-License-Identifier: MPL-2.0
// Recept a jedálniček na lístku (0033). Len na čítanie: hlavné okno pošle hotové riadky v jazyku aplikácie.

import { type Datum, type Jadro, type Priestor, type Recept } from '@poznamkovnik/jadro'
import type { CastNaListku, DoListka, OdListka } from '../../listok/spravy'
import { denSuboru } from '../../lib/cas'
import { sleduj, sledujVsetky } from '../../lib/sleduj.svelte'
import { velkeZaciatocne } from '../../lib/text'
import { txt, vzhlad } from '../../lib/vzhlad.svelte'
import { sledujCas } from '../pripomienky/zdroje.svelte'
import { textMiery } from '../recepty/jednotky'
import { poCastiach } from '../recepty/suroviny'
import { pripravTexty, rtxt } from '../recepty/texty.svelte'
import { menoDna, nazovJedla, pondelok, posun } from '../recepty/tyzden'
import { jeZoZbierky, maZbierku, type ReceptZbierky } from '../recepty/zbierka'
import { nacitajZbierku } from '../recepty/zbierka.svelte'
import { natxt, pripravTexty as pripravNastenku } from '../nastenka/texty.svelte'

/** Dnes a šesť ďalších dní. */
const DNI = 7
export const priprav = (): Promise<void> => Promise.all([pripravTexty(), pripravNastenku()]).then(() => {})

function riadkyReceptu(r: Recept): readonly CastNaListku[] {
  const suroviny = poCastiach(r.suroviny).map((c, i): CastNaListku => ({
    nadpis: c.nadpis ?? (i === 0 && r.porcie ? rtxt().porcie(r.porcie) : ''),
    riadky: c.suroviny.map((s) => [textMiery(s, rtxt().jednotky, txt().kod), s.nazov + (s.poznamka ? `, ${s.poznamka}` : '')].filter(Boolean).join(' ')),
  }))
  return [...suroviny, ...(r.kroky.length > 0 ? [{ nadpis: rtxt().zapis.postup, cislovane: true as const, riadky: r.kroky.map((k) => k.text) }] : [])]
}

export function recept(jadro: Jadro, id: string, zacate: () => boolean, posli: (s: DoListka) => void): (s: OdListka) => void {
  const priestory = sleduj(() => jadro.priestory)
  const vlastne = sledujVsetky<Recept>(() => (priestory.hodnota ?? []).map((p) => p.recepty.vlastne))
  let zbierka = $state.raw<readonly ReceptZbierky[]>([])
  $effect(() => {
    const { jazyk } = vzhlad.teraz
    // Zbierka je len po slovensky a po česky; v inom jazyku ostane tá, ktorá tu už je, alebo slovenská.
    if (jeZoZbierky(id)) void nacitajZbierku(maZbierku(jazyk) ? jazyk : 'sk').then((z) => (zbierka = z), () => {})
  })
  const r = $derived(vlastne.hodnota.find((x) => x.id === id) ?? zbierka.find((x) => x.id === id))
  $effect(() => {
    if (!zacate() || !r) return
    posli({ co: 'hlavicka', druh: 'recept', nazov: r.nazov, meno: r.nazov })
    posli({ co: 'citanie', casti: riadkyReceptu(r), prazdne: '' })
  })
  return () => {}
}

export function jedalnicek(jadro: Jadro, ci: string, zacate: () => boolean, posli: (s: DoListka) => void): (s: OdListka) => void {
  const rodina = sleduj(() => jadro.rodina.priestor)
  const p = $derived<Priestor | undefined>(ci === 'rodina' ? rodina.hodnota : jadro.sukromny)
  const cas = sledujCas()
  const dnes = $derived(denSuboru(new Date(cas.teraz)))
  const jedla = sledujVsetky(() => (p ? [...new Set([dnes, posun(dnes, DNI - 1)].map(pondelok))].map((d) => p.recepty.tyzden(d)) : []))
  const recepty = sleduj(() => p?.recepty.vlastne)
  const nazov = $derived(rodina.hodnota && jadro.sukromny ? (ci === 'rodina' ? rtxt().plan.spolocny : rtxt().plan.moj) : rtxt().jedalnicek)
  $effect(() => {
    if (zacate()) posli({ co: 'hlavicka', druh: 'jedalnicek', nazov, meno: nazov })
  })
  const den = (d: Datum): CastNaListku => ({
    nadpis: velkeZaciatocne(d === dnes ? rtxt().plan.dnes : menoDna(d, txt().kod)),
    riadky: jedla.hodnota.filter((j) => j.datum === d).map((j) => `${rtxt().jedla[j.jedlo]}: ${nazovJedla(j, recepty.hodnota?.find((r) => r.id === j.recept))}`),
  })
  $effect(() => {
    if (!zacate() || !jedla.nacitane || !recepty.nacitane) return
    posli({ co: 'citanie', casti: Array.from({ length: DNI }, (_, i) => den(posun(dnes, i))).filter((c) => c.riadky.length > 0), prazdne: natxt().nicNaplanovane })
  })
  return () => {}
}
