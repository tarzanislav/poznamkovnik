// SPDX-License-Identifier: MPL-2.0
//
// Čo je na jednom lístku: hlavné okno preň sleduje poznámku, nákup, pripomienky alebo dôležité dni a robí s ním, čo si lístok vypýta. Lístok nemôže
// povedať, ktorej veci sa to týka; vždy je to tá, ktorá je na ňom (docs/rozhodnutia/0023).

import { type Jadro, poradieMedzi, type Polozka, type Poznamka, type Zoznam } from '@poznamkovnik/jadro'
import { kamVedieOdkaz } from '@poznamkovnik/jadro/nastenka'
import type { DlazdicaNaListku, DoListka, DruhListka, OdListka, PrecoNie, VecNaListku } from '../../listok/spravy'
import { textUOkna, type TextUOkna } from '../../listok/text-u-okna'
import { SvelteMap } from 'svelte/reactivity'
import { kodChyby, najdiClena } from '../../lib/app.svelte'
import { odkazZTextu, textyDlazdic } from '../../lib/dlazdice'
import { sleduj, sledujVsetky } from '../../lib/sleduj.svelte'
import { jeSymbol } from '../../lib/symboly'
import { txt, vzhlad } from '../../lib/vzhlad.svelte'
import { platforma } from '../../platforma'
import type { SuborZPocitaca } from '../../platforma/rozhranie'
import { poradieOddeleni, rozober, zorad } from '../nakupy/logika'
import { pridajNaZoznam } from '../nakupy/pridanie'
import { nazovZoznamu, spojDvojnikov, textMnozstva } from '../nakupy/veci'
import { nahlad } from '../poznamky/logika'
import type { Listok } from './listky'
import { KLUC_SUBOROV, NAJVIAC_SUBOROV, novySubor, overSubory, zmenSubory } from './subory'

export interface Obsah {
  /** Lístok sa načítal a chce všetko. */
  zacni(): void
  prijmi(s: OdListka): void
  /** Človek na lístok pustil súbory alebo ich vybral. */
  subory(prijate: Prijate): void
  koniec(): void
}

type Prijate = { readonly subory: readonly SuborZPocitaca[]; readonly odmietnute: boolean }

let dni: typeof import('./obsah-dni.svelte') | undefined
let nastenka: typeof import('./obsah-nastenky.svelte') | undefined
let citanie: typeof import('./obsah-citania.svelte') | undefined
let casti: typeof import('./obsah-casti.svelte') | undefined
/** Pred lístkom s pripomienkami alebo dňami: ich slová ani rozpoznávanie viet nie sú v základe aplikácie. */
export async function pripravObsah(druh: DruhListka): Promise<void> {
  if (druh === 'nastenka') {
    nastenka ??= await import('./obsah-nastenky.svelte')
    return nastenka.priprav()
  }
  if (druh === 'recept' || druh === 'jedalnicek') {
    citanie ??= await import('./obsah-citania.svelte')
    return citanie.priprav()
  }
  if (druh === 'casti') {
    casti ??= await import('./obsah-casti.svelte')
    return casti.priprav()
  }
  if (dni || (druh !== 'pripomienky' && druh !== 'dni')) return
  const { pripravTexty } = await import('../pripomienky/texty.svelte')
  await pripravTexty()
  dni = await import('./obsah-dni.svelte')
}

/** Volá sa mimo komponentu; účinky ukončí `koniec`. */
export function obsahListka(jadro: Jadro, l: Listok, teraz: () => Pick<Listok, 'farba' | 'kresba'>, zvuk: () => boolean, posli: (s: DoListka) => void, otvorCast: (kam: string) => void): Obsah {
  let zacate = $state(false)
  let spracuj: (s: OdListka) => void = () => {}
  let subory: (prijate: Prijate) => void = () => {}
  const zrus = $effect.root(() => {
    $effect(() => {
      const { farba, kresba } = teraz()
      if (zacate) posli({ co: 'vzhlad', vzhlad: vzhlad.teraz, farba, zvuk: zvuk(), ...(kresba === undefined ? {} : { kresba }) })
    })
    const ide = () => zacate
    spracuj = { poznamka: () => {
      const p = poznamka(jadro, l, ide, posli)
      subory = p.subory
      return p.prijmi
    }, zoznam: () => nakup(jadro, l.id, ide, posli), pripomienky: () => dni!.pripomienky(jadro, ide, posli), dni: () => dni!.dolezite(ide, posli), nastenka: () => nastenka!.nastenka(l.id, ide, posli, otvorCast), recept: () => citanie!.recept(jadro, l.id, ide, posli), jedalnicek: () => citanie!.jedalnicek(jadro, l.id, ide, posli), casti: () => casti!.casti(jadro, ide, posli, otvorCast) }[l.druh]()
  })
  return {
    zacni: () => (zacate = true),
    prijmi: (s) => spracuj(s),
    subory: (prijate) => subory(prijate),
    koniec: zrus,
  }
}

/** Fotka v poznámke má do 100 kB; na lístok stačí zlomok. */
async function zmensenina(b: Blob): Promise<string> {
  const o = await createImageBitmap(b)
  const mierka = Math.min(1, 220 / Math.min(o.width, o.height))
  const p = document.createElement('canvas')
  p.width = Math.max(1, Math.round(o.width * mierka))
  p.height = Math.max(1, Math.round(o.height * mierka))
  p.getContext('2d')?.drawImage(o, 0, 0, p.width, p.height)
  o.close()
  return p.toDataURL('image/webp', 0.75)
}

/** Odkazy poznámky, súbory z tohto počítača a jej fotky. */
function dlazdice(jadro: Jadro, l: Listok, p: () => Poznamka | undefined, zacate: () => boolean, posli: (s: DoListka) => void): { readonly prijmi: (s: OdListka) => void; readonly subory: (prijate: Prijate) => void } {
  const { id } = l
  const okna = platforma.windows!.listky
  const nastavene = sleduj(() => jadro.nastavenia.zariadenie<unknown>(KLUC_SUBOROV, {}))
  const subory = $derived(overSubory(nastavene.hodnota)[id] ?? [])
  const odkazy = $derived(p()?.odkazy ?? [])
  const fotky = $derived(p()?.prilohy ?? [])
  const nahlady = new SvelteMap<string, string>()
  const cakaju = new Set<string>()
  $effect(() => {
    for (const f of zacate() ? fotky : []) {
      if (nahlady.has(f) || cakaju.has(f)) continue
      cakaju.add(f)
      jadro.prilohy.nahlad(f, id).then(async (b) => b && nahlady.set(f, await zmensenina(b))).catch(() => {}).finally(() => cakaju.delete(f))
    }
  })
  $effect(() => {
    if (!zacate() || !p() || !nastavene.nacitane) return
    const t = textyDlazdic(vzhlad.teraz.jazyk)
    const veci: DlazdicaNaListku[] = [
      ...odkazy.map((o): DlazdicaNaListku => ({ id: o.id, druh: 'odkaz', nazov: o.nazov || kamVedieOdkaz(o.adresa), popis: kamVedieOdkaz(o.adresa), ...(o.symbol === undefined ? {} : { symbol: o.symbol }), ...(o.farba === undefined ? {} : { farba: o.farba }) })),
      ...subory.map((s): DlazdicaNaListku => ({ id: s.id, druh: 'subor', nazov: s.nazov, popis: s.pripona || t.priecinok, symbol: s.symbol, farba: s.farba })),
      ...fotky.map((f): DlazdicaNaListku => ({ id: f, druh: 'fotka', nazov: t.fotka, popis: '', symbol: 'fotoaparat', farba: 7, ...(nahlady.has(f) ? { obrazok: nahlady.get(f)! } : {}) })),
    ]
    posli({ co: 'dlazdice', dlazdice: veci })
  })

  const nejde = (preco: PrecoNie) => posli({ co: 'dlazdicaNejde', preco })
  const kniha = () => jadro.priestor(p()?.priestor ?? '')?.poznamky
  const poChybe = (chyba: unknown) => nejde(kodChyby(chyba) === 'plne' ? 'plno' : 'nejde')
  const zmenOdkazy = (zmena: Parameters<NonNullable<ReturnType<typeof kniha>>['zmenOdkazy']>[1]) => void (kniha()?.zmenOdkazy(id, zmena) ?? Promise.reject(new Error())).catch(poChybe)

  function pridajSubory({ subory: nove, odmietnute }: Prijate): void {
    if (odmietnute) nejde('druh')
    if (nove.length === 0) return
    void zmenSubory(jadro, (v) => {
      const je = v[id] ?? []
      if (je.length + nove.length > NAJVIAC_SUBOROV) nejde('plno')
      return { ...v, [id]: [...je, ...nove.map(novySubor)].slice(0, NAJVIAC_SUBOROV) }
    }).catch(poChybe)
  }
  async function otvor(co: string): Promise<void> {
    const o = odkazy.find((x) => x.id === co)
    if (o) return void ((await okna.otvorOdkaz(o.adresa)) === 'hotovo' || nejde('nejde'))
    if (!subory.some((s) => s.id === co)) return
    const v = await okna.otvorSubor(co)
    if (v !== 'hotovo') nejde(v)
  }
  return {
    subory: pridajSubory,
    prijmi(s) {
      if (s.co === 'otvorDlazdicu') void otvor(s.id)
      if (s.co === 'pridajSubor') void okna.vyberSubory(l.cislo).then(pridajSubory, () => nejde('nejde'))
      if (s.co === 'pridajOdkaz') {
        const o = odkazZTextu(s.text)
        if (!o) return nejde('adresa')
        zmenOdkazy({ [crypto.randomUUID()]: { ...o, poradie: poradieMedzi(odkazy.at(-1)?.poradie) } })
      }
      if (s.co === 'upravDlazdicu') {
        const o = odkazy.find((x) => x.id === s.id)
        const { nazov, symbol, farba } = s
        if (o) return zmenOdkazy({ [o.id]: { adresa: o.adresa, poradie: o.poradie, nazov, symbol, farba } })
        void zmenSubory(jadro, (v) => ({ ...v, [id]: (v[id] ?? []).map((x) => (x.id === s.id && jeSymbol(symbol) ? { ...x, nazov, symbol, farba } : x)) })).catch(poChybe)
      }
      if (s.co === 'zmazDlazdice') {
        const zmizne = odkazy.filter((o) => s.ids.includes(o.id))
        if (zmizne.length > 0) zmenOdkazy(Object.fromEntries(zmizne.map((o) => [o.id, null])))
        if (subory.some((x) => s.ids.includes(x.id))) void zmenSubory(jadro, (v) => ({ ...v, [id]: (v[id] ?? []).filter((x) => !s.ids.includes(x.id)) })).catch(poChybe)
      }
    },
  }
}

function poznamka(jadro: Jadro, l: Listok, zacate: () => boolean, posli: (s: DoListka) => void): ReturnType<typeof dlazdice> {
  const { id } = l
  const priestory = sleduj(() => jadro.priestory)
  const vsetky = sledujVsetky<Poznamka>(() => (priestory.hodnota ?? []).map((p) => p.poznamky.hlavicky))
  const p = $derived(vsetky.hodnota.find((x) => x.id === id))
  $effect(() => {
    if (zacate() && p) posli({ co: 'hlavicka', druh: 'poznamka', nazov: p.nazov.trim(), meno: nahlad(p, txt()).nazov })
  })

  const veci = dlazdice(jadro, l, () => p, zacate, posli)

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

  return {
    subory: veci.subory,
    prijmi(s) {
      if (s.co === 'pise') pise?.()
      if (s.co === 'zmena') void (text ? text.prijmi(s) : Promise.reject(new Error())).catch(() => posli({ co: 'zlyhalo' }))
      veci.prijmi(s)
    },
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
    posli({ co: 'hlavicka', druh: 'zoznam', nazov, meno: nazov })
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
