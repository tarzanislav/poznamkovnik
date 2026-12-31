// SPDX-License-Identifier: MPL-2.0
// Pripomienky a dôležité dni na lístku. Zvlášť od obsah.svelte.ts, aby kvôli poznámke nebolo v pamäti rozpoznávanie viet.

import { type CasDna, type Datum, type Jadro, najblizsieDni, type Termin, type Vratitelne } from '@poznamkovnik/jadro'
import { SvelteMap } from 'svelte/reactivity'
import type { DoListka, OdListka, SkupinaUloh } from '../../listok/spravy'
import { denSuboru } from '../../lib/cas'
import { velkeZaciatocne } from '../../lib/text'
import { txt, vzhlad } from '../../lib/vzhlad.svelte'
import { DOPREDU, popisDna } from '../dni/logika'
import { sledujLudi } from '../dni/zdroje.svelte'
import { dniAgendy, rozdelUlohy } from '../prehlad/logika'
import { denSlovom, hodinaSlovom, kedyPripomienky, kedySlovom } from '../pripomienky/logika'
import { zostavNavrh } from '../pripomienky/navrh'
import { rozpoznaj } from '../pripomienky/rozpoznaj'
import { ptxt } from '../pripomienky/texty.svelte'
import { jePripomienka, predvolenyKomu, pridajPripomienku, type Uloha } from '../pripomienky/ukony'
import { sledujCas, sledujUlohy } from '../pripomienky/zdroje.svelte'

/** Koľko odškrtnutá vec na lístku ešte ostane, aby sa dal opraviť preklik. */
const NA_OPRAVU = 6_000
/** Na papier sa ich viac nezmestí. */
const NAJVIAC_DNI = 12

/** Čo mešká a čo ma čaká najbližších sedem dní; čo je pridelené niekomu inému, tu nie je. */
export function pripomienky(jadro: Jadro, zacate: () => boolean, posli: (s: DoListka) => void): (s: OdListka) => void {
  const ulohy = sledujUlohy()
  const cas = sledujCas()
  const vsetky = $derived<readonly Uloha[]>([...ulohy.pripomienky, ...ulohy.terminy])
  /** Práve odškrtnuté tak, ako boli predtým: opakovaná vec by sa inak hneď presunula na ďalší deň. */
  const hotove = new SvelteMap<string, { readonly bola: Uloha; readonly spat: Vratitelne; readonly casovac: ReturnType<typeof setTimeout> }>()
  $effect(() => () => hotove.forEach((h) => clearTimeout(h.casovac)))

  $effect(() => {
    if (zacate()) posli({ co: 'hlavicka', druh: 'pripomienky', nazov: ptxt().pripomienky, meno: ptxt().pripomienky, fotiek: 0 })
  })
  const skupiny = $derived.by<readonly SkupinaUloh[]>(() => {
    const [t, kod] = [ptxt(), txt().kod]
    const tu = [...vsetky.filter((z) => !hotove.has(z.id)), ...[...hotove.values()].map((h) => h.bola)]
    const { poTermine, tyzden } = rozdelUlohy(tu.filter(jePripomienka), tu.filter((z) => !jePripomienka(z)) as Termin[], cas.teraz, (p) => jadro.ja(p), (panel) => panel === 'po_termine')
    const riadok = (z: Uloha, meska: boolean) => {
      const kedy: { readonly datum: Datum; readonly cas?: CasDna } = jePripomienka(z) ? kedyPripomienky(z) : { datum: z.do }
      return { id: z.id, nazov: z.nazov, kedy: meska ? kedySlovom(kedy, cas.teraz, kod, t) : kedy.cas ? hodinaSlovom(kedy.cas, kod) : '', odskrtnute: hotove.has(z.id) }
    }
    return [
      ...(poTermine.length ? [{ nadpis: t.skupiny.zmeskane, meska: true, veci: poTermine.map((z) => riadok(z, true)) }] : []),
      ...dniAgendy(tyzden, []).map((d) => ({ nadpis: velkeZaciatocne(denSlovom(d.datum, cas.teraz, kod, t)), meska: false, veci: d.veci.map((z) => riadok(z, false)) })),
    ]
  })
  // Čas sa hýbe každých dvadsať sekúnd; lístku sa povie, len keď sa niečo naozaj zmenilo.
  const zmenene = $derived(JSON.stringify(skupiny))
  $effect(() => {
    if (zacate() && ulohy.nacitane) posli({ co: 'ulohy', skupiny: JSON.parse(zmenene) as readonly SkupinaUloh[] })
  })

  const kde = (z: Uloha) => (jePripomienka(z) ? jadro.priestor(z.priestor)?.pripomienky : jadro.priestor(z.priestor)?.terminy)
  const zlyhalo = (text?: string) => posli({ co: 'zlyhalo', ...(text === undefined ? {} : { text }) })
  return (s) => {
    if (s.co === 'odskrtni') {
      const uz = hotove.get(s.id)
      if (!s.ano) {
        if (!uz) return
        clearTimeout(uz.casovac)
        return void uz.spat.vrat().then(() => hotove.delete(s.id), () => zlyhalo())
      }
      const bola = vsetky.find((z) => z.id === s.id)
      if (uz || !bola) return
      void kde(bola)?.hotovo(bola.id).then((spat) => hotove.set(bola.id, { bola, spat, casovac: setTimeout(() => hotove.delete(bola.id), NA_OPRAVU) }), () => zlyhalo())
    }
    if (s.co === 'pridaj') {
      const { jazyk } = vzhlad.teraz
      const n = zostavNavrh(s.text, rozpoznaj(s.text, jazyk, new Date()), jazyk, Date.now())
      // Bez dňa je to na dnes; na lístku to hneď vidno a v Poznámkovníku sa to dá zmeniť.
      const nova = { nazov: n.nazov || s.text.trim(), termin: { datum: n.datum ?? denSuboru(new Date()), cas: n.cas }, opakovanie: n.opakovanie }
      void pridajPripomienku(nova, predvolenyKomu()).then((p) => p || zlyhalo(s.text), () => zlyhalo(s.text))
    }
  }
}

export function dolezite(zacate: () => boolean, posli: (s: DoListka) => void): (s: OdListka) => void {
  const ludia = sledujLudi()
  const cas = sledujCas()
  const dnes = $derived(denSuboru(new Date(cas.teraz)))
  $effect(() => {
    const nazov = txt().moduly.dni
    if (zacate()) posli({ co: 'hlavicka', druh: 'dni', nazov, meno: nazov, fotiek: 0 })
  })
  $effect(() => {
    if (!zacate() || !ludia.nacitane) return
    const dni = najblizsieDni(ludia.dni, dnes, DOPREDU).slice(0, NAJVIAC_DNI)
    posli({ co: 'dni', dni: dni.map((v) => ({ id: v.den.id, druh: v.den.druh, nazov: v.den.nazov, popis: popisDna(v, ptxt()), ostava: ptxt().cas.ostava(v.o) })) })
  })
  return () => {}
}
