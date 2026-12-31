// SPDX-License-Identifier: MPL-2.0
import { type DruhPripnutej, HLAVNA_NASTENKA, type Id, type Karticka, type Novy, type Okruh, poradieMedzi, type Priestor } from '@poznamkovnik/jadro'
import { jadro, skus } from '../../lib/app.svelte'
import { chod } from '../../lib/cesta.svelte'
import { jeZjavnaAdresa, odkazZTextu } from '../../lib/dlazdice'
import { oznam, oznamChybu, oznamSoSpat } from '../../lib/toasty.svelte'
import { txt } from '../../lib/vzhlad.svelte'
import { nacitajZalozenie } from '../poznamky/fotky/nacitaj'
import { castiOznamu, druhZapisu, inaFarba, NAJVIAC_KARTICIEK, symbolKodu, VZHLAD_VECI } from './logika'
import { typKodu } from './kody'
import { natxt } from './texty.svelte'

type BezMiesta = Omit<Novy<Karticka>, 'nastenka' | 'poradie'>

const kluc = (p: Priestor, nastenka: Id): string => (nastenka !== HLAVNA_NASTENKA ? nastenka : p.info.hodnota().druh === 'rodina' ? 'spolocna' : 'moja')

const naNastenke = async (p: Priestor, nastenka: Id): Promise<readonly Karticka[]> => (await p.nastenky.karticky.vsetky.pripravene()).filter((x) => x.nastenka === nastenka)

/** Pridá kartičku navrch nástenky. `undefined`, keď sa to nepodarilo; človek už vie prečo. */
export async function pridajKarticku(p: Priestor, nastenka: Id, k: BezMiesta): Promise<Karticka | undefined> {
  const su = await naNastenke(p, nastenka)
  if (su.length >= NAJVIAC_KARTICIEK) return void oznamChybu(natxt().plno)
  const posledna = su.reduce((naj, x) => (x.poradie > naj ? x.poradie : naj), '')
  return skus(() => p.nastenky.karticky.pridaj({ ...k, nastenka, poradie: poradieMedzi(posledna || undefined) } as Novy<Karticka>))
}

/** Fotka na nástenku: bežná poznámka s fotkou a kartička, ktorá ju ukáže (0025). `undefined`: nepribudlo nič, človek už vie prečo. */
export async function pridajFotku(p: Priestor, nastenka: Id, subor: File, nazov: string): Promise<Karticka | undefined> {
  // Na plnú nástenku by sa nepripla a poznámka by vznikla zbytočne.
  if ((await naNastenke(p, nastenka)).length >= NAJVIAC_KARTICIEK) return void oznamChybu(natxt().plno)
  const v = await skus(async () => (await nacitajZalozenie())(subor, p, nazov))
  if (!v) return undefined
  const k = await pridajKarticku(p, nastenka, { druh: 'vec', nazov: '', vec_druh: 'poznamka', vec_id: v.poznamka, fotka: v.fotka, symbol: 'fotoaparat', farba: inaFarba(undefined) })
  if (!k) await skus(() => p.poznamky.zmaz(v.poznamka))
  return k
}

/** Kartička z jedného textu: oznam, odkaz alebo kód. */
export function kartickaZTextu(text: string): BezMiesta {
  const t = text.trim()
  // Tu sa druh už opraviť nedá, preto „Dr.Max“ ani „faktura.pdf“ odkaz nie je.
  const druh = druhZapisu(t) === 'odkaz' && !/[/\s]/u.test(t) && !jeZjavnaAdresa(t) ? 'oznam' : druhZapisu(t)
  if (druh === 'odkaz') return { druh, ...odkazZTextu(t)! }
  if (druh === 'kod') return { druh, nazov: '', text: t, typ_kodu: typKodu(t), symbol: symbolKodu(t, typKodu(t)), farba: 4 }
  const { nazov, text: zvysok } = castiOznamu(t)
  return { druh, nazov, ...(zvysok ? { text: zvysok } : {}), farba: inaFarba(undefined) }
}

/** Vec z inej časti aplikácie: rodinná ide na spoločnú nástenku, moja na moju. Čo vidia len dospelí, ide na moju, aby ju dieťa nevidelo ako prázdnu. */
export async function pripni(vec: { readonly priestor: string; readonly id: Id; readonly okruh: Okruh }, vec_druh: DruhPripnutej): Promise<void> {
  const naMoju = vec.okruh === 'dospeli' && jadro().sukromny !== undefined
  const p = naMoju ? jadro().sukromny : jadro().priestor(vec.priestor)
  if (!p) return
  const otvor = () => chod('nastenka', kluc(p, HLAVNA_NASTENKA))
  const vec_kde = p === jadro().priestor(vec.priestor) ? undefined : ('rodina' as const)
  const uz = (await p.nastenky.karticky.vsetky.pripravene()).some((k) => k.nastenka === HLAVNA_NASTENKA && k.vec_druh === vec_druh && k.vec_id === vec.id && k.vec_kde === vec_kde)
  if (uz) return void oznam(natxt().uzJe, { akcia: { text: txt().zapis.otvorit, spusti: otvor } })
  const k = await pridajKarticku(p, HLAVNA_NASTENKA, { druh: 'vec', nazov: '', vec_druh, vec_id: vec.id, ...(vec_kde ? { vec_kde } : {}), ...VZHLAD_VECI[vec_druh] })
  if (k) oznamSoSpat(natxt().pripnute, { vrat: async () => void (await p.nastenky.karticky.zmaz(k.id)) }, 'pridane', undefined, otvor)
}

/** Z rýchleho zápisu a zo zdieľania z inej aplikácie. */
export async function zapisNaNastenku(text: string, spolocna: boolean): Promise<boolean> {
  const rodina = jadro().rodina.priestor.hodnota()
  const p = spolocna ? (rodina ?? jadro().sukromny) : (jadro().sukromny ?? rodina)
  if (!p) return false
  const k = await pridajKarticku(p, HLAVNA_NASTENKA, kartickaZTextu(text))
  if (!k) return false
  oznamSoSpat(natxt().pripnute, { vrat: async () => void (await p.nastenky.karticky.zmaz(k.id)) }, 'pridane', undefined, () => chod('nastenka', kluc(p, HLAVNA_NASTENKA)))
  return true
}
