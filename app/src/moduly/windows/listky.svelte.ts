// SPDX-License-Identifier: MPL-2.0
//
// Lístky na ploche (docs/rozhodnutia/0023): čo je prilepené, otváranie ich okien a správy medzi nimi a touto stránkou.
// Jadro beží len tu; lístok dostane, čo má ukázať, a pýta sa o každú zmenu.

import type { Jadro } from '@poznamkovnik/jadro'
import { type DoListka, type DruhListka, poRade, precitaj } from '../../listok/spravy'
import { skus } from '../../lib/app.svelte'
import { stlm } from '../../lib/ohlas'
import { dotykInde, strazCinnost } from '../../lib/pokoj'
import { strazRozpisane } from '../../lib/rozpisane'
import { sleduj, sledujVsetky } from '../../lib/sleduj.svelte'
import { oznam, oznamChybu } from '../../lib/toasty.svelte'
import { vzhlad } from '../../lib/vzhlad.svelte'
import { platforma } from '../../platforma'
import { farbaPlochy } from '../../platforma/android'
import type { UdalostListka, VzhladOkna } from '../../platforma/rozhranie'
import type { PolozkaMenu } from '../../prvky/Menu.svelte'
import { jeZoZbierky } from '../recepty/zbierka'
import { type CastNaPloche, KLUC_CASTI, KLUC_LISTKOV, KLUC_ZVUKU, type Listok, NAJVIAC_LISTKOV, overCasti, overListky, prilep, volnaFarba, volnaKresba, VSETKO, zmen } from './listky'
import type { Obsah } from './obsah.svelte'
import { KLUC_SUBOROV, overSubory, zmenSubory } from './subory'
import { wtxt } from './texty.svelte'

const { windows } = platforma
/** Koľko má lístok na odovzdanie posledných písmen, keď sa aplikácia ukončuje alebo obnovuje. */
const NA_DOPISANIE = 1_500
const NAJNESKOR_UKAZ = 3_000

export { VSETKO }
type Uprava = (listky: readonly Listok[]) => readonly Listok[]

/** Prilepené lístky tak, ako sú uložené. */
let listky = $state.raw<readonly Listok[]>([])
/** Zmení uložené lístky; vždy podľa toho, čo je uložené teraz, aby sa dve rýchle zmeny neprepísali. */
let uprav: ((zmena: Uprava) => Promise<void>) | undefined
let presunSubory: ((id: string, noveId: string) => Promise<void>) | undefined
/** Smú oznámenia na tomto počítači zaznieť? */
let zvuk = $state(false)
/** Id vecí, ktoré sú na zoznamoch, teda nie v koši. */
let zive: ReadonlySet<string> = $state.raw(new Set())
const jeTu = (l: Pick<Listok, 'druh' | 'id'>): boolean => zive.has(l.id) || (l.druh === 'recept' && jeZoZbierky(l.id))
/** Lístok, ktorý si človek práve prilepil; do toho jediného sa hneď píše. */
let novy: number | undefined

/** Je na ploche? Volať v `$derived`. */
export const jeNaPloche = (druh: DruhListka, id: string): boolean => listky.some((l) => l.druh === druh && l.id === id)
export const naPlochu = (druh: DruhListka, id: string, ano: boolean): void => {
  const je = listky.find((l) => l.druh === druh && l.id === id)
  if (ano && !je) void prilepTeraz(druh, id)
  if (!ano && je) void odlep(je.cislo)
}

/** Koľko lístkov je na ploche; prilepené, ktorých vec je v koši, sa nerátajú. Volať v `$derived`. */
export const kolkoNaPloche = (): number => listky.filter((l) => jeTu(l)).length

/** Obrazovky aplikácie na spoločnom lístku. */
let casti = $state.raw<readonly CastNaPloche[]>([])
let upravCasti: ((zmena: (c: readonly CastNaPloche[]) => readonly CastNaPloche[]) => Promise<void>) | undefined
export const jeCastNaPloche = (kam: string): boolean => jeNaPloche('casti', VSETKO) && casti.some((c) => c.kam === kam)
/** Ťuknutie vo výbere: pridá dlaždicu, druhé ju odoberie. Lístok vznikne s prvou a zmizne s poslednou. */
export async function prepniCast(c: CastNaPloche): Promise<void> {
  const je = jeCastNaPloche(c.kam)
  const spolu = jeNaPloche('casti', VSETKO) ? casti : []
  const nove = je ? spolu.filter((x) => x.kam !== c.kam) : [...spolu, { kam: c.kam, nazov: c.nazov }]
  await skus(async () => upravCasti?.(() => nove))
  if (nove.length === 0) naPlochu('casti', VSETKO, false)
  else if (!jeNaPloche('casti', VSETKO)) naPlochu('casti', VSETKO, true)
}

/** Položka do ponuky poznámky alebo nákupu. Volať v `$derived`, aby sa po prilepení zmenila. */
export function polozkaMenu(druh: DruhListka, id: string): PolozkaMenu {
  const je = listky.find((l) => l.druh === druh && l.id === id)
  const t = wtxt().listok
  return je ? { text: t.zlozit, ikona: 'pripnute', akcia: () => void odlep(je.cislo) } : { text: t.prilepit, ikona: 'pripnut', akcia: () => void prilepTeraz(druh, id) }
}

const prilepTeraz = (druh: DruhListka, id: string) =>
  skus(async () => {
    let plno = false
    const prvy = listky.length === 0
    await uprav?.((l) => {
      // Lístok veci, ktorá je v koši alebo už nie je, nevidno; miesto novému uvoľní.
      const pridaj = (k: readonly Listok[]) => prilep(k, druh, id, volnaFarba(k), volnaKresba(k, druh))
      const nove = pridaj(l) ?? pridaj(l.filter(jeTu))
      plno = !nove
      novy = nove?.at(-1)!.cislo
      return nove ?? l
    })
    if (plno) oznam(wtxt().listok.plno(NAJVIAC_LISTKOV))
    if (prvy && !(await windows!.spustanie().catch(() => true))) {
      const zapni = () => void windows!.spustanie(true).catch(() => oznamChybu(wtxt().nastavenie.spustanieNejde))
      oznam(wtxt().listok.poZapnuti, { ms: 15_000, akcia: { text: wtxt().listok.zapnut, spusti: zapni } })
    }
  })
const odlep = (cislo: number) => skus(async () => uprav?.((l) => l.filter((x) => x.cislo !== cislo)))

/** Poznámka sa presunula k rodine alebo späť a má nové Id; lístok ide s ňou. */
export function presunuty(id: string, noveId: string): void {
  void uprav?.((l) => l.map((x) => (x.druh === 'poznamka' && x.id === id ? { ...x, id: noveId } : x))).catch(() => {})
  void presunSubory?.(id, noveId).catch(() => {})
}

/** Farba papiera lístka v teraz zvolenom vzhľade; má ju okno, kým sa stránka v ňom nenakreslí. */
function vzhladListka(farba: number): VzhladOkna {
  const p = document.createElement('div')
  p.className = `pastel${farba}`
  p.style.background = 'var(--f-listok)'
  document.body.append(p)
  const v = farbaPlochy(p)
  p.remove()
  return v ?? { tmavy: false, farba: '#ffffff' }
}

interface Otvoreny {
  readonly id: string
  readonly obsah: Obsah
  readonly posli: (s: DoListka) => Promise<boolean>
  vidno: boolean
  /** Človek má v lístku kurzor. */
  pracuje: boolean
  /** V poli na pridanie je text, ktorý ešte nikto neuložil. */
  rozpisane: boolean
  dopisane?: () => void
}

/**
 * Drží okná v súlade s tým, čo je prilepené. `priPraci` povie, že človek do lístka vošiel alebo z neho odišiel. Vracia, či sa
 * práve v niektorom pracuje, a ukončenie, ktoré ich zavrie.
 */
export function spustiListky(jadro: Jadro, { otvorHlavne, otvorCast, otvorVyber, priPraci }: { otvorHlavne: (l: Listok, karticka?: string) => void; /** Obrazovka aplikácie z dlaždice. */ otvorCast: (kam: string) => void; /** Výber, čo ešte dať na plochu. */ otvorVyber: () => void; priPraci: (zacal: boolean) => void }): { readonly pracuje: () => boolean; readonly naPloche: () => boolean; readonly koniec: () => void } {
  const { nastavenia } = jadro
  const okna = windows!.listky
  const otvorene = new Map<number, Otvoreny>()
  let konci = false
  uprav = async (zmena) => {
    // Kým sa nenačítali alebo keď sa prečítať nedajú, zoznam je prázdny a zápis by všetky zmazal.
    await nastavenia.nastavZariadenie(KLUC_LISTKOV, zmena(overListky(await nastavenia.nacitajZariadenie<unknown>(KLUC_LISTKOV, []))))
  }
  upravCasti = async (zmena) => {
    await nastavenia.nastavZariadenie(KLUC_CASTI, zmena(overCasti(await nastavenia.nacitajZariadenie<unknown>(KLUC_CASTI, []))))
  }
  presunSubory = (id, noveId) => zmenSubory(jadro, ({ [id]: moje, ...ostatne }) => (moje ? { ...ostatne, [noveId]: moje } : ostatne))
  // Na súbory, ktoré už na žiadnom lístku nie sú, má obal zabudnúť. Kým sa zoznam nepodarí prečítať, nezabudne na nič.
  const upracSubory = () =>
    void nastavenia
      .nacitajZariadenie<unknown>(KLUC_SUBOROV, {})
      .then((s) => okna.ponechajSubory(Object.values(overSubory(s)).flatMap((x) => x.map((y) => y.id))))
      .catch(() => {})
  /** Skôr než prvý lístok prehovorí, musí ho mať kto počuť. */
  const pocuva = okna.pocuvaj((u) => udalost(u))
  pocuva.catch(() => {})
  upracSubory()
  const ulozeny = (cislo: number) => listky.find((l) => l.cislo === cislo)

  function ukaz(cislo: number, o: Otvoreny) {
    if (o.vidno || otvorene.get(cislo) !== o) return
    o.vidno = true
    void okna.ukaz(cislo, novy === cislo).catch(() => {})
    if (novy === cislo) novy = undefined
  }

  function udalost(u: UdalostListka) {
    const { cislo } = u
    if (u.co === 'posunuty') return void uprav?.((l) => zmen(l, cislo, { miesto: u.miesto })).catch(() => {})
    if (u.co === 'zavrety') return void odlep(cislo)
    if (u.co === 'subory') {
      // Súbor patrí k poznámke; na lístok s nákupom alebo nástenkou pustený nemá kde ostať.
      if (ulozeny(cislo)?.druh !== 'poznamka') return upracSubory()
      return void otvorene.get(cislo)?.obsah.subory(u)
    }
    const [o, s] = [otvorene.get(cislo), precitaj(u.text)]
    if (!o || !s) return
    switch (s.co) {
      case 'som_tu':
        o.obsah.zacni()
        // Keby sa obsah nemal ako ukázať, prázdny lístok je lepší než žiadny.
        setTimeout(() => ukaz(cislo, o), NAJNESKOR_UKAZ)
        return
      case 'nakreslene':
        return ukaz(cislo, o)
      case 'farba':
        return void skus(async () => uprav?.((l) => zmen(l, cislo, { farba: s.farba })))
      case 'kresba':
        return void skus(async () => uprav?.((l) => zmen(l, cislo, { kresba: s.kresba })))
      case 'zvuk':
        return void skus(async () => nastavenia.nastavZariadenie(KLUC_ZVUKU, s.ano))
      case 'zloz':
        return void odlep(cislo)
      case 'zlozVsetky':
        return void skus(async () => uprav?.(() => []))
      case 'pridajDalsi':
        return otvorVyber()
      case 'otvor': {
        const l = ulozeny(cislo)
        return l && otvorHlavne(l, s.karticka)
      }
      case 'praca':
        o.pracuje = s.zacal
        return priPraci(s.zacal)
      case 'dotyk':
        o.rozpisane = s.rozpisane
        o.obsah.prijmi(s)
        return dotykInde()
      case 'dopisane':
        return o.dopisane?.()
      default:
        o.obsah.prijmi(s)
    }
  }

  async function otvor(l: Listok): Promise<void> {
    const { obsahListka, pripravObsah } = await import('./obsah.svelte')
    await pripravObsah(l.druh)
    const posli = poRade((s: DoListka) => okna.posli(l.cislo, JSON.stringify(s)))
    const obsah = obsahListka(jadro, l, () => ulozeny(l.cislo) ?? l, () => zvuk, (s) => void posli(s), otvorCast)
    otvorene.set(l.cislo, { id: l.id, obsah, posli, vidno: false, pracuje: false, rozpisane: false })
    try {
      await pocuva
      await okna.otvor({ cislo: l.cislo, nadpis: wtxt().listok.meno, ...(l.miesto ? { miesto: l.miesto } : {}) }, vzhladListka(l.farba))
    } catch (chyba) {
      obsah.koniec()
      otvorene.delete(l.cislo)
      throw chyba
    }
  }
  /** Splní sa, keď lístok odovzdal všetko napísané, alebo keď sa neozval včas. */
  const dopis = (o: Otvoreny) =>
    new Promise<void>((h) => {
      o.dopisane = h
      setTimeout(h, NA_DOPISANIE)
      void o.posli({ co: 'dopis' }).then((ano) => ano || h())
    })
  const dopisVsetky = () => Promise.all([...otvorene.values()].map(dopis))

  let praca: Promise<void> | undefined
  let znova = false
  let chcene: readonly Listok[] = []
  function zosulad(): void {
    if (praca) return void (znova = true)
    praca = (async () => {
      do {
        znova = false
        for (const [cislo, o] of [...otvorene]) {
          if (!konci && chcene.some((l) => l.cislo === cislo && l.id === o.id)) continue
          if (!konci) await dopis(o)
          otvorene.delete(cislo)
          o.obsah.koniec()
          if (o.pracuje) priPraci(false)
          await okna.zavri(cislo).catch(() => {})
        }
        for (const l of chcene) if (!konci && !znova && !otvorene.has(l.cislo)) await otvor(l).catch(() => {})
      } while (znova)
    })().finally(() => (praca = undefined))
  }

  const zrus = $effect.root(() => {
    const ulozene = sleduj(() => nastavenia.zariadenie<unknown>(KLUC_LISTKOV, []))
    const priestory = sleduj(() => jadro.priestory)
    const poznamky = sledujVsetky(() => (priestory.hodnota ?? []).map((p) => p.poznamky.hlavicky))
    const zoznamy = sledujVsetky(() => (priestory.hodnota ?? []).map((p) => p.zoznamy.hlavicky.vsetky))
    const nastenky = sledujVsetky(() => (priestory.hodnota ?? []).map((p) => p.nastenky.nastenky.vsetky))
    const recepty = sledujVsetky(() => (priestory.hodnota ?? []).map((p) => p.recepty.vlastne))
    const ulozeneCasti = sleduj(() => nastavenia.zariadenie<unknown>(KLUC_CASTI, []))
    $effect.pre(() => void (casti = overCasti(ulozeneCasti.hodnota)))
    const rodina = sleduj(() => jadro.rodina.priestor)
    $effect.pre(() => void (listky = overListky(ulozene.hodnota)))
    const nacitane = $derived(ulozene.nacitane && priestory.nacitane && poznamky.nacitane && zoznamy.nacitane && nastenky.nacitane && recepty.nacitane)
    /** Čo je v koši, sa neukazuje, ale prilepené ostáva: po vrátení z koša je lístok späť. */
    const suTu = $derived(new Set([VSETKO, ...(jadro.sukromny ? ['moja', 'ja'] : []), ...(rodina.hodnota ? ['spolocna', 'rodina'] : []), ...[...poznamky.hodnota, ...zoznamy.hodnota, ...nastenky.hodnota, ...recepty.hodnota].map((x) => x.id)]))
    $effect.pre(() => void (zive = suTu))
    // Poznámku presunul medzi mňa a rodinu iný telefón. Má nové Id; lístok aj jeho súbory idú s ňou.
    const kos = sledujVsetky(() => (priestory.hodnota ?? []).map((p) => p.poznamky.kos))
    $effect(() => {
      if (!nacitane) return
      for (const { id, presunute_do } of kos.hodnota) if (presunute_do && suTu.has(presunute_do) && listky.some((l) => l.druh === 'poznamka' && l.id === id)) presunuty(id, presunute_do)
    })
    const ukazat = $derived(nacitane ? listky.filter((l) => suTu.has(l.id) || (l.druh === 'recept' && jeZoZbierky(l.id))) : undefined)
    $effect(() => {
      if (!ukazat) return
      chcene = ukazat
      zosulad()
    })
    const ofarbi = () => {
      for (const { cislo, farba } of listky) if (otvorene.has(cislo)) void okna.vzhlad(cislo, vzhladListka(farba)).catch(() => {})
    }
    $effect(() => {
      void vzhlad.teraz
      ofarbi()
    })
    $effect(() => {
      // Vzhľad „podľa zariadenia“ sa mení so systémom, uložená voľba nie.
      const zmena = new MutationObserver(ofarbi)
      zmena.observe(document.documentElement, { attributeFilter: ['data-rezim', 'data-farba'] })
      return () => zmena.disconnect()
    })
    const sZvukom = sleduj(() => nastavenia.zariadenie<boolean>(KLUC_ZVUKU, false))
    $effect(() => {
      if (sZvukom.hodnota === undefined) return
      zvuk = sZvukom.hodnota
      stlm(!zvuk)
      void windows!.zvuk(zvuk).catch(() => {})
    })
    $effect(() => strazRozpisane(dopisVsetky))
    $effect(() => strazCinnost(() => [...otvorene.values()].some((o) => o.rozpisane) && 'pise'))
  })
  return {
    pracuje: () => [...otvorene.values()].some((o) => o.pracuje),
    naPloche: () => otvorene.size > 0,
    koniec() {
      konci = true
      uprav = presunSubory = upravCasti = undefined
      zrus()
      listky = []
      casti = []
      zosulad()
    },
  }
}
