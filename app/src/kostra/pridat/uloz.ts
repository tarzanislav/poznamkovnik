// SPDX-License-Identifier: MPL-2.0
// Uloženie toho, čo prišlo zvonku, na miesto, na ktoré človek ťukol. Každé skončí oznamom s Vrátiť a Upraviť.

import { type CasDna, type Datum, HLAVNA_NASTENKA, type Id, type Karticka, type NovaPolozka, type Priestor } from '@poznamkovnik/jadro'
import { mount, unmount } from 'svelte'
import { jadro, otvorenyZosit, skus } from '../../lib/app.svelte'
import { denSuboru } from '../../lib/cas'
import { chod } from '../../lib/cesta.svelte'
import { nazovDlazdice } from '../../lib/dlazdice'
import { oznam, oznamSoSpat } from '../../lib/toasty.svelte'
import { txt, vzhlad } from '../../lib/vzhlad.svelte'
import { predvolenyZoznam, pridajNaZoznam } from '../../moduly/nakupy/pridanie'
import { castiOznamu, inaFarba, symbolKodu } from '../../moduly/nastenka/logika'
import { pridajFotku, pridajKarticku } from '../../moduly/nastenka/ukony'
import { uzBolo } from '../../moduly/pripomienky/logika'
import { zostavNavrh } from '../../moduly/pripomienky/navrh'
import { rozpoznaj } from '../../moduly/pripomienky/rozpoznaj'
import { predvolenyKomu, pridajPripomienku, slovom } from '../../moduly/pripomienky/ukony'
import { NARAZ } from '../../moduly/poznamky/fotky'
import { nacitajPridanie } from '../../moduly/poznamky/fotky/nacitaj'
import { ftxt } from '../../moduly/poznamky/fotky/texty.svelte'
import { zRychlehoZapisu } from '../../moduly/poznamky/logika'
import { pdtxt } from './texty.svelte'
import { type Ciel, type Vec, veciNakupu } from './veci'

export interface MiestoNastenky {
  readonly priestor: Priestor
  readonly nastenka: Id
  readonly spolocna: boolean
}

const vratVsetko = (kroky: readonly (() => Promise<unknown>)[]) => ({
  vrat: async () => {
    for (const k of [...kroky].reverse()) await k()
  },
})

/** Okno kartičky nad tým, čo má človek práve otvorené; po zavretí je tam, kde bol. */
async function upravKarticku(m: MiestoNastenky, id: Id): Promise<void> {
  const [{ default: Okno }, vsetky] = await Promise.all([import('../../moduly/nastenka/OknoKarticky.svelte'), m.priestor.nastenky.karticky.vsetky.pripravene()])
  const karticka = vsetky.find((k) => k.id === id)
  if (!karticka) return
  const okno = mount(Okno, {
    target: document.body,
    props: { priestor: m.priestor, nastenka: m.nastenka, karticka, najvyssie: karticka.poradie, zVeci: () => {}, otvorVec: () => chod('poznamky', karticka.vec_id!), zavri: () => void unmount(okno) },
  })
}

export async function naNastenku(vec: Vec, m: MiestoNastenky): Promise<boolean> {
  const { priestor, nastenka } = m
  const { karticky } = priestor.nastenky
  const nove: Karticka[] = []
  const kroky: (() => Promise<unknown>)[] = []
  if (vec.druh === 'fotka') {
    for (const [i, f] of vec.fotky.slice(0, NARAZ).entries()) {
      const k = await pridajFotku(priestor, nastenka, f, i === 0 ? nazovDlazdice(castiOznamu(vec.text).nazov) : '')
      // Čo sa už pridalo, ostáva; prečo sa ďalšia nedala, človek vie.
      if (!k) break
      nove.push(k)
      kroky.push(() => priestor.poznamky.zmaz(k.vec_id!), () => karticky.zmaz(k.id))
    }
  } else {
    const co = vec.druh === 'odkaz' ? { druh: vec.druh, ...vec.odkaz } : vec.druh === 'kod' ? { druh: vec.druh, nazov: '', text: vec.text, typ_kodu: vec.typ, symbol: symbolKodu(vec.text, vec.typ), farba: 4 } : oznamZTextu(vec.text)
    const k = await pridajKarticku(priestor, nastenka, co)
    if (k) {
      nove.push(k)
      kroky.push(() => karticky.zmaz(k.id))
    }
  }
  const posledna = nove.at(-1)
  if (!posledna) return false
  const t = pdtxt()
  oznamSoSpat([m.spolocna ? t.hotovo.spolocna : t.hotovo.moja, ...(vec.druh === 'fotka' && vec.fotky.length > NARAZ ? [ftxt().naraz(NARAZ)] : [])].join('. '), vratVsetko(kroky), 'pridane', posledna.id, () => void upravKarticku(m, posledna.id), t.upravit)
  return true
}
function oznamZTextu(text: string) {
  const { nazov, text: zvysok } = castiOznamu(text)
  return { druh: 'oznam' as const, nazov, ...(zvysok ? { text: zvysok } : {}), farba: inaFarba(undefined) }
}

/** Veci na predvolený zoznam; používa to aj písaný rýchly zápis. */
export async function doNakupu(veci: readonly NovaPolozka[]): Promise<boolean> {
  const zoznam = predvolenyZoznam()
  if (!zoznam || veci.length === 0) return false
  const v = await skus(() => pridajNaZoznam(zoznam.priestor, zoznam.zoznam, veci, 'zachytenie'))
  if (!v) return false
  const otvor = () => chod('nakupy', zoznam.zoznam)
  if (v.pridane === 0 && v.uzBoli[0]) oznam(txt().nakupy.uzJe(v.uzBoli[0]), { akcia: { text: txt().zapis.otvorit, spusti: otvor } })
  else oznamSoSpat(txt().nakupy.pridane(v.pridane), v, 'pridane', undefined, otvor)
  return true
}

const mojePoznamky = () => (jadro().sukromny ?? jadro().rodina.priestor.hodnota())!.poznamky

async function doPoznamky(vec: Vec): Promise<boolean> {
  const kniha = mojePoznamky()
  const p = await skus(() => kniha.vytvor({ ...zRychlehoZapisu(vec.text), zosit: otvorenyZosit.id, zdroj: 'zdielanie' }))
  if (!p) return false
  if (vec.druh === 'fotka' && (await (await nacitajPridanie())(vec.fotky, p)) === 0) {
    // Prázdna poznámka by človeku ostala bez toho, aby ju chcel.
    await kniha.zmaz(p.id).catch(() => {})
    return false
  }
  const t = pdtxt()
  oznamSoSpat([t.hotovo.poznamka, ...(vec.druh === 'fotka' && vec.fotky.length > NARAZ ? [ftxt().naraz(NARAZ)] : [])].join('. '), { vrat: async () => void (await kniha.zmaz(p.id)) }, 'pridane', p.id, () => chod('poznamky', p.id), t.upravit)
  return true
}

/** Čo by z textu vzniklo: deň a čas z neho, inak zajtra ráno. Dlaždica to ukáže skôr, než na ňu človek ťukne. */
export function navrhPripomienky(vec: Vec): { readonly nazov: string; readonly termin: { readonly datum: Datum; readonly cas?: CasDna }; readonly opakovanie?: ReturnType<typeof zostavNavrh>['opakovanie']; readonly kedy: string } {
  const teraz = Date.now()
  const jazyk = vzhlad.teraz.jazyk
  const riadky = vec.text.split('\n').filter((r) => r.trim())
  const navrhy = (vec.druh === 'odkaz' ? [] : riadky.slice(0, 20)).map((r) => zostavNavrh(r, rozpoznaj(r, jazyk, new Date(teraz)), jazyk, teraz))
  const n = navrhy.find((x) => x.nazov && x.datum && !uzBolo(x.datum, x.cas, teraz))
  const nazov = nazovDlazdice(vec.druh === 'odkaz' ? vec.odkaz.nazov : (n?.nazov ?? riadky[0] ?? ''))
  const zajtra = new Date(teraz)
  zajtra.setDate(zajtra.getDate() + 1)
  const termin = n?.datum ? { datum: n.datum, ...(n.cas ? { cas: n.cas } : {}) } : { datum: denSuboru(zajtra) as Datum, cas: '09:00' as CasDna }
  return { nazov, termin, ...(n?.opakovanie ? { opakovanie: n.opakovanie } : {}), kedy: slovom(termin) }
}

async function doPripomienky(vec: Vec): Promise<boolean> {
  const { nazov, termin, opakovanie, kedy } = navrhPripomienky(vec)
  // Odkaz ani dlhší text by pripomienka neuniesla; ostane v poznámke, na ktorú ukazuje (0014).
  const kniha = mojePoznamky()
  const s = vec.druh === 'odkaz' || vec.text.includes('\n') || vec.text.length > nazov.length + 60
  const p = s ? await skus(() => kniha.vytvor({ ...zRychlehoZapisu(vec.text), zdroj: 'zdielanie' })) : undefined
  if (s && !p) return false
  const vznikla = await pridajPripomienku({ nazov, termin, ...(opakovanie ? { opakovanie } : {}), ...(p ? { ciel: { druh: 'poznamka' as const, id: p.id } } : {}) }, predvolenyKomu())
  if (!vznikla) {
    if (p) await kniha.zmaz(p.id).catch(() => {})
    return false
  }
  const { pripomienky } = jadro().priestor(vznikla.priestor)!
  oznamSoSpat(pdtxt().hotovo.pripomienka(kedy), vratVsetko([...(p ? [() => kniha.zmaz(p.id)] : []), () => pripomienky.zmaz(vznikla.id)]), 'pridane', vznikla.id, () => chod('pripomienky', vznikla.id), pdtxt().upravit)
  return true
}

/** `false`: neuložilo sa nič a človek už vie prečo; okno ostane otvorené. */
export function uloz(vec: Vec, kam: Exclude<Ciel, 'spolocna' | 'moja'>): Promise<boolean> {
  if (kam === 'nakup') return doNakupu(veciNakupu(vec.text, vzhlad.teraz.jazyk))
  if (kam === 'pripomienka') return doPripomienky(vec)
  if (kam === 'recept') return import('./recept').then((m) => m.doReceptov(vec))
  return doPoznamky(vec)
}

/** Hlavná nástenka; na spoločnú smie len ten, kto rodinu má. */
export function hlavna(spolocna: boolean): MiestoNastenky | undefined {
  const priestor = spolocna ? jadro().rodina.priestor.hodnota() : jadro().sukromny
  return priestor && { priestor, nastenka: HLAVNA_NASTENKA, spolocna }
}
