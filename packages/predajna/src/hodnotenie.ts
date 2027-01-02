// SPDX-License-Identifier: MPL-2.0
// Hodnotenie po činnostiach a lístok, čo bolo správne, čo nie a pri čom. Jedno spoločné číslo tu zámerne nie je: kto je
// presný a pomalý, má vedieť, že je presný a pomalý, nie že má 74 %.

import { novaPokladnica, odohraj, type Pokladnica, type Zaznam } from './doklad'
import { type Papiere, porovnaj, pravdepodobnePriciny, skutocnePriciny, skutocnyStav } from './inventura'
import { navrhObjednavky, posudObjednavku } from './objednavka'
import { type Hotovost, hodnotaHotovosti, kusov, NOMINALY, posudVydavok, pridajHotovost } from './peniaze'
import type { Predajna } from './predajna'
import { posudDodavku, type RozhodnutieRiadka } from './prijem'
import { cenovka, doloz, posudCenovku, vyrad, zastavene } from './regal'
import { jeVPoradi, poradieVydaja, posudUlozenie, type Ulozene, vzoroveUlozenie } from './sklad'
import { otvorSmenu } from './smena'
import { type PrikladCeny, type RegalUlohy, vysledokPrikladu, type Zadanie, type ZadaniePokladne } from './uloha'
import { type Cas, denZ, type Dovod, sekundMedzi, sucetZ } from './zaklad'
import { maBytNaDoklade, obsluz, type Zakaznik } from './zakaznik'
import { type Kolko, poDatume, type Pricina } from './zasoby'

export const CINNOSTI = ['presnost', 'postup', 'rychlost', 'hygiena', 'pristup'] as const
export type Cinnost = (typeof CINNOSTI)[number]

/** Čo sa kontroluje a do ktorej činnosti patrí. Každá kontrola má v textoch vetu pre dobrý aj zlý výsledok. */
export const KONTROLY = {
  polozky: 'presnost', zalohy: 'presnost', obaly: 'presnost', platba: 'presnost', vydavok: 'presnost', vydavok_kusy: 'postup', vek: 'postup', odmietnutia: 'postup', nedokoncene: 'postup',
  napocitane: 'presnost', chybny_doklad: 'presnost',
  rozhodnutie: 'postup', chladny_retazec: 'hygiena', prijate_mnozstvo: 'presnost',
  miesto: 'postup', oddelenie_potravin: 'hygiena', surove: 'hygiena', tazke: 'hygiena', poradie_vydaja: 'postup',
  vyradenie: 'hygiena', poradie_v_regali: 'postup', dolozenie: 'presnost', cenovka: 'presnost',
  priklad: 'presnost', objednavka: 'presnost',
  spocitane: 'presnost', pricina: 'postup',
  krok: 'pristup', zly_krok: 'pristup', poradie_krokov: 'postup',
  nebezpecenstvo: 'hygiena', plany_poplach: 'hygiena', teplota: 'hygiena',
  cas: 'rychlost',
} as const satisfies Record<string, Cinnost>
export type Kontrola = keyof typeof KONTROLY

export interface RiadokListka {
  readonly kontrola: Kontrola
  readonly dobre: boolean
  /** Pri čom: Id tovaru, číslo dokladu, krok, nebezpečenstvo… */
  readonly pri?: string
  /** Poradie zákazníka od 1. */
  readonly zakaznik?: number
  /** Ako to malo byť, keď sa to dá povedať číslom alebo slovom zo zoznamu. */
  readonly malo?: string | number
}
export interface Hodnotenie {
  /** `null` = v tejto úlohe sa činnosť nehodnotila. */
  readonly cinnosti: Readonly<Record<Cinnost, { readonly spravne: number; readonly spolu: number } | null>>
  readonly listok: readonly RiadokListka[]
}

// ── Odpovede ──

export interface OdpovedRegala {
  /** Ako rad vyzerá po dokladaní, spredu dozadu. */
  readonly kusy: readonly string[]
  readonly vyradene: readonly string[]
  readonly vymenilCenovku: boolean
}
interface Trvanie {
  /** Sekundy od začiatku úlohy. */
  readonly trvanie?: number
}
export type Odpoved = Trvanie & (
  | { readonly stanica: 'pokladna'; readonly pokladnica: Pokladnica; readonly zaznam: readonly Zaznam[] }
  | { readonly stanica: 'smena'; readonly napocitane: Hotovost; readonly chybny: string | null }
  | { readonly stanica: 'prijem'; readonly rozhodnutia: Readonly<Record<string, RozhodnutieRiadka>> }
  | { readonly stanica: 'sklad'; readonly ulozene: readonly Ulozene[]; readonly poradie: readonly string[] }
  | { readonly stanica: 'vykladanie'; readonly regaly: readonly OdpovedRegala[] }
  | { readonly stanica: 'ceny'; readonly vysledky: readonly number[] }
  | { readonly stanica: 'objednavka'; readonly mnozstva: readonly number[] }
  | { readonly stanica: 'inventura'; readonly napocitane: Readonly<Record<string, number>>; readonly priciny: Readonly<Record<string, Pricina>> }
  /** Kroky, ktoré žiak urobil, v poradí, ku každej situácii. */
  | { readonly stanica: 'zakaznik'; readonly kroky: readonly (readonly string[])[] }
  /** Nájdené nebezpečenstvá a poradové čísla meraní mimo medzí. */
  | { readonly stanica: 'hygiena'; readonly najdene: readonly string[]; readonly merania: readonly number[] }
  | { readonly stanica: 'cela_smena'; readonly pokladna: Extract<Odpoved, { stanica: 'pokladna' }>; readonly udalosti: readonly (Odpoved | undefined)[] }
)
type O<S extends Odpoved['stanica']> = Extract<Odpoved, { stanica: S }>
type Z<S extends Zadanie['stanica']> = Extract<Zadanie, { stanica: S }>

// ── Kontroly ──

const rovnakeMnozstva = (a: readonly Kolko[], b: readonly Kolko[]): readonly string[] => {
  const m = new Map<string, number>()
  for (const x of a) m.set(x.tovar, (m.get(x.tovar) ?? 0) + x.mnozstvo)
  for (const x of b) m.set(x.tovar, (m.get(x.tovar) ?? 0) - x.mnozstvo)
  return [...m].filter(([, n]) => n !== 0).map(([t]) => t)
}
/** Odmietnutia, za ktoré pokladník nemôže: kód sa nedal prečítať, tovar v systéme nie je, došiel papier. */
const NEVINNE: ReadonlySet<Dovod> = new Set<Dovod>(['neznamy_kod', 'kod_tvar', 'kod_kontrola', 'dosiel_papier'])

function pokladna(z: ZadaniePokladne, a: O<'pokladna'>, o: Predajna): RiadokListka[] {
  // Záznam sa rozdelí po dokladoch: každé prijaté „dokonči“ uzavrie jedného zákazníka.
  const useky: Zaznam[][] = [[]]
  for (const x of a.zaznam) {
    useky.at(-1)!.push(x)
    if (x.povel.co === 'dokonci' && x.odmietnute === null) useky.push([])
  }
  const doklady = a.pokladnica.doklady
  return z.zakaznici.flatMap((zak, i): RiadokListka[] => {
    const [d, usek, zakaznik] = [doklady[i], useky[i] ?? [], i + 1]
    if (!d) return [{ kontrola: 'nedokoncene', dobre: false, zakaznik }]
    const r = (kontrola: Kontrola, dobre: boolean, navyse: Partial<RiadokListka> = {}): RiadokListka => ({ kontrola, dobre, zakaznik, ...navyse })
    const tovar = d.riadky.filter((x) => x.druh === 'tovar')
    const ine = rovnakeMnozstva(tovar, maBytNaDoklade(zak, o))
    const von = ine.length === 0 ? [r('polozky', true)] : ine.map((pri) => r('polozky', false, { pri }))
    const sObalom = tovar.filter((x) => x.obal !== null)
    for (const x of sObalom) von.push(r('zalohy', x.zaloha > 0, { pri: x.tovar }))
    if (zak.obaly.length > 0) {
      const malo = sucetZ(zak.obaly, (x) => x.ks - x.stlacene)
      von.push(r('obaly', sucetZ(d.riadky, (x) => (x.druh === 'obal' ? x.mnozstvo : 0)) === malo, { malo }))
    }
    const vek = usek.filter((x) => x.povel.co === 'vek' && x.odmietnute === null)
    if (zak.vek !== null) {
      const smel = zak.pas.some((v) => o.tovar.get(v.tovar)?.vek && maBytNaDoklade(zak, o).includes(v))
      von.push(r('vek', vek.length > 0 && vek.every((x) => x.povel.co === 'vek' && x.povel.ano === smel), { malo: smel ? 'predat' : 'nepredat' }))
    }
    const sposoby = new Set(zak.platby.flatMap((x) => ('schvalena' in x && !x.schvalena ? [] : [x.sposob])))
    const podal = zak.platby.reduce<Hotovost>((h, x) => (x.sposob === 'hotovost' ? pridajHotovost(h, x.podane) : h), {})
    const prijal = d.platby.reduce<Hotovost>((h, x) => pridajHotovost(h, x.prijate ?? {}), {})
    von.push(r('platba', d.platby.every((x) => sposoby.has(x.sposob)) && NOMINALY.every((n) => kusov(podal, n) === kusov(prijal, n))))
    if (d.vydavok > 0) {
      // Zásuvka pred vydaním sa z dokladu spätne nezistí, preto sa počet kusov porovná s tým, čo sa vydať dalo.
      const p = posudVydavok(d.vydavok, d.vydane, predVydanim(z, a, i, o))
      von.push(r('vydavok', p.rozdiel === 0, { malo: d.vydavok }))
      if (p.rozdiel === 0) von.push(r('vydavok_kusy', p.vysledok === 'spravny'))
    }
    return [...von, r('odmietnutia', usek.every((x) => x.odmietnute === null || NEVINNE.has(x.odmietnute)))]
  })
}
/** Zásuvka tesne pred výdavkom: prehrá sa záznam po vydanie `i`-teho dokladu. */
function predVydanim(z: ZadaniePokladne, a: O<'pokladna'>, i: number, o: Predajna): Hotovost {
  let [p, hotovo] = [zaciatok(z, o), 0]
  for (const x of a.zaznam) {
    if (hotovo === i && x.povel.co === 'vydavok' && x.odmietnute === null) break
    if (x.odmietnute !== null) continue
    p = odohraj(p, [x.povel], o, x.cas).pokladnica
    if (x.povel.co === 'dokonci') hotovo++
  }
  return p.zasuvka
}
/** Prihlásená pokladnica, s ktorou sa úloha pri pokladni začína. */
export function zaciatok(z: ZadaniePokladne, o: Predajna): Pokladnica {
  const p = otvorSmenu(novaPokladnica(z.papier), { pokladnik: z.pokladnik, kod: o.nastavenie.pokladnici[z.pokladnik]!, pociatok: z.pociatok }, o, z.cas)
  if (!p.ok) throw new Error(p.dovod)
  return p.hodnota
}

/** Ako má rad v regáli vyzerať: staré von, nové dozadu a všetko podľa dátumu. */
function vzorovyRegal(x: RegalUlohy, dnes: Cas, o: Predajna): { readonly kusy: readonly string[]; readonly vyradene: readonly string[] } {
  const { regal, vyradene } = vyrad(x.regal, x.sarze, o.tovar.get(x.regal.tovar)!, denZ(dnes))
  const von = doloz(regal, x.dolozit, 'dozadu')
  const kusy = von.ok ? von.hodnota.kusy : regal.kusy
  return { kusy: poradieVydaja(kusy.map((k) => x.sarze[k]!)).map((s) => s.id), vyradene }
}
const rovnakyRad = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && [...a].sort().every((x, i) => x === [...b].sort()[i])

const KONTROLA_SKLADU = { zle_miesto: 'miesto', drogeria_pri_potravinach: 'oddelenie_potravin', tazke_hore: 'tazke', surove_nad_hotovym: 'surove' } as const

function riadky(z: Zadanie, a: Odpoved, o: Predajna): RiadokListka[] {
  if (z.stanica !== a.stanica) return []
  const je = <S extends Zadanie['stanica'] & Odpoved['stanica']>(s: S): (readonly [Z<S>, O<S>]) | undefined => (z.stanica === s ? [z as Z<S>, a as O<S>] : undefined)
  const pok = je('pokladna')
  if (pok) return pokladna(pok[0], pok[1], o)
  const sm = je('smena')
  if (sm) {
    const [x, y] = sm
    const malo = hodnotaHotovosti(x.pokladnica.zasuvka)
    return [
      { kontrola: 'napocitane', dobre: hodnotaHotovosti(y.napocitane) === malo, malo },
      { kontrola: 'chybny_doklad', dobre: y.chybny === x.chybny, ...(x.chybny === null ? {} : { pri: x.chybny }) },
    ]
  }
  const pr = je('prijem')
  if (pr) {
    return posudDodavku(pr[0].dodavka, o).flatMap((p): RiadokListka[] => {
      const r = pr[1].rozhodnutia[p.tovar]
      const dobre = r !== undefined && p.spravne.includes(r.rozhodnutie)
      const chlad = p.chyby.some((c) => c === 'teplota' || c === 'po_datume')
      const zapisane = r?.mnozstvo ?? p.podlaListu
      return [
        { kontrola: chlad ? 'chladny_retazec' : 'rozhodnutie', dobre, pri: p.tovar, malo: p.spravne[0] },
        ...(dobre && r.rozhodnutie !== 'odmietnut' ? [{ kontrola: 'prijate_mnozstvo' as const, dobre: zapisane === p.prijat, pri: p.tovar, malo: p.prijat }] : []),
      ]
    })
  }
  const sk = je('sklad')
  if (sk) {
    const [x, y] = sk
    const chyby = posudUlozenie(y.ulozene, o)
    const sarze = new Map(x.vydaj.sarze.map((s) => [s.id, s]))
    return [
      ...x.kartony.flatMap(({ tovar }): RiadokListka[] => {
        if (!y.ulozene.some((u) => u.tovar === tovar)) return [{ kontrola: 'miesto', dobre: false, pri: tovar, malo: o.tovar.get(tovar)!.skladovanie }]
        const jeho = chyby.filter((c) => c.tovar === tovar)
        return jeho.length === 0 ? [{ kontrola: 'miesto', dobre: true, pri: tovar }] : jeho.map((c) => ({ kontrola: KONTROLA_SKLADU[c.chyba], dobre: false, pri: tovar, malo: o.tovar.get(tovar)!.skladovanie }))
      }),
      { kontrola: 'poradie_vydaja', dobre: rovnakyRad(y.poradie, [...sarze.keys()]) && jeVPoradi(y.poradie.map((s) => sarze.get(s)!)), pri: x.vydaj.tovar },
    ]
  }
  const vy = je('vykladanie')
  if (vy) {
    return vy[0].regaly.flatMap((x, i): RiadokListka[] => {
      const pri = x.regal.tovar
      const t = o.tovar.get(pri)!
      const y = vy[1].regaly[i] ?? { kusy: [], vyradene: [], vymenilCenovku: false }
      const ma = vzorovyRegal(x, vy[0].cas, o)
      const zla = posudCenovku(x.cenovka, cenovka(t)).length > 0
      return [
        { kontrola: 'vyradenie', dobre: !y.kusy.some((k) => x.sarze[k] && poDatume(t, x.sarze[k], denZ(vy[0].cas))) && rovnakyRad(y.vyradene, ma.vyradene), pri, malo: ma.vyradene.length },
        { kontrola: 'dolozenie', dobre: rovnakyRad(y.kusy.filter((k) => !ma.vyradene.includes(k)), ma.kusy), pri, malo: ma.kusy.length },
        { kontrola: 'poradie_v_regali', dobre: y.kusy.length > 0 && zastavene({ ...x.regal, kusy: y.kusy }, x.sarze).length === 0, pri },
        { kontrola: 'cenovka', dobre: y.vymenilCenovku === zla, pri, malo: t.cena },
      ]
    })
  }
  const ce = je('ceny')
  if (ce) {
    return ce[0].priklady.map((p: PrikladCeny, i) => {
      const malo = vysledokPrikladu(p, o)
      return { kontrola: 'priklad', dobre: ce[1].vysledky[i] === malo, pri: p.tovar, malo }
    })
  }
  const ob = je('objednavka')
  if (ob) {
    return ob[0].riadky.map(({ tovar, podklad }, i) => {
      const mnozstvo = ob[1].mnozstva[i]
      return { kontrola: 'objednavka', dobre: mnozstvo !== undefined && posudObjednavku(podklad, mnozstvo).vysledok === 'dobre', pri: tovar, malo: navrhObjednavky(podklad).mnozstvo }
    })
  }
  const inv = je('inventura')
  if (inv) {
    const [x, y] = inv
    const je_ = skutocnyStav(x.zasoby)
    return [
      ...Object.entries(je_).map(([pri, malo]): RiadokListka => ({ kontrola: 'spocitane', dobre: y.napocitane[pri] === malo, pri, malo })),
      ...porovnaj(x.zasoby, je_, o).filter((r) => r.rozdiel !== 0).map(({ tovar }): RiadokListka => {
        const pravda = skutocnePriciny(x.zasoby, tovar)
        return { kontrola: 'pricina', dobre: pravda.includes(y.priciny[tovar]!), pri: tovar, malo: pravda[0]! }
      }),
    ]
  }
  const zk = je('zakaznik')
  if (zk) {
    return zk[0].situacie.flatMap((s, i): RiadokListka[] => {
      const [urobil, zle] = [zk[1].kroky[i] ?? [], new Set(s.zle)]
      const poradie = urobil.map((k) => s.postup.indexOf(k)).filter((k) => k >= 0)
      return [
        ...s.postup.map((pri): RiadokListka => ({ kontrola: 'krok', dobre: urobil.includes(pri), pri, zakaznik: i + 1 })),
        ...urobil.filter((k) => zle.has(k)).map((pri): RiadokListka => ({ kontrola: 'zly_krok', dobre: false, pri, zakaznik: i + 1 })),
        ...(poradie.length > 1 ? [{ kontrola: 'poradie_krokov' as const, dobre: poradie.every((k, j) => j === 0 || k > poradie[j - 1]!), pri: s.id, zakaznik: i + 1 }] : []),
      ]
    })
  }
  const hy = je('hygiena')
  if (hy) {
    const [x, y] = hy
    return [
      ...x.nebezpecenstva.map((pri): RiadokListka => ({ kontrola: 'nebezpecenstvo', dobre: y.najdene.includes(pri), pri })),
      ...y.najdene.filter((n) => !x.nebezpecenstva.includes(n)).map((pri): RiadokListka => ({ kontrola: 'plany_poplach', dobre: false, pri })),
      ...x.merania.flatMap((m, i): RiadokListka[] => {
        const [zle, oznacil] = [m.teplota > m.do || m.teplota < m.od, y.merania.includes(i)]
        return zle || oznacil ? [{ kontrola: 'teplota', dobre: zle === oznacil, pri: m.zariadenie, malo: m.do }] : []
      }),
    ]
  }
  const cs = je('cela_smena')!
  return [...pokladna(cs[0].pokladna, cs[1].pokladna, o), ...cs[0].udalosti.flatMap((u, i) => {
    const odpoved = cs[1].udalosti[i]
    return odpoved ? riadky(u.zadanie, odpoved, o) : []
  })]
}

/** Spočíta lístok po činnostiach. */
export const spocitajListok = (listok: readonly RiadokListka[]): Hodnotenie => ({
  listok,
  cinnosti: Object.fromEntries(CINNOSTI.map((c) => {
    const jeho = listok.filter((r) => KONTROLY[r.kontrola] === c)
    return [c, jeho.length === 0 ? null : { spravne: jeho.filter((r) => r.dobre).length, spolu: jeho.length }]
  })) as unknown as Hodnotenie['cinnosti'],
})
export function ohodnot(z: Zadanie, a: Odpoved, o: Predajna): Hodnotenie {
  const cas: RiadokListka[] = z.limit !== null && a.trvanie !== undefined ? [{ kontrola: 'cas', dobre: a.trvanie <= z.limit, malo: z.limit }] : []
  return spocitajListok([...riadky(z, a, o), ...cas])
}

// ── Vzorové riešenie ──

/** Odpoveď bez chyby: je z nej ukážka pred úlohou a skúška, že sa každé zadanie dá splniť. */
export function vzorovaOdpoved(z: Zadanie, o: Predajna): Odpoved {
  switch (z.stanica) {
    case 'pokladna': {
      let [p, drobne]: [Pokladnica, Hotovost | null] = [zaciatok(z, o), z.drobne]
      const zaznam: Zaznam[] = []
      z.zakaznici.forEach((zak: Zakaznik) => {
        const v = obsluz(p, zak, o, drobne, z.cas)
        zaznam.push(...odohraj(p, v.povely, o, z.cas).zaznam)
        ;[p, drobne] = [v.pokladnica, v.drobne]
      })
      return { stanica: 'pokladna', pokladnica: p, zaznam }
    }
    case 'smena': return { stanica: 'smena', napocitane: z.pokladnica.zasuvka, chybny: z.chybny }
    case 'prijem': return { stanica: 'prijem', rozhodnutia: Object.fromEntries(posudDodavku(z.dodavka, o).map((p) => [p.tovar, { rozhodnutie: p.spravne[0], mnozstvo: p.spravne[0] === 'odmietnut' ? 0 : p.prijat }])) }
    case 'sklad': return { stanica: 'sklad', ulozene: vzoroveUlozenie(z.kartony.map((k) => o.tovar.get(k.tovar)!)), poradie: poradieVydaja(z.vydaj.sarze).map((s) => s.id) }
    case 'vykladanie': return { stanica: 'vykladanie', regaly: z.regaly.map((x) => ({ ...vzorovyRegal(x, z.cas, o), vymenilCenovku: posudCenovku(x.cenovka, cenovka(o.tovar.get(x.regal.tovar)!)).length > 0 })) }
    case 'ceny': return { stanica: 'ceny', vysledky: z.priklady.map((p) => vysledokPrikladu(p, o)) }
    case 'objednavka': return { stanica: 'objednavka', mnozstva: z.riadky.map((r) => navrhObjednavky(r.podklad).mnozstvo) }
    case 'inventura': {
      const napocitane = skutocnyStav(z.zasoby)
      const rozdiely = porovnaj(z.zasoby, napocitane, o)
      // Len z toho, čo vidí aj žiak: najpravdepodobnejšia príčina, a keď nie je žiadna stopa, krádež.
      const priciny = rozdiely.filter((r) => r.rozdiel !== 0).map((r): [string, Pricina] => {
        const prva = pravdepodobnePriciny(z.zasoby, rozdiely, r.tovar, z as Papiere, o, denZ(z.cas))[0]!
        return [r.tovar, prva.sila === 1 ? 'kradez' : prva.pricina]
      })
      return { stanica: 'inventura', napocitane, priciny: Object.fromEntries(priciny) }
    }
    case 'zakaznik': return { stanica: 'zakaznik', kroky: z.situacie.map((s) => s.postup) }
    case 'hygiena': return { stanica: 'hygiena', najdene: z.nebezpecenstva, merania: z.merania.flatMap((m, i) => (m.teplota > m.do || m.teplota < m.od ? [i] : [])) }
    case 'cela_smena': return { stanica: 'cela_smena', pokladna: vzorovaOdpoved(z.pokladna, o) as O<'pokladna'>, udalosti: z.udalosti.map((u) => vzorovaOdpoved(u.zadanie, o)) }
  }
}
/** Koľko sekúnd od prvého po posledný povel; pre rýchlosť pri pokladni. */
export const trvanieZaznamu = (zaznam: readonly Zaznam[]): number => (zaznam.length === 0 ? 0 : sekundMedzi(zaznam[0]!.cas, zaznam.at(-1)!.cas))
