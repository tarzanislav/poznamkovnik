// SPDX-License-Identifier: MPL-2.0
//
// Lístky na ploche (docs/rozhodnutia/0023). Okno lístka je len prázdna plocha: otvorí ho táto stránka cez obal a sama doň
// kreslí. Druhé jadro ani kópia dát preto netreba a v okne nebeží žiadny vlastný kód.

import type { Jadro } from '@poznamkovnik/jadro'
import { mount, tick, unmount } from 'svelte'
import { skus } from '../../lib/app.svelte'
import { sledujDruheOkno } from '../../lib/pokoj'
import { sledujVsetky, sleduj } from '../../lib/sleduj.svelte'
import { oznam } from '../../lib/toasty.svelte'
import { vzhlad } from '../../lib/vzhlad.svelte'
import { platforma } from '../../platforma'
import { farbaPlochy } from '../../platforma/android'
import type { PolozkaMenu } from '../../prvky/Menu.svelte'
import Listok from './Listok.svelte'
import { type DruhListka, KLUC_LISTKOV, type Listok as Zaznam, NAJVIAC_LISTKOV, overListky, prilep, PREDVOLENA_FARBA, zmen } from './listky'
import { wtxt } from './texty.svelte'

interface Otvorene {
  readonly id: string
  readonly okno: Window
  readonly zavri: () => Promise<void>
}

/** Prilepené lístky tak, ako sú uložené. */
let listky = $state.raw<readonly Zaznam[]>([])
let uloz: ((nove: readonly Zaznam[]) => Promise<unknown>) | undefined
/** Lístok, ktorý si človek práve prilepil; do toho jediného sa hneď píše. */
let novy: number | undefined

export const pocetListkov = (): number => listky.length

/** Položka do ponuky poznámky alebo nákupu. Volať v `$derived`, aby sa po prilepení zmenila. */
export function polozkaMenu(druh: DruhListka, id: string): PolozkaMenu {
  const je = listky.find((l) => l.druh === druh && l.id === id)
  const t = wtxt().listok
  return je ? { text: t.zlozit, ikona: 'pripnute', akcia: () => void odlep(je.cislo) } : { text: t.prilepit, ikona: 'pripnut', akcia: () => void prilepTeraz(druh, id) }
}

async function prilepTeraz(druh: DruhListka, id: string) {
  const nove = prilep(listky, druh, id, PREDVOLENA_FARBA)
  if (!nove) return void (listky.length >= NAJVIAC_LISTKOV && oznam(wtxt().listok.plno(NAJVIAC_LISTKOV)))
  novy = nove.at(-1)!.cislo
  await skus(async () => uloz?.(nove))
}
const odlep = (cislo: number) => skus(async () => uloz?.(listky.filter((l) => l.cislo !== cislo)))

/** Poznámka sa presunula k rodine alebo späť a má nové Id; lístok ide s ňou. */
export function presunuty(id: string, noveId: string): void {
  const l = listky.find((x) => x.druh === 'poznamka' && x.id === id)
  if (l) void uloz?.(zmen(listky, l.cislo, { id: noveId })).catch(() => {})
}

/** Farba papiera lístka v teraz zvolenom vzhľade. */
function vzhladListka(farba: number): { tmavy: boolean; farba: string } {
  const p = document.createElement('div')
  p.className = `f${farba}`
  p.style.background = 'var(--f-plocha)'
  document.body.append(p)
  const v = farbaPlochy(p)
  p.remove()
  return v ?? { tmavy: false, farba: '#ffffff' }
}

/** Prázdne okno dostane štýly, jazyk a vzhľad aplikácie; vráti, čím sa sledovanie skončí. */
function pripravDokument(okno: Window): () => void {
  const { document: ciel } = okno
  const [zdroj, koren] = [document.documentElement, ciel.documentElement]
  const odpis = () => {
    for (const { name, value } of zdroj.attributes) if (name === 'lang' || name.startsWith('data-')) koren.setAttribute(name, value)
    koren.style.cssText = zdroj.style.cssText
  }
  const stylov = new Set<string>()
  const styly = () => {
    for (const { href } of document.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet]')) {
      if (stylov.has(href)) continue
      stylov.add(href)
      const l = ciel.createElement('link')
      l.rel = 'stylesheet'
      l.href = href
      ciel.head.append(l)
    }
  }
  odpis()
  styly()
  const [vzhladu, stylu] = [new MutationObserver(odpis), new MutationObserver(styly)]
  vzhladu.observe(zdroj, { attributes: true })
  stylu.observe(document.head, { childList: true })
  return () => (vzhladu.disconnect(), stylu.disconnect())
}

/** Nové načítanie by lístok vymazalo a tlač ani ukladanie stránky v ňom nemajú zmysel. */
function strazKlavesy(e: KeyboardEvent) {
  const pismeno = (e.ctrlKey || e.metaKey) && !e.altKey && ['r', 'p', 's', 'u', 'g', 'f', 'j', 'w'].includes(e.key.toLowerCase())
  if (pismeno || /^F(3|5|7|12)$/.test(e.key) || (e.altKey && /^Arrow(Left|Right)$/.test(e.key))) e.preventDefault()
}

const { windows } = platforma

/**
 * Drží okná v súlade s tým, čo je prilepené. `pozriSa` sa zavolá, keď sa človek lístka dotkol a hlavné okno je zavreté:
 * vtedy so serverom nie je spojenie. Vracia prijímateľa správy obalu a ukončenie, ktoré lístky zavrie.
 */
export function spustiListky(jadro: Jadro, { otvorHlavne, pozriSa }: { otvorHlavne: (l: Zaznam) => void; pozriSa: () => void }): { readonly zmeny: () => void; readonly koniec: () => void } {
  const { nastavenia } = jadro
  const okna = windows!.listky
  const otvorene = new Map<number, Otvorene>()
  let konci = false
  uloz = (nove) => nastavenia.nastavZariadenie(KLUC_LISTKOV, nove)

  async function otvor(l: Zaznam): Promise<void> {
    const dopredu = novy === l.cislo
    if (dopredu) novy = undefined
    const okno = await okna.otvor(l.cislo, l.miesto, vzhladListka(l.farba))
    const zrusOdpis = pripravDokument(okno)
    const zrusPokoj = sledujDruheOkno(okno)
    okno.addEventListener('keydown', strazKlavesy, { capture: true })
    // V ponuke pravého tlačidla je aj „Obnoviť“; pri písaní je v nej kopírovanie, tam ostáva.
    okno.addEventListener('contextmenu', (e) => !(e.target as Element).closest?.('input, [contenteditable=true]') && e.preventDefault())
    okno.addEventListener('focus', () => document.visibilityState !== 'visible' && pozriSa())
    const teraz = () => listky.find((x) => x.cislo === l.cislo) ?? l
    const obsah = mount(Listok, {
      target: okno.document.body,
      props: {
        okno,
        druh: l.druh,
        id: l.id,
        farba: () => teraz().farba,
        zmenFarbu: (farba: number) => void skus(async () => uloz?.(zmen(listky, l.cislo, { farba }))),
        zavri: () => void odlep(l.cislo),
        otvorHlavne: () => otvorHlavne(teraz()),
        tahaj: () => void okna.tahaj(l.cislo).catch(() => {}),
        posun: (o: Parameters<typeof okna.posun>[1]) => void okna.posun(l.cislo, o).catch(() => {}),
      },
    })
    otvorene.set(l.cislo, {
      id: l.id,
      okno,
      async zavri() {
        zrusOdpis()
        zrusPokoj()
        await unmount(obsah)
        await okna.zavri(l.cislo).catch(() => {})
      },
    })
    await tick()
    await okna.ukaz(l.cislo, dopredu)
  }

  /** Okná sa otvárajú po jednom: obal pustí vždy len to, ktoré sa práve pripravilo. */
  let praca: Promise<void> | undefined
  let znova = false
  let chcene: readonly Zaznam[] = []
  function zosulad(): void {
    if (praca) return void (znova = true)
    praca = (async () => {
      do {
        znova = false
        for (const [cislo, o] of [...otvorene]) {
          if (!konci && chcene.some((l) => l.cislo === cislo && l.id === o.id)) continue
          otvorene.delete(cislo)
          await o.zavri()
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
    $effect.pre(() => void (listky = overListky(ulozene.hodnota)))
    const nacitane = $derived(ulozene.nacitane && priestory.nacitane && poznamky.nacitane && zoznamy.nacitane)
    /** Čo je v koši, sa neukazuje, ale prilepené ostáva: po vrátení z koša je lístok späť. */
    const zive = $derived(new Set([...poznamky.hodnota, ...zoznamy.hodnota].map((x) => x.id)))
    const ukazat = $derived(nacitane ? listky.filter((l) => zive.has(l.id)) : undefined)
    $effect(() => {
      if (!ukazat) return
      chcene = ukazat
      zosulad()
    })
    $effect(() => {
      void vzhlad.teraz
      for (const l of listky) {
        const v = vzhladListka(l.farba)
        if (otvorene.has(l.cislo)) void okna.vzhlad(l.cislo, v).catch(() => {})
      }
    })
  })

  return {
    zmeny: () =>
      void okna.zmeny().then(({ miesta, zavrete }) => {
        const nove = miesta.reduce((v, { cislo, miesto }) => zmen(v, cislo, { miesto }), listky).filter((l) => !zavrete.includes(l.cislo))
        return uloz?.(nove)
      }, () => {}),
    koniec() {
      konci = true
      uloz = undefined
      zrus()
      listky = []
      zosulad()
    },
  }
}
