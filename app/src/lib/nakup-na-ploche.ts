// SPDX-License-Identifier: MPL-2.0
//
// Nákup na ploche telefónu s Androidom (0020). Tu sa skladá, čo na ňom má byť, a do zoznamu sa zapisuje, čo na ňom človek
// odškrtol; kreslí ho Plocha.kt. To isté volá otvorená aplikácia aj krátke zobudenie na pozadí (pozadie.ts).

import type { Jadro, NastaveniaUctu, PamatPolozky, Polozka, Priestor, Zoznam } from '@poznamkovnik/jadro'
import { poradieOddeleni, zorad } from '../moduly/nakupy/logika'
import { nazovZoznamu, spojDvojnikov, textMnozstva, zastupuje } from '../moduly/nakupy/veci'
import type { ObsahPlochy, OdskrtnuteNaPloche, PlochaTelefonu, VecNaPloche } from '../platforma/rozhranie'
import type { Jazyk } from '../texty/jazyky'
import type { Texty } from '../texty/sk'
import { normalizuj } from './text'

/** Viac sa ani na najväčšiu plochu nezmestí; ostatné je „+ 30“. */
const NAJVIAC = 40
/** Dlhší názov sa do riadka nezmestí. */
const NAZOV = 80
/** Toľko sa pri zobudení čaká na server. */
const CAKAJ = 20_000
/** Keď server neodpovie dovtedy, nakreslí sa najprv to, čo v zariadení je. */
const HNED = 1_500

/** Ako má byť text na ploche napísaný. */
export interface Slova {
  readonly t: Texty
  readonly jazyk: Jazyk
  readonly hodiny: '12' | '24'
}

export interface VstupPlochy {
  readonly zoznam: Pick<Zoznam, 'id' | 'nazov' | 'triedenie' | 'priestor'>
  readonly polozky: readonly Polozka[]
  readonly poradie?: readonly string[] | undefined
  readonly pamat?: ReadonlyMap<string, PamatPolozky> | undefined
  /** „Neukazovať, o čo ide“ z nastavení upozornení: na ploche je potom len počet. */
  readonly skryte: boolean
  readonly rodina: Priestor | undefined
  /** Kedy zariadenie naposledy malo všetko zo servera. */
  readonly kedy: number | undefined
}

/** „30. 12. 17:05“. Deň je tu vždy: telefón text sám neprepíše a „17:05“ by bolo zajtra nepravda. */
export function casPlochy(kedy: number, { t, hodiny }: Pick<Slova, 't' | 'hodiny'>): string {
  const den = new Intl.DateTimeFormat(t.kod, { day: 'numeric', month: t.kod.startsWith('en') ? 'short' : 'numeric' })
  const cas = new Intl.DateTimeFormat(hodiny === '12' ? 'en-US' : t.kod, { hour: 'numeric', minute: '2-digit', hourCycle: hodiny === '12' ? 'h12' : 'h23' })
  return `${den.format(kedy)} ${cas.format(kedy)}`
}

const adresa = (zoznam: string): string => `nakupy/${zoznam}`

/** Zmení sa, keď niekto prepíše názov, množstvo alebo poznámku; samotná poznámka v súbore plochy nemá čo robiť. */
const podoba = (p: Polozka): number =>
  [...JSON.stringify([normalizuj(p.nazov), p.mnozstvo, p.jednotka, p.poznamka])].reduce((n, z) => (Math.imul(n, 31) + z.codePointAt(0)!) >>> 0, 7)

function riadok(p: Polozka, t: Texty): VecNaPloche {
  const [nazov, mnozstvo] = [p.nazov.slice(0, NAZOV), textMnozstva(p, t)]
  return { id: p.id, nazov, mnozstvo, podoba: podoba(p), kupene: t.nakupy.kupene(mnozstvo ? `${nazov}, ${mnozstvo}` : nazov) }
}

export function zlozPlochu(v: VstupPlochy, s: Slova): ObsahPlochy {
  const { t } = s
  const { kupit, kupene } = zorad(spojDvojnikov(v.polozky).polozky, v.zoznam.triedenie, poradieOddeleni(v.poradie), v.pamat, s.jazyk)
  const veci = kupit.flatMap((x) => x.polozky)
  const veta = veci.length === 0 ? (kupene.length > 0 ? t.nakupy.vsetkoKupene : t.nakupy.prazdnyNadpis) : v.skryte ? t.nakupy.ostava(veci.length) : ''
  return {
    nadpis: nazovZoznamu(v.zoznam as Zoznam, v.rodina, t),
    kedy: v.kedy === undefined ? '' : casPlochy(v.kedy, s),
    veci: veta ? [] : veci.slice(0, NAJVIAC).map((p) => riadok(p, t)),
    spolu: veta ? 0 : veci.length,
    veta,
    kam: adresa(v.zoznam.id),
  }
}

/** Zoznam, ktorý patrí na plochu: zvolený v nastaveniach, inak rodinný, inak môj. Len pre dospelých nikdy, býva v ňom darček. */
export async function zoznamNaPlochu(jadro: Jadro, zvoleny: NastaveniaUctu['predvoleny_zoznam']): Promise<{ readonly priestor: Priestor; readonly zoznam: Zoznam } | undefined> {
  const hladaj = async (priestor: Priestor | undefined, id?: string) => {
    if (priestor === undefined) return undefined
    const chcem = id ?? (await priestor.zoznamy.predvoleny.pripravene())
    const zoznam = (await priestor.zoznamy.hlavicky.vsetky.pripravene()).find((z) => z.id === chcem && z.okruh === 'vsetci')
    return zoznam && { priestor, zoznam }
  }
  return (zvoleny && (await hladaj(jadro.priestor(zvoleny.priestor), zvoleny.zoznam))) ?? (await hladaj((await jadro.rodina.priestor.pripravene()) ?? jadro.sukromny))
}

/** `undefined` = niet čo ukázať. */
export async function obsahPlochy(jadro: Jadro, slova: Slova): Promise<ObsahPlochy | undefined> {
  const ucet = await jadro.nastavenia.ucet.pripravene()
  const kde = await zoznamNaPlochu(jadro, ucet.predvoleny_zoznam)
  if (kde === undefined) return undefined
  const { zoznam, priestor } = kde
  const [polozky, pamat, obchody] = await Promise.all([priestor.zoznamy.polozky(zoznam.id).pripravene(), priestor.zoznamy.pamat.pripravene(), priestor.zoznamy.obchody.vsetky.pripravene()])
  const cerstvost = jadro.synchronizacia.cerstvost(zoznam.priestor).hodnota()
  return zlozPlochu({
    zoznam, polozky, pamat, poradie: obchody.find((o) => o.id === zoznam.obchod)?.poradie_kategorii,
    skryte: ucet.skryt_text_upozorneni, rodina: jadro.rodina.priestor.hodnota(), kedy: cerstvost.aktualne ? Date.now() : cerstvost.k,
  }, slova)
}

/** Vec, ktorá na zozname už nie je, je odškrtnutá alebo ju medzitým niekto zmenil, ostane, ako je. */
async function odskrtni(jadro: Jadro, { id, podoba: bola, kam }: OdskrtnuteNaPloche): Promise<void> {
  for (const { zoznamy } of await jadro.priestory.pripravene()) {
    const zoznam = (await zoznamy.hlavicky.vsetky.pripravene()).find((z) => adresa(z.id) === kam)
    if (zoznam === undefined) continue
    const vsetky = await zoznamy.polozky(zoznam.id).pripravene()
    // Zoznam, ktorý sa prečítať nepodarilo, vyzerá prázdny. Ťuknutie vtedy počká.
    if (vsetky.length === 0 && zoznam.pocetPoloziek > 0) throw new Error('zoznam sa nedá prečítať')
    const { polozky, dvojnici } = spojDvojnikov(vsetky)
    const [prvy, ...ostatne] = zastupuje(dvojnici, id)
    const vec = polozky.find((p) => p.id === prvy)
    if (vec === undefined || vec.odskrtnute || podoba(vec) !== bola) return
    // Viditeľná vec ide posledná: po páde uprostred sa podľa nej spozná, že treba pokračovať.
    for (const x of [...ostatne, vec.id]) await zoznamy.odskrtni(zoznam.id, x, true)
    return
  }
}

/**
 * Čo človek odškrtol na ploche, zapíše tak, ako keby ťukol v aplikácii. Telefón na to zabudne, až keď je to uložené; po páde
 * medzi tým sa to zopakuje a nič nezmení. Vráti, koľko ťuknutí prevzal.
 */
export async function prevezmiOdskrtnute(jadro: Jadro, plocha: Pick<PlochaTelefonu, 'ukaz' | 'odskrtnute'>, slova: Slova, hned: boolean): Promise<number> {
  const prevzate: string[] = []
  for (const vec of await plocha.odskrtnute(hned)) {
    // Čo sa nepodarilo, skúsi sa nabudúce; ostatné to nezdrží.
    await odskrtni(jadro, vec).then(() => prevzate.push(vec.id), () => {})
  }
  if (prevzate.length > 0) await plocha.ukaz(await obsahPlochy(jadro, slova), prevzate)
  return prevzate.length
}

/** Dotiahne novinky a nakreslí plochu. Vráti, pri koľkých priestoroch to server stihol potvrdiť. */
export async function obnovPlochu(jadro: Jadro, plocha: Pick<PlochaTelefonu, 'ukaz'>, slova: Slova): Promise<number> {
  const priestory = await jadro.priestory.pripravene()
  let naPloche = ''
  const nakresli = async () => {
    const obsah = await obsahPlochy(jadro, slova)
    const text = JSON.stringify(obsah) ?? '-'
    if (text !== naPloche) await plocha.ukaz(obsah)
    naPloche = text
  }
  const dotiahnute = Promise.all(priestory.map((p) => jadro.synchronizacia.dotiahni(p.info.hodnota().id, CAKAJ)))
  // Kto si nákup na plochu práve pridal a je bez internetu, nemá dlho pozerať do prázdna.
  const vcas = await Promise.race([dotiahnute.then(() => true), new Promise<boolean>((s) => setTimeout(() => s(false), HNED))])
  if (!vcas) await nakresli()
  const hotove = await dotiahnute
  await nakresli()
  return hotove.filter(Boolean).length
}
