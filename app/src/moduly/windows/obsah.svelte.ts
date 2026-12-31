// SPDX-License-Identifier: MPL-2.0
//
// Čo je na jednom lístku: hlavné okno preň sleduje poznámku, nákup, pripomienky alebo dôležité dni a robí s ním, čo si lístok vypýta. Lístok nemôže
// povedať, ktorej veci sa to týka; vždy je to tá, ktorá je na ňom (docs/rozhodnutia/0023).

import type { Jadro, Polozka, Poznamka, Zoznam } from '@poznamkovnik/jadro'
import type { DoListka, DruhListka, OdListka, VecNaListku } from '../../listok/spravy'
import { textUOkna, type TextUOkna } from '../../listok/text-u-okna'
import { kodChyby, najdiClena } from '../../lib/app.svelte'
import { sleduj, sledujVsetky } from '../../lib/sleduj.svelte'
import { txt, vzhlad } from '../../lib/vzhlad.svelte'
import { poradieOddeleni, rozober, zorad } from '../nakupy/logika'
import { pridajNaZoznam } from '../nakupy/pridanie'
import { nazovZoznamu, spojDvojnikov, textMnozstva } from '../nakupy/veci'
import { nahlad } from '../poznamky/logika'
import type { Listok } from './listky'

export interface Obsah {
  /** Lístok sa načítal a chce všetko. */
  zacni(): void
  prijmi(s: OdListka): void
  koniec(): void
}

let dni: typeof import('./obsah-dni.svelte') | undefined
/** Pred lístkom s pripomienkami alebo dňami: ich slová ani rozpoznávanie viet nie sú v základe aplikácie. */
export async function pripravObsah(druh: DruhListka): Promise<void> {
  if (dni || (druh !== 'pripomienky' && druh !== 'dni')) return
  const { pripravTexty } = await import('../pripomienky/texty.svelte')
  await pripravTexty()
  dni = await import('./obsah-dni.svelte')
}

/** Volá sa mimo komponentu; účinky ukončí `koniec`. */
export function obsahListka(jadro: Jadro, l: Listok, teraz: () => Pick<Listok, 'farba' | 'kresba'>, potichu: () => boolean, posli: (s: DoListka) => void): Obsah {
  let zacate = $state(false)
  let spracuj: (s: OdListka) => void = () => {}
  const zrus = $effect.root(() => {
    $effect(() => {
      const { farba, kresba } = teraz()
      if (zacate) posli({ co: 'vzhlad', vzhlad: vzhlad.teraz, farba, potichu: potichu(), ...(kresba === undefined ? {} : { kresba }) })
    })
    const ide = () => zacate
    spracuj = { poznamka: () => poznamka(jadro, l.id, ide, posli), zoznam: () => nakup(jadro, l.id, ide, posli), pripomienky: () => dni!.pripomienky(jadro, ide, posli), dni: () => dni!.dolezite(ide, posli) }[l.druh]()
  })
  return {
    zacni: () => (zacate = true),
    prijmi: (s) => spracuj(s),
    koniec: zrus,
  }
}

function poznamka(jadro: Jadro, id: string, zacate: () => boolean, posli: (s: DoListka) => void): (s: OdListka) => void {
  const priestory = sleduj(() => jadro.priestory)
  const vsetky = sledujVsetky<Poznamka>(() => (priestory.hodnota ?? []).map((p) => p.poznamky.hlavicky))
  const p = $derived(vsetky.hodnota.find((x) => x.id === id))
  $effect(() => {
    if (zacate() && p) posli({ co: 'hlavicka', druh: 'poznamka', nazov: p.nazov.trim(), meno: nahlad(p, txt()).nazov, fotiek: p.prilohy.length })
  })

  let text: TextUOkna | undefined
  let pise: (() => void) | undefined
  /** Text v zariadení chýba, jadro si ho pýta zo servera; keď príde, zmení sa záznam poznámky a skúsi sa znova. */
  let chyba = $state(false)
  const priestor = $derived(p?.priestor)
  const pokus = $derived(chyba ? p?.upravene : undefined)
  $effect(() => {
    void pokus
    if (!zacate() || !priestor) return
    let plati = true
    let moj: TextUOkna | undefined
    jadro.priestor(priestor)?.poznamky.otvor(id).then(
      (o) => {
        if (!plati) return void o.zatvor()
        chyba = false
        text = moj = textUOkna(o, posli)
        pise = () => o.oznamPisanie()
      },
      (e) => {
        if (!plati) return
        chyba = kodChyby(e) === 'offline'
        posli({ co: 'nejde', preco: chyba ? 'obsah' : 'ina' })
      },
    )
    return () => {
      plati = false
      text = pise = undefined
      void moj?.zatvor().catch(() => {})
    }
  })

  return (s) => {
    if (s.co === 'pise') pise?.()
    if (s.co === 'zmena') void (text ? text.prijmi(s) : Promise.reject(new Error())).catch(() => posli({ co: 'zlyhalo' }))
  }
}

function nakup(jadro: Jadro, id: string, zacate: () => boolean, posli: (s: DoListka) => void): (s: OdListka) => void {
  const priestory = sleduj(() => jadro.priestory)
  const rodina = sleduj(() => jadro.rodina.priestor)
  const vsetky = sledujVsetky<Zoznam>(() => (priestory.hodnota ?? []).map((p) => p.zoznamy.hlavicky.vsetky))
  const z = $derived(vsetky.hodnota.find((x) => x.id === id))
  const zoznamy = $derived(z && jadro.priestor(z.priestor)?.zoznamy)
  const polozky = sleduj<readonly Polozka[]>(() => zoznamy?.polozky(id))
  const pamat = sleduj(() => zoznamy?.pamat)
  const obchody = sleduj(() => zoznamy?.obchody.vsetky)
  const obchod = $derived(obchody.hodnota?.find((o) => o.id === z?.obchod))
  const spojene = $derived(spojDvojnikov(polozky.hodnota ?? []))
  const nove = sleduj(() => jadro.nakup.nove)
  const clenovia = sleduj(() => jadro.rodina.clenovia)
  const noveTu = $derived(new Set((nove.hodnota ?? []).find((n) => n.zoznam === id)?.polozky.map((p) => p.id)))
  $effect(() => {
    if (!zacate() || !z) return
    const nazov = nazovZoznamu(z, rodina.hodnota, txt())
    posli({ co: 'hlavicka', druh: 'zoznam', nazov, meno: nazov, fotiek: 0 })
  })
  $effect(() => {
    if (!zacate() || !z || !polozky.nacitane) return
    const { kupit, kupene } = zorad(spojene.polozky, z.triedenie, poradieOddeleni(obchod?.poradie_kategorii), pamat.hodnota, vzhlad.teraz.jazyk)
    const naListok = (p: Polozka): VecNaListku => ({ id: p.id, nazov: p.nazov, mnozstvo: textMnozstva(p, txt()), poznamka: p.poznamka ?? '', odskrtnute: p.odskrtnute, nova: noveTu.has(p.id) ? (najdiClena(clenovia.hodnota ?? [], p.pridal)?.meno ?? '?') : '' })
    posli({ co: 'nakup', veci: [...kupit.flatMap((s) => s.polozky), ...kupene].map(naListok) })
  })

  let videne: ReturnType<typeof setTimeout> | undefined
  $effect(() => () => clearTimeout(videne))
  return (s) => {
    if (!z || !zoznamy) return
    // Kto sa lístka dotkol, nové veci na ňom vidí (0019); po troch sekundách už nové nie sú.
    if (s.co === 'dotyk' && noveTu.size > 0) videne ??= setTimeout(() => ((videne = undefined), void jadro.nakup.videne(id).catch(() => {})), 3_000)
    if (s.co === 'odskrtni') {
      if (!(polozky.hodnota ?? []).some((p) => p.id === s.id)) return
      const ids = [s.id, ...(spojene.dvojnici.get(s.id) ?? [])]
      Promise.all(ids.map((x) => zoznamy.odskrtni(id, x, s.ano))).catch(() => posli({ co: 'zlyhalo' }))
    }
    if (s.co === 'pridaj') {
      const nove = rozober(s.text, vzhlad.teraz.jazyk)
      const kam = jadro.priestor(z.priestor)
      if (nove.length > 0 && kam) pridajNaZoznam(kam, id, nove).catch(() => posli({ co: 'zlyhalo', text: s.text }))
    }
  }
}
