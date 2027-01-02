// SPDX-License-Identifier: MPL-2.0
// Adresa obrazovky je za mriežkou (#/poznamky/…), takže sa nikdy neposiela na server
// a tlačidlo Späť v telefóne funguje samo.

import { rozbehnutyNakup } from './rozbehnuty-nakup'
import { start } from './start.svelte'

export interface Cesta {
  readonly modul: string
  readonly casti: readonly string[]
}

export function rozober(adresa: string): Cesta {
  const casti = adresa
    .replace(/^#?\/?/, '')
    .split('/')
    .filter(Boolean)
    .map((c) => {
      try {
        return decodeURIComponent(c)
      } catch {
        return c
      }
    })
  return { modul: casti[0] ?? '', casti: casti.slice(1) }
}

export function zloz(...casti: readonly string[]): string {
  return '#/' + casti.map(encodeURIComponent).join('/')
}

// Aplikácia otvorená odznova uprostred nákupu pokračuje v obchode, inak Prehľadom, ak ho tam človek chce.
if (typeof location !== 'undefined' && !location.hash) {
  const zoznam = rozbehnutyNakup()
  if (zoznam) history.replaceState(null, '', zloz('nakupy', zoznam, 'obchod'))
  else if (start.prehladom) history.replaceState(null, '', zloz('prehlad'))
}

let aktualna = $state.raw<Cesta>(rozober(typeof location === 'undefined' ? '' : location.hash))

interface StavHistorie {
  /** Koľko obrazoviek sme otvorili sami; podľa toho vieme, či má krok späť kam ísť. */
  readonly hlbka?: number
  /** Okno alebo ponuka otvorená nad obrazovkou. */
  readonly vrstva?: number
}

const stavHistorie = (): StavHistorie => (history.state as StavHistorie | null) ?? {}

interface Vrstva {
  readonly id: number
  readonly zavri: () => void
}
const vrstvy: Vrstva[] = []
let poradie = Date.now()

/** Kým prehliadač dokončuje náš vlastný krok späť, ďalšie kroky počkajú, inak by sa pomiešali. */
let dokoncuje = false
const cakajuce: (() => void)[] = []
function potom(krok: () => void): void {
  if (dokoncuje) cakajuce.push(krok)
  else krok()
}
function vratSa(): void {
  dokoncuje = true
  history.back()
}

/**
 * Načíta stránku odznova. Ťuknutie na tlačidlo zvyčajne zatvorí aj okno a jeho krok späť by práve začaté načítanie
 * zrušil, preto sa naň počká.
 */
export function nacitajStranku(): void {
  setTimeout(() => potom(() => location.reload()))
}

function poPohybe(): void {
  aktualna = rozober(location.hash)
  const { vrstva } = stavHistorie()
  const nase = dokoncuje
  dokoncuje = false
  // Tlačidlo späť zavrie okná nad miestom, na ktoré sme sa vrátili.
  if (!nase) {
    while (vrstvy.length > 0 && vrstvy.at(-1)!.id !== vrstva) vrstvy.pop()!.zavri()
  }
  // Záznam po okne, ktoré už neexistuje, preskočíme.
  if (vrstva !== undefined && !vrstvy.some((v) => v.id === vrstva)) return vratSa()
  while (!dokoncuje && cakajuce.length > 0) cakajuce.shift()!()
}

if (typeof addEventListener === 'function') {
  addEventListener('popstate', poPohybe)
  addEventListener('hashchange', () => {
    aktualna = rozober(location.hash)
  })
  // Po obnovení stránky žiadne okno otvorené nie je. Jeho záznam sa hneď opustí, inak by prvé ťuknutie na Späť neurobilo nič.
  if (stavHistorie().vrstva !== undefined) {
    vratSa()
    setTimeout(() => {
      // Prehliadač, ktorý krok späť nedokončil, nesmie nechať ďalšie kroky čakať.
      if (!dokoncuje || stavHistorie().vrstva === undefined) return
      history.replaceState({ hlbka: stavHistorie().hlbka ?? 0 }, '')
      poPohybe()
    }, 1000)
  }
}

export const cesta = {
  get teraz(): Cesta {
    return aktualna
  },
}

/**
 * Okno alebo ponuka nad obrazovkou: tlačidlo späť v telefóne ju zavrie, namiesto odchodu z obrazovky.
 * Vrátenú funkciu zavolaj, keď ju človek zavrie inak (krížikom, výberom).
 */
export function otvorVrstvu(zavri: () => void): () => void {
  const vrstva: Vrstva = { id: ++poradie, zavri }
  let zije = true
  potom(() => {
    if (!zije) return
    vrstvy.push(vrstva)
    history.pushState({ ...stavHistorie(), vrstva: vrstva.id }, '')
  })
  return () => {
    zije = false
    const kde = vrstvy.indexOf(vrstva)
    if (kde === -1) return
    vrstvy.splice(kde, 1)
    // Ak sa medzitým prešlo inam, záznam preskočí krok späť sám (poPohybe).
    potom(() => {
      if (stavHistorie().vrstva === vrstva.id) vratSa()
    })
  }
}

/** Je nad obrazovkou otvorené okno alebo ponuka? */
export const jeVrstva = (): boolean => vrstvy.length > 0

export function chod(...casti: readonly string[]): void {
  potom(() => {
    const ciel = zloz(...casti)
    if (ciel === location.hash) return
    history.pushState({ hlbka: (stavHistorie().hlbka ?? 0) + 1 }, '', ciel)
    aktualna = rozober(ciel)
  })
}

/** Výmena bez záznamu v histórii (napr. po zmazaní otvorenej veci). */
export function vymen(...casti: readonly string[]): void {
  potom(() => {
    const ciel = zloz(...casti)
    history.replaceState(stavHistorie(), '', ciel)
    aktualna = rozober(ciel)
  })
}

/** Koľko obrazoviek sme otvorili; podľa toho sa dá vrátiť o viac krokov naraz (`spatNa`). */
export const hlbkaTeraz = (): number => stavHistorie().hlbka ?? 0
/**
 * Späť na obrazovku, ktorá mala túto hĺbku, aj cez viac krokov. Ide sa po jednom: medzi obrazovkami môžu byť záznamy okien
 * a úrovní aktivity, ktoré hĺbku nemenia. Keď sa v histórii nedá, vymení sa adresa.
 */
export function spatNa(hlbka: number, ...zaloha: readonly string[]): void {
  const krok = () => {
    if (hlbkaTeraz() <= hlbka) return
    cakajuce.unshift(krok)
    vratSa()
  }
  potom(() => (hlbkaTeraz() > hlbka ? krok() : vymen(...zaloha)))
}

/** O krok späť; ak sme prišli priamo sem, prejde na zadanú obrazovku. */
export function spat(...zaloha: readonly string[]): void {
  potom(() => {
    if ((stavHistorie().hlbka ?? 0) > 0) vratSa()
    else vymen(...zaloha)
  })
}
