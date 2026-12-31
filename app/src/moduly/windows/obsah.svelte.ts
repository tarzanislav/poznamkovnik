// SPDX-License-Identifier: MPL-2.0
//
// Čo je na jednom lístku: hlavné okno preň sleduje poznámku, nákup, pripomienky alebo dôležité dni a robí s ním, čo si lístok vypýta. Lístok nemôže
// povedať, ktorej veci sa to týka; vždy je to tá, ktorá je na ňom (docs/rozhodnutia/0023).

import { type CasDna, type Datum, type Jadro, najblizsieDni, type Polozka, type Poznamka, type Termin, type Vratitelne, type Zoznam } from '@poznamkovnik/jadro'
import { SvelteMap } from 'svelte/reactivity'
import type { DoListka, DruhListka, OdListka, SkupinaUloh, VecNaListku } from '../../listok/spravy'
import { textUOkna, type TextUOkna } from '../../listok/text-u-okna'
import { kodChyby, najdiClena } from '../../lib/app.svelte'
import { denSuboru } from '../../lib/cas'
import { sleduj, sledujVsetky } from '../../lib/sleduj.svelte'
import { velkeZaciatocne } from '../../lib/text'
import { txt, vzhlad } from '../../lib/vzhlad.svelte'
import { DOPREDU, popisDna } from '../dni/logika'
import { sledujLudi } from '../dni/zdroje.svelte'
import { poradieOddeleni, rozober, zorad } from '../nakupy/logika'
import { pridajNaZoznam } from '../nakupy/pridanie'
import { nazovZoznamu, spojDvojnikov, textMnozstva } from '../nakupy/veci'
import { nahlad } from '../poznamky/logika'
import { dniAgendy, rozdelUlohy } from '../prehlad/logika'
import { denSlovom, hodinaSlovom, kedyPripomienky, kedySlovom } from '../pripomienky/logika'
import { zostavNavrh } from '../pripomienky/navrh'
import { rozpoznaj } from '../pripomienky/rozpoznaj'
import { pripravTexty, ptxt } from '../pripomienky/texty.svelte'
import { jePripomienka, predvolenyKomu, pridajPripomienku, type Uloha } from '../pripomienky/ukony'
import { sledujCas, sledujUlohy } from '../pripomienky/zdroje.svelte'
import type { Listok } from './listky'

export interface Obsah {
  /** Lístok sa načítal a chce všetko. */
  zacni(): void
  prijmi(s: OdListka): void
  koniec(): void
}

/** Slová pripomienok a dní nie sú v základe aplikácie. */
export const pripravObsah = async (druh: DruhListka): Promise<void> => void ((druh === 'pripomienky' || druh === 'dni') && (await pripravTexty()))

/** Volá sa mimo komponentu; účinky ukončí `koniec`. */
export function obsahListka(jadro: Jadro, l: Listok, farba: () => number, posli: (s: DoListka) => void): Obsah {
  let zacate = $state(false)
  let spracuj: (s: OdListka) => void = () => {}
  const zrus = $effect.root(() => {
    $effect(() => {
      if (zacate) posli({ co: 'vzhlad', vzhlad: vzhlad.teraz, farba: farba() })
    })
    const ide = () => zacate
    spracuj = { poznamka: () => poznamka(jadro, l.id, ide, posli), zoznam: () => nakup(jadro, l.id, ide, posli), pripomienky: () => pripomienky(jadro, ide, posli), dni: () => dolezite(ide, posli) }[l.druh]()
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

/** Koľko odškrtnutá vec na lístku ešte ostane, aby sa dal opraviť preklik. */
const NA_OPRAVU = 6_000
/** Na papier sa ich viac nezmestí. */
const NAJVIAC_DNI = 12

/** Čo mešká a čo ma čaká najbližších sedem dní; čo je pridelené niekomu inému, tu nie je. */
function pripomienky(jadro: Jadro, zacate: () => boolean, posli: (s: DoListka) => void): (s: OdListka) => void {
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

function dolezite(zacate: () => boolean, posli: (s: DoListka) => void): (s: OdListka) => void {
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
