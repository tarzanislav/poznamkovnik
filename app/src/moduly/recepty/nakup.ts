// SPDX-License-Identifier: MPL-2.0
// Suroviny z receptov na nákupný zoznam: rovnaké sa sčítajú a opakované odoslanie nič nezdvojí.

import type { Jednotka, NovaPolozka, Polozka, ZReceptov } from '@poznamkovnik/jadro'
import { normalizuj, velkeZaciatocne } from '../../lib/text'
import type { Jazyk } from '../../texty/jazyky'
import { spravnyTvar } from '../nakupy/logika'
import { najdiHeslo } from '../nakupy/slovnik'
import { spojDvojnikov } from '../nakupy/veci'
import { type JednotkaReceptu, naText, type NazvyJednotiek, textMiery } from './jednotky'
import type { NovaSurovina } from './suroviny'

export interface VarenyRecept {
  readonly id: string
  readonly suroviny: readonly Omit<NovaSurovina, 'id'>[]
  /** Koľkonásobok receptu sa varí; dvakrát za týždeň je 2. */
  readonly krat: number
}

/** Čo treba kúpiť: jedna vec, sčítaná zo všetkých receptov. */
export interface VecNaNakup {
  readonly kluc: string
  readonly nazov: string
  readonly mnozstvo?: string
  readonly jednotka?: Jednotka
  /** Kuchynské miery sa v obchode nekupujú, ale povedia, či stačí to, čo je doma: „3 lyžice + 1 hrnček“. */
  readonly poznamka?: string
  /** Id receptu → koľko z množstva pre neho treba, v základnej jednotke (g, ml, kusy). */
  readonly z: Readonly<Record<string, string>>
}

/** Miery, ktoré sa dajú sčítať a kúpiť, v základnej jednotke. */
const NA_ZAKLADNU: Readonly<Partial<Record<string, readonly ['g' | 'ml' | 'ks', number]>>> = {
  g: ['g', 1], dkg: ['g', 10], kg: ['g', 1000], ml: ['ml', 1], cl: ['ml', 10], dl: ['ml', 100], l: ['ml', 1000], ks: ['ks', 1], oz: ['g', 28.35], lb: ['g', 453.6],
}
const zakladna = (jednotka: string | undefined) => NA_ZAKLADNU[jednotka ?? 'ks']
const cislo = (n: string | undefined): number => Number(n ?? 0) || 0

const DLHA = /(?:[áéíóúýĺŕ]|i[aeu]|ô)\P{L}*[^aeiouyáéíóúýäô]*$/iu
/** Prídavné meno z druhého pádu do prvého podľa toho, na čo sa končí podstatné: „hladkej“ (múka) → „hladká“. */
function prvyPad(pridavne: string, podstatne: string, jazyk: 'sk' | 'cs'): string | undefined {
  const [, kmen, koncovka] = /^(\p{L}{2,}?)(ej|é|í|ého|eho|ieho|ího)$/iu.exec(pridavne) ?? []
  if (!kmen || !koncovka) return undefined
  const rod = /a$/i.test(podstatne) ? 'zena' : /[oeé]$/i.test(podstatne) ? 'stred' : 'muz'
  if (/^[ií]/i.test(koncovka)) return jazyk === 'cs' ? `${kmen}í` : rod === 'muz' ? `${kmen}í` : rod === 'stred' ? `${kmen}ie` : undefined
  if ((koncovka === 'ej' || koncovka === 'é') !== (rod === 'zena')) return undefined
  // V slovenčine po dlhej slabike druhá dlhá nenasleduje: biela, nie bielá.
  const kratka = jazyk === 'sk' && DLHA.test(kmen)
  return kmen + (rod === 'zena' ? (kratka ? 'a' : 'á') : rod === 'stred' ? (kratka ? 'e' : 'é') : kratka ? 'y' : 'ý')
}

/** Čo pravidlá ani slovník nákupu do prvého pádu neprevedú, a v receptoch je bežné. */
const V_OBCHODE: Readonly<Record<'sk' | 'cs', ReadonlyMap<string, string>>> = {
  sk: tabulka(
    'datlí>Datle|bazalky>Bazalka|kuracích stehien>Kuracie stehná|cherry paradajok>Cherry paradajky|čerstvého špenátu>Čerstvý špenát|kukuričného škrobu>Kukuričný škrob|sezamových semienok>Sezamové semienka|arašidového masla>Arašidové maslo|nesolených arašidov>Nesolené arašidy|hummusu>Hummus|kečupu>Kečup|bulguru>Bulgur|toastového chleba>Toastový chlieb|granoly>Granola|malín>Maliny|jahôd>Jahody|krémového syra>Krémový syr|maslových sušienok>Maslové sušienky|ázijských rezancov>Ázijské rezance|dlhých piškót>Dlhé piškóty|sójovej omáčky>Sójová omáčka|bravčového pliecka>Bravčové pliecko|bravčového karé>Bravčové karé|porciovaného kapra>Kapor|eidamu>Eidam|strúhaného eidamu>Eidam|celého čierneho korenia>Celé čierne korenie|mletého čierneho korenia>Mleté čierne korenie|nového korenia>Nové korenie|perníkového korenia>Perníkové korenie|cestovinových fliačkov>Cestovinové fliačky|polievkových rezancov>Polievkové rezance|citrónovej šťavy>Citrónová šťava|džemu>Džem|ríbezľového džemu>Ríbezľový džem|kyslých uhoriek>Kyslé uhorky|lístkového cesta>Lístkové cesto|masti>Masť|vlašských orechov>Vlašské orechy|mletých vlašských orechov>Mleté vlašské orechy|mrazeného hrášku>Mrazený hrášok|sterilizovaného hrášku>Sterilizovaný hrášok|octu>Ocot|paradajkovej passaty>Paradajková passata|paradajkového pretlaku>Paradajkový pretlak|pažítky>Pažítka|sušených sliviek>Sušené slivky|sódy bikarbóny>Sóda bikarbóna|šampiňónov>Šampiňóny|bobkové listy>Bobkový list|krájaných paradajok>Krájané paradajky|mletého čili>Mleté čili|muškátového orieška>Muškátový oriešok|nasekaného kôpru>Kôpor|kôpru>Kôpor|petržlenovej vňate>Petržlenová vňať|plátov na lazane>Pláty na lazane|pšeničných tortíl>Pšeničné tortilly|sezamovej pasty tahini>Sezamová pasta tahini|sterilizovaného cíceru>Sterilizovaný cícer|sterilizovanej kukurice>Sterilizovaná kukurica|sterilizovanej červenej fazule>Sterilizovaná červená fazuľa|tekvicových semienok>Tekvicové semienka|žltého lúpaného hrachu>Žltý lúpaný hrach|baklažánu>Baklažán|fety>Feta|lososa>Losos|tuniaka>Tuniak|kari korenia>Kari korenie|čiernych olív>Čierne olivy|zeleninového vývaru>Zeleninový vývar|jarné cibuľky>Jarná cibuľka|pšeničná tortilla>Pšeničné tortilly|kyslé uhorky>Kyslé uhorky|horkej čokolády>Horká čokoláda|žĺtok>Vajcia|žĺtky>Vajcia',
  ),
  cs: tabulka(
    'datlí>Datle|bazalky>Bazalka|červené čočky>Červená čočka|kuřecích stehen>Kuřecí stehna|cherry rajčat>Cherry rajčata|sterilovaných černých fazolí>Sterilované černé fazole|čerstvého špenátu>Čerstvý špenát|kukuřičného škrobu>Kukuřičný škrob|sezamových semínek>Sezamová semínka|arašídového másla>Arašídové máslo|nesolených arašídů>Nesolené arašídy|hummusu>Hummus|kečupu>Kečup|bulguru>Bulgur|toastového chleba>Toastový chléb|granoly>Granola|malin>Maliny|jahod>Jahody|krémového sýra>Krémový sýr|máslových sušenek>Máslové sušenky|asijských nudlí>Asijské nudle|dlouhých piškotů>Dlouhé piškoty|sójové omáčky>Sójová omáčka|vepřové plece>Vepřová plec|vepřové kotlety>Vepřová kotleta|porcovaného kapra>Kapr|eidamu>Eidam|strouhaného eidamu>Eidam|celého černého pepře>Celý černý pepř|mletého černého pepře>Mletý černý pepř|nového koření>Nové koření|perníkového koření>Perníkové koření|těstovinových flíčků>Těstovinové flíčky|polévkových nudlí>Polévkové nudle|citronové šťávy>Citronová šťáva|džemu>Džem|rybízového džemu>Rybízový džem|kyselých okurek>Kyselé okurky|listového těsta>Listové těsto|vlašských ořechů>Vlašské ořechy|mletých vlašských ořechů>Mleté vlašské ořechy|mraženého hrášku>Mražený hrášek|sterilovaného hrášku>Sterilovaný hrášek|octa>Ocet|rajčatové passaty>Rajčatová passata|rajčatového protlaku>Rajčatový protlak|pažitky>Pažitka|sušených švestek>Sušené švestky|jedlé sody>Jedlá soda|žampionů>Žampiony|bílého zelí>Bílé zelí|kysaného zelí>Kysané zelí|čerstvého droždí>Čerstvé droždí|hnědé čočky>Hnědá čočka|suchých fazolí>Suché fazole|uzené klobásy>Uzená klobása|uzené slaniny>Uzená slanina|česneku>Česnek|soli>Sůl|špaget>Špagety|švestkových povidel>Švestková povidla|mleté skořice>Mletá skořice|vajec>Vejce|mrkve>Mrkev|bobkové listy>Bobkový list|krájených rajčat>Krájená rajčata|mletého chilli>Mleté chilli|muškátového oříšku>Muškátový oříšek|nasekaného kopru>Kopr|kopru>Kopr|petrželové natě>Petrželová nať|plátů na lasagne>Pláty na lasagne|pšeničných tortill>Pšeničné tortilly|sezamové pasty tahini>Sezamová pasta tahini|sterilované cizrny>Sterilovaná cizrna|sterilované kukuřice>Sterilovaná kukuřice|sterilovaných červených fazolí>Sterilované červené fazole|dýňových semínek>Dýňová semínka|žlutého loupaného hrachu>Žlutý loupaný hrách|lilku>Lilek|fety>Feta|lososa>Losos|tuňáka>Tuňák|černých oliv>Černé olivy|zeleninového vývaru>Zeleninový vývar|jarní cibulky>Jarní cibulka|pšeničná tortilla>Pšeničné tortilly|kyselé okurky>Kyselé okurky|mleté sladké papriky>Mletá sladká paprika|sušeného droždí>Sušené droždí|žloutek>Vejce|žloutky>Vejce',
  ),
}
function tabulka(zapis: string): ReadonlyMap<string, string> {
  return new Map(zapis.split('|').map((x) => x.split('>') as [string, string]).map(([z, na]) => [normalizuj(z), na]))
}
/** Z vodovodu sa nenakupuje. */
const VODA = /^(?:vod[ay]|water|wasser|вод[аы])$/iu

/** Názov tak, ako sa píše na zoznam: recept hovorí „200 g vlažného mlieka“, v obchode je to „Vlažné mlieko“. */
export function nazovNaZoznam(nazov: string, jazyk: Jazyk): string {
  const cely = spravnyTvar(nazov, jazyk)
  if (jazyk !== 'sk' && jazyk !== 'cs') return cely
  const vObchode = V_OBCHODE[jazyk].get(normalizuj(nazov))
  if (vObchode) return vObchode
  const slova = nazov.split(' ')
  while (slova.length > 1 && TEPLOTA.test(slova[0]!)) slova.shift()
  const i = slova.findIndex((x) => x.length > 2 && najdiHeslo(x)?.tvary[jazyk].has(normalizuj(x)))
  if (i < 0 || (i === 0 && najdiHeslo(nazov))) return cely
  const podstatne = spravnyTvar(slova[i]!, jazyk).toLocaleLowerCase(jazyk)
  const pridavne = slova.slice(0, i).map((x) => prvyPad(x, podstatne, jazyk))
  // „kyslej smotany“ má slovník celé.
  return pridavne.includes(undefined) || (podstatne.includes(' ') && i > 0) ? cely : velkeZaciatocne([...pridavne, podstatne, ...slova.slice(i + 1)].join(' '))
}
/** V obchode na nich nezáleží. */
const TEPLOTA = /^(?:vlažn|studen|tepl|horúc|hork|vriac|vrouc|vrel|zmäknut|změkl|rozpusten|rozpuštěn)/iu

/** Vodu a soľ má každý doma a o jedle nič nepovedia. */
const SAMOZREJME = /^(?:vod[ay]|water|wasser|вод[аы]|soľ|sůl|salt|salz|соль)$/iu
/** Z čoho jedlo je, na kartu v zozname: „šošovica, mrkva, olej“, v prvom páde a každá vec raz. */
export function zCohoJe(suroviny: readonly Omit<NovaSurovina, 'id'>[], jazyk: Jazyk): string {
  const nazvy = suroviny.flatMap(samostatne).map((s) => {
    const n = nazovNaZoznam(s.nazov.replace(/\s*\([^)]*\)/g, ''), jazyk)
    return jazyk === 'de' ? n : n.charAt(0).toLocaleLowerCase(jazyk) + n.slice(1)
  })
  return [...new Set(nazvy.filter((n) => !SAMOZREJME.test(n)))].join(', ')
}

/** Vymenované suroviny bez množstva („soľ, korenie, rasca“) sú v obchode samostatné veci. */
const samostatne = (s: Omit<NovaSurovina, 'id'>): readonly Omit<NovaSurovina, 'id'>[] => (s.mnozstvo === undefined && s.nazov.includes(',') ? s.nazov.split(',').map((nazov) => ({ nazov: nazov.trim() })).filter((x) => x.nazov) : [s])

export function scitajSuroviny(recepty: readonly VarenyRecept[], jazyk: Jazyk, nazvy: NazvyJednotiek, kod: string): readonly VecNaNakup[] {
  interface Spolu {
    readonly nazov: string
    readonly miery: Map<'g' | 'ml' | 'ks', Map<string, number>>
    readonly kuchynske: Map<string, number>
  }
  const veci = new Map<string, Spolu>()
  for (const { id, suroviny, krat } of recepty) {
    for (const s of suroviny.flatMap(samostatne)) {
      if (VODA.test(s.nazov)) continue
      const nazov = nazovNaZoznam(s.nazov, jazyk)
      const kluc = normalizuj(nazov)
      let v = veci.get(kluc)
      if (v === undefined) veci.set(kluc, (v = { nazov, miery: new Map(), kuchynske: new Map() }))
      // Pri „2 – 3 kusy“ sa kupuje viac.
      const kolko = cislo(s.mnozstvo_do ?? s.mnozstvo) * krat
      if (kolko === 0) continue
      const miera = zakladna(s.jednotka)
      if (miera) {
        const zReceptov = v.miery.get(miera[0]) ?? new Map<string, number>()
        v.miery.set(miera[0], zReceptov.set(id, (zReceptov.get(id) ?? 0) + kolko * miera[1]))
      } else v.kuchynske.set(s.jednotka!, (v.kuchynske.get(s.jednotka!) ?? 0) + kolko)
    }
  }
  return [...veci].flatMap(([kluc, v]): VecNaNakup[] => {
    const poznamka = [...v.kuchynske].map(([jednotka, n]) => textMiery({ mnozstvo: naText(Math.ceil(n * 2 - 1e-6) / 2), jednotka: jednotka as JednotkaReceptu }, nazvy, kod)).join(' + ')
    if (v.miery.size === 0) return [{ kluc, nazov: v.nazov, z: {}, ...(poznamka ? { poznamka } : {}) }]
    // „200 g“ a „2 kusy“ tej istej veci sa sčítať nedajú; sú to dva riadky, ako keď ich niekto napíše rukou.
    return [...v.miery].map(([miera, presneZ], i) => {
      // Zaokrúhľuje sa pre každý recept zvlášť, aby súčet vždy sedel s tým, čo poslali; kusy až spolu, lebo dve polky sú jeden.
      const zReceptov = miera === 'ks' ? presneZ : new Map([...presneZ].map(([id, n]) => [id, n > 100 ? Math.ceil(n / 10 - 1e-6) * 10 : Math.ceil(n - 1e-6)]))
      const presne = [...zReceptov.values()].reduce((a, b) => a + b, 0)
      const velke = miera !== 'ks' && presne >= 1000
      const jednotka = ({ g: 'kg', ml: 'l', ks: 'ks' } as const)[miera]
      const naJednotku = (n: number) => (velke ? n / 1000 : n)
      // Pol cibule sa kúpiť nedá.
      const spolu = miera === 'ks' ? Math.ceil(presne - 1e-6) : Math.round(presne)
      return {
        kluc: `${kluc}|${miera}`,
        nazov: v.nazov,
        mnozstvo: naText(naJednotku(spolu)),
        ...(miera === 'ks' ? {} : { jednotka: velke ? jednotka : miera }),
        ...(poznamka && i === 0 ? { poznamka } : {}),
        z: Object.fromEntries([...zReceptov].map(([id, n]) => [id, naText(n)])),
      }
    })
  })
}

// ─────────── čo už na zozname je ───────────

/** Vec kúpená pred chvíľou sa druhý raz nekupuje; po troch dňoch už ide o ďalšie varenie. */
const NEDAVNO = 3 * 86_400_000

export interface PlanVeci {
  readonly vec: VecNaNakup
  /** `nova` pribudne, `zmena` sa dočíta k tej, čo tam je, `uz_je` netreba nič, `kupena` je odškrtnutá len nedávno. */
  readonly stav: 'nova' | 'zmena' | 'uz_je' | 'kupena'
  readonly polozka?: Polozka
  /** Tá istá vec pridaná z iného telefónu; na zozname sú jeden riadok. */
  readonly dvojnici?: readonly string[]
}

/** Koľko pre recepty treba teraz, v základnej jednotke. */
const potreba = (vec: VecNaNakup): number => Object.values(vec.z).reduce((n, x) => n + cislo(x), 0)
/** Koľko z veci na zozname poslali tieto isté recepty minule, v základnej jednotke. */
const minule = (p: Polozka, vec: VecNaNakup): number => Object.keys(vec.z).reduce((n, id) => n + cislo(p.z_receptov?.kolko[id]), 0)
const rovnakaMiera = (p: Pick<Polozka, 'mnozstvo' | 'jednotka'>, vec: VecNaNakup): boolean => p.mnozstvo === undefined || vec.mnozstvo === undefined || zakladna(p.jednotka)?.[0] === zakladna(vec.jednotka)?.[0]

export function planReceptov(naZozname: readonly Polozka[], veci: readonly VecNaNakup[], teraz: number): readonly PlanVeci[] {
  const { polozky, dvojnici } = spojDvojnikov(naZozname)
  const s = (p: Polozka): Pick<PlanVeci, 'polozka' | 'dvojnici'> => ({ polozka: p, ...(dvojnici.has(p.id) ? { dvojnici: dvojnici.get(p.id)! } : {}) })
  return veci.map((vec): PlanVeci => {
    const rovnake = polozky.filter((p) => normalizuj(p.nazov) === normalizuj(vec.nazov) && rovnakaMiera(p, vec))
    const caka = rovnake.find((p) => !p.odskrtnute)
    if (caka) {
      const treba = vec.mnozstvo !== undefined && (caka.mnozstvo === undefined || Math.abs(potreba(vec) - minule(caka, vec)) > 0.01)
      return { vec, stav: treba ? 'zmena' : 'uz_je', ...s(caka) }
    }
    const kupena = rovnake.reduce<Polozka | undefined>((n, p) => ((p.odskrtnute_kedy ?? 0) >= (n?.odskrtnute_kedy ?? 0) ? p : n), undefined)
    if (kupena) return { vec, stav: teraz - (kupena.odskrtnute_kedy ?? 0) < NEDAVNO ? 'kupena' : 'nova', ...s(kupena) }
    return { vec, stav: 'nova' }
  })
}

export const zReceptov = (vec: VecNaNakup): ZReceptov => ({ jednotka: zakladna(vec.jednotka)![0], kolko: vec.z })

export const novaPolozka = (vec: VecNaNakup): NovaPolozka => ({
  nazov: vec.nazov,
  ...(vec.mnozstvo === undefined ? {} : { mnozstvo: vec.mnozstvo }),
  ...(vec.jednotka === undefined ? {} : { jednotka: vec.jednotka }),
  ...(vec.poznamka === undefined ? {} : { poznamka: vec.poznamka }),
  ...(Object.keys(vec.z).length === 0 ? {} : { z_receptov: zReceptov(vec) }),
})
