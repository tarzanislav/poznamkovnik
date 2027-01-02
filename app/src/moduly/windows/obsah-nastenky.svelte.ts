// SPDX-License-Identifier: MPL-2.0
// Nástenka na lístku (0025): hlavné okno posiela jej kartičky a robí s nimi, čo si lístok vypýta.

import { HLAVNA_NASTENKA, type Karticka } from '@poznamkovnik/jadro'
import { kamVedieOdkaz } from '@poznamkovnik/jadro/nastenka'
import type { DlazdicaNaListku, DoListka, OdListka } from '../../listok/spravy'
import { denSuboru } from '../../lib/cas'
import { platforma } from '../../platforma'
import { jePlatna, menoWifi, VZHLAD_VECI, zoradKarticky } from '../nastenka/logika'
import { natxt, pripravTexty } from '../nastenka/texty.svelte'
import { dlazdicaCasti, poznaCast, priprav as pripravCasti } from './obsah-casti.svelte'
import { kartickaZTextu, pridajKarticku } from '../nastenka/ukony'
import { sledujNastenky } from '../nastenka/zdroje.svelte'

/** Katalóg častí patrí k dlaždiciam, ktoré otvárajú obrazovku aplikácie. */
export const priprav = (): Promise<void> => Promise.all([pripravTexty(), pripravCasti()]).then(() => {})

const nazov = (k: Karticka): string => k.nazov || (k.fotka ? natxt().fotka : k.druh === 'kod' ? (menoWifi(k.text ?? '') ?? natxt().druhy.kod) : k.druh === 'vec' ? natxt().druhVeci[k.vec_druh as keyof ReturnType<typeof natxt>['druhVeci']] : '') || natxt().druhy.oznam

function naListok(k: Karticka): DlazdicaNaListku {
  if (k.druh === 'cast') return dlazdicaCasti(k.id, k.cast!, k.nazov)
  const { symbol, farba } = k.druh === 'vec' ? { ...VZHLAD_VECI[k.vec_druh!], ...(k.symbol === undefined ? {} : { symbol: k.symbol }), ...(k.farba === undefined ? {} : { farba: k.farba }) } : k
  const spolocne = { id: k.id, ...(symbol === undefined ? {} : { symbol }), ...(farba === undefined ? {} : { farba }) }
  if (k.druh === 'odkaz') return { ...spolocne, druh: 'odkaz', nazov: k.nazov || kamVedieOdkaz(k.adresa!), popis: kamVedieOdkaz(k.adresa!) }
  return { ...spolocne, symbol: symbol ?? 'bublina', druh: 'karticka', nazov: nazov(k), popis: k.druh === 'kod' ? natxt().ukazatKod : k.druh === 'vyzva' ? '' : (k.text?.split('\n')[0] ?? '') }
}

export function nastenka(kluc: string, zacate: () => boolean, posli: (s: DoListka) => void, otvorCast: (kam: string) => void): (s: OdListka) => void {
  const zdroj = sledujNastenky()
  const videna = $derived(zdroj.nastenky.find((v) => v.kluc === kluc))
  const platne = $derived(videna ? zoradKarticky(zdroj.karticky(videna)).filter((k) => jePlatna(k, denSuboru(new Date()))) : [])
  $effect(() => {
    if (!zacate() || !videna) return
    const meno = videna.nastenka.id === HLAVNA_NASTENKA && !videna.nastenka.nazov ? natxt().nastenka : videna.nazov
    posli({ co: 'hlavicka', druh: 'nastenka', nazov: meno, meno })
  })
  $effect(() => {
    if (zacate() && zdroj.nacitane) posli({ co: 'dlazdice', dlazdice: platne.map(naListok) })
  })
  const nejde = () => posli({ co: 'dlazdicaNejde', preco: 'nejde' })
  return (s) => {
    const v = videna
    if (!v) return
    const { karticky } = v.priestor.nastenky
    if (s.co === 'pridajOdkaz') void pridajKarticku(v.priestor, v.nastenka.id, kartickaZTextu(s.text)).then((k) => k || nejde(), nejde)
    if (s.co === 'otvorDlazdicu') {
      const k = platne.find((x) => x.id === s.id)
      if (k?.cast !== undefined) return poznaCast(k.cast) ? otvorCast(k.cast) : nejde()
      if (k?.adresa) void platforma.windows!.listky.otvorOdkaz(k.adresa).then((x) => x === 'hotovo' || nejde())
    }
    if (s.co === 'upravDlazdicu' && platne.some((x) => x.id === s.id)) void karticky.uprav(s.id, { nazov: s.nazov, symbol: s.symbol, farba: s.farba }).catch(nejde)
    if (s.co === 'zmazDlazdice') for (const id of s.ids) if (platne.some((x) => x.id === id)) void karticky.zmaz(id).catch(nejde)
  }
}
