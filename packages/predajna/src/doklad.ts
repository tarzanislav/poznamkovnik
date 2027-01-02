// SPDX-License-Identifier: MPL-2.0
// Pokladnica ako automat: stav je obyčajný objekt (dá sa uložiť), povel ho zmení alebo vráti dôvod, prečo sa to teraz nedá.
// Postup je ako v predajni: položky, medzisúčet, platba, výdavok, doklad a zatvorená zásuvka (0032).

import { rozpisDph, type RiadokDph } from './dph'
import { type Hotovost, hodnotaHotovosti, odoberHotovost, platnaHotovost, pridajHotovost, zaokruhliHotovost } from './peniaze'
import { daSaPredat, najdiKod, type Predajna, zalohaZa } from './predajna'
import { type Obal, sumaZa, type Tovar } from './tovar'
import { ano, type Cas, denZ, nie, type Odmietnutie, podiel, rozdel, sucetZ, type Dovod, type Vysledok } from './zaklad'

export const SPOSOBY = ['hotovost', 'karta', 'qr', 'poukaz'] as const
export type Sposob = (typeof SPOSOBY)[number]
export type Zlava = { readonly percent: number } | { readonly centy: number }

/** Riadok rozrobeného nákupu. Riadky sa nemažú, len stornujú, aby bolo na obrazovke vidno, čo sa stalo. */
export interface Polozka {
  /** Číslo riadka od 1, v celom nákupe stále. */
  readonly riadok: number
  /** `obal`: prázdny obal, za ktorý sa vracia záloha; `tovar` je potom druh obalu. */
  readonly druh: 'tovar' | 'obal'
  readonly tovar: string
  /** Kusy, pri váženom tovare gramy. */
  readonly mnozstvo: number
  readonly vaha: boolean
  readonly cena: number
  readonly dph: number
  readonly obal: Obal | null
  /** Účtovaná záloha za kus; 0 pri tovare s obalom znamená, že na ňu pokladník ešte nemyslel. */
  readonly zaloha: number
  readonly zlava: Zlava | null
  readonly storno: boolean
}
export interface Platba {
  readonly sposob: Sposob
  /** Koľko z nákupu (už po zaokrúhlení) platba uhradila; pri vrátení je záporná. */
  readonly suma: number
  readonly zaokruhlenie: number
  /** Čo zákazník v hotovosti podal. */
  readonly prijate?: Hotovost
  /** Časť poukazu, ktorá zostala nevyužitá. */
  readonly prepadlo?: number
}
export interface Nakup {
  readonly polozky: readonly Polozka[]
  readonly zlava: Zlava | null
  /** Najvyššia veková hranica, ktorú pokladník pri tomto nákupe overil (16 alebo 18). */
  readonly vek: 0 | 16 | 18
  readonly cakaVek: Polozka | null
  /** Od prvého medzisúčtu chce každé storno kartu vedúceho. */
  readonly poMedzisucte: boolean
  readonly platby: readonly Platba[]
  readonly zamietnute: number
  readonly vydavok: number
  readonly vydane: Hotovost | null
  readonly vratenie: { readonly povodny: string; readonly riadky: readonly RiadokDokladu[] } | null
}
export const PRAZDNY: Nakup = {
  polozky: [], zlava: null, vek: 0, cakaVek: null, poMedzisucte: false, platby: [], zamietnute: 0, vydavok: 0, vydane: null, vratenie: null,
}

export interface RiadokDokladu extends Pick<Polozka, 'riadok' | 'druh' | 'tovar' | 'mnozstvo' | 'vaha' | 'cena' | 'dph' | 'obal'> {
  /** Pred zľavou. */
  readonly suma: number
  /** Zľava na riadok aj jeho diel zo zľavy na celý nákup. */
  readonly zlava: number
  readonly spolu: number
  /** Záloha za obaly v tomto riadku. */
  readonly zaloha: number
}
export interface Sucet {
  readonly riadky: readonly RiadokDokladu[]
  readonly kusov: number
  readonly zlavy: number
  readonly zalohy: number
  readonly vrateneObaly: number
  /** Presná suma bez zaokrúhlenia. */
  readonly spolu: number
  readonly dph: readonly RiadokDph[]
}
export interface Doklad extends Sucet {
  readonly druh: 'predaj' | 'vratenie'
  readonly cislo: string
  readonly cas: Cas
  readonly pokladnik: string
  readonly platby: readonly Platba[]
  readonly zaokruhlenie: number
  readonly prijate: number
  /** Koľko mal zákazník dostať späť. */
  readonly vydavok: number
  /** Čo pokladník naozaj vydal; rozdiel sa ukáže pri uzávierke. */
  readonly vydane: Hotovost
  readonly povodny: string | null
}

export type StavPokladnice = 'zatvorena' | 'nakup' | 'vek' | 'medzisucet' | 'vydavok' | 'hotovo' | 'zamknuta'
export interface PohybHotovosti {
  readonly cas: Cas
  readonly druh: 'vklad' | 'odvod'
  readonly hotovost: Hotovost
}
export interface Smena {
  readonly pokladnik: string
  readonly od: Cas
  readonly pociatok: Hotovost
  readonly pohyby: readonly PohybHotovosti[]
  /** Koľko celých nákupov sa zrušilo. */
  readonly stornovanych: number
}
export interface Pokladnica {
  readonly stav: StavPokladnice
  /** Kam sa vrátiť po odomknutí. */
  readonly predZamknutim: StavPokladnice
  readonly smena: Smena | null
  readonly nakup: Nakup
  readonly odlozene: readonly { readonly cislo: number; readonly nakup: Nakup }[]
  readonly doklady: readonly Doklad[]
  /** Doklady predošlej smeny, aby sa podľa nich dal tovar vrátiť aj na druhý deň. */
  readonly predosle: readonly Doklad[]
  readonly poradie: number
  /** Čo v zásuvke naozaj je. */
  readonly zasuvka: Hotovost
  /** Na koľko dokladov ešte stačí papier. */
  readonly papier: number
}
export const KOTUC_PAPIERA = 200
export const novaPokladnica = (papier = KOTUC_PAPIERA): Pokladnica =>
  ({ stav: 'zatvorena', predZamknutim: 'zatvorena', smena: null, nakup: PRAZDNY, odlozene: [], doklady: [], predosle: [], poradie: 1, zasuvka: {}, papier })

/** `veduci: true` znamená, že vedúci priložil svoju kartu. */
export type Povel =
  | { readonly co: 'kod'; readonly kod: string; readonly ks?: number; readonly rucne?: true }
  | { readonly co: 'tovar'; readonly id: string; readonly mnozstvo?: number }
  | { readonly co: 'plu'; readonly plu: number; readonly mnozstvo?: number }
  | { readonly co: 'obal'; readonly druh: Obal; readonly ks: number }
  | { readonly co: 'mnozstvo'; readonly riadok: number; readonly ks: number }
  | { readonly co: 'zaloha'; readonly riadok: number }
  | { readonly co: 'vek'; readonly ano: boolean }
  | { readonly co: 'zlava_polozky'; readonly riadok: number; readonly zlava: Zlava | null; readonly veduci?: true }
  | { readonly co: 'zlava_nakupu'; readonly zlava: Zlava | null; readonly veduci?: true }
  | { readonly co: 'storno_poslednej'; readonly veduci?: true }
  | { readonly co: 'storno_polozky'; readonly riadok: number; readonly mnozstvo?: number; readonly veduci?: true }
  | { readonly co: 'storno_nakupu'; readonly veduci?: true }
  | { readonly co: 'odloz' }
  | { readonly co: 'vyvolaj'; readonly cislo: number }
  | { readonly co: 'medzisucet' }
  | { readonly co: 'spat' }
  | { readonly co: 'hotovost'; readonly prijate: Hotovost }
  | { readonly co: 'karta' | 'qr'; readonly suma?: number; readonly schvalena: boolean }
  | { readonly co: 'poukaz'; readonly hodnota: number }
  | { readonly co: 'zrus_platby'; readonly veduci?: true }
  | { readonly co: 'vydavok'; readonly vydane: Hotovost }
  | { readonly co: 'dokonci' }
  | { readonly co: 'vratenie'; readonly doklad: string; readonly polozky: readonly { readonly riadok: number; readonly mnozstvo: number }[]; readonly sposob: 'hotovost' | 'karta'; readonly veduci?: true }
  | { readonly co: 'vklad' | 'odvod'; readonly hotovost: Hotovost }
  | { readonly co: 'papier' }
  | { readonly co: 'zamkni' }
  | { readonly co: 'odomkni'; readonly kod: string }

const KDE: { readonly [C in Povel['co']]: readonly StavPokladnice[] } = {
  kod: ['nakup'], tovar: ['nakup'], plu: ['nakup'], obal: ['nakup'], mnozstvo: ['nakup'], zaloha: ['nakup', 'medzisucet'], vek: ['vek'],
  zlava_polozky: ['nakup', 'medzisucet'], zlava_nakupu: ['nakup', 'medzisucet'],
  storno_poslednej: ['nakup', 'medzisucet'], storno_polozky: ['nakup', 'medzisucet'], storno_nakupu: ['nakup', 'medzisucet'],
  odloz: ['nakup'], vyvolaj: ['nakup'], medzisucet: ['nakup'], spat: ['medzisucet'],
  hotovost: ['medzisucet'], karta: ['medzisucet'], qr: ['medzisucet'], poukaz: ['medzisucet'], zrus_platby: ['medzisucet', 'vydavok'],
  vydavok: ['vydavok'], dokonci: ['hotovo'], vratenie: ['nakup'], vklad: ['nakup', 'medzisucet', 'vydavok'], odvod: ['nakup'],
  papier: ['nakup', 'vek', 'medzisucet', 'vydavok', 'hotovo'], zamkni: ['nakup', 'vek', 'medzisucet', 'vydavok', 'hotovo'], odomkni: ['zamknuta'],
}
const PRECO_NIE: { readonly [S in StavPokladnice]: Dovod } = {
  zatvorena: 'nie_je_smena', zamknuta: 'zamknuta', vek: 'najprv_vek', medzisucet: 'po_medzisucte', vydavok: 'caka_vydavok', hotovo: 'caka_doklad', nakup: 'najprv_medzisucet',
}
/** Povely, ktoré sa v danom stave dajú; obrazovka podľa toho zosvetlí klávesy. */
export const daSa = (p: Pokladnica, co: Povel['co']): boolean => KDE[co].includes(p.stav)

// ── Súčty ──

const velkostZlavy = (z: Zlava | null, zo: number): number => (z === null ? 0 : 'percent' in z ? podiel(zo * z.percent, 100) : Math.min(z.centy, zo))
const platne = (n: Nakup): readonly Polozka[] => n.polozky.filter((x) => !x.storno)

function riadkyNakupu(n: Nakup): readonly RiadokDokladu[] {
  if (n.vratenie) return n.vratenie.riadky
  const holeRiadky = platne(n).map((x) => {
    const suma = x.vaha ? sumaZa({ predaj: 'vaha', cena: x.cena }, x.mnozstvo) : x.cena * x.mnozstvo
    return { x, suma, zlava: velkostZlavy(x.zlava, suma) }
  })
  const zaklady = holeRiadky.map((r) => (r.x.druh === 'tovar' ? r.suma - r.zlava : 0))
  // Zľava na nákup sa rozpočíta do riadkov, aby aj rozpis DPH sedel so sumou.
  const diely = rozdel(velkostZlavy(n.zlava, sucetZ(zaklady, (z) => z)), zaklady)
  return holeRiadky.map(({ x, suma, zlava }, i) => {
    const { riadok, druh, tovar, mnozstvo, vaha, cena, dph, obal } = x
    return { riadok, druh, tovar, mnozstvo, vaha, cena, dph, obal, suma, zlava: zlava + diely[i]!, spolu: suma - zlava - diely[i]!, zaloha: x.zaloha * (vaha ? 0 : mnozstvo) }
  })
}
export function scitaj(n: Nakup): Sucet {
  const riadky = riadkyNakupu(n)
  const tovar = riadky.filter((r) => r.druh === 'tovar')
  return {
    riadky,
    kusov: sucetZ(tovar, (r) => (r.vaha ? Math.sign(r.mnozstvo) : r.mnozstvo)),
    zlavy: sucetZ(tovar, (r) => r.zlava),
    zalohy: sucetZ(tovar, (r) => r.zaloha),
    vrateneObaly: -sucetZ(riadky, (r) => (r.druh === 'obal' ? r.spolu : 0)) || 0,
    spolu: sucetZ(riadky, (r) => r.spolu + r.zaloha),
    dph: rozpisDph(riadky.flatMap((r) => [{ suma: r.spolu, sadzba: r.dph }, ...(r.zaloha === 0 ? [] : [{ suma: r.zaloha, sadzba: 0 }])])),
  }
}
/** Koľko ešte treba uhradiť, na cent presne; záporné = vrátiť zákazníkovi. */
export const zostava = (n: Nakup): number => scitaj(n).spolu - sucetZ(n.platby, (x) => x.suma - x.zaokruhlenie)
/** To isté v hotovosti. */
export const zostavaHotovost = (n: Nakup, o: Predajna): number => zaokruhliHotovost(zostava(n), o.krokHotovosti)
export const jePrazdny = (n: Nakup): boolean => platne(n).length === 0 && !n.cakaVek && !n.vratenie
/** Riadky s obalom, za ktorý ešte nie je účtovaná záloha. */
export const bezZalohy = (n: Nakup): readonly Polozka[] => platne(n).filter((x) => x.druh === 'tovar' && x.obal !== null && x.zaloha === 0)

// ── Automat ──

export const KUSOV_NAJVIAC = 999
export const GRAMOV_NAJVIAC = 99_999
const celeOd1 = (n: number, najviac: number): boolean => Number.isSafeInteger(n) && n >= 1 && n <= najviac
const sNakupom = (p: Pokladnica, zmena: Partial<Nakup>, stav: StavPokladnice = p.stav): Vysledok<Pokladnica> => ano({ ...p, stav, nakup: { ...p.nakup, ...zmena } })
const zmenRiadok = (n: Nakup, riadok: number, f: (x: Polozka) => Polozka): readonly Polozka[] => n.polozky.map((x) => (x.riadok === riadok ? f(x) : x))

function najdiRiadok(n: Nakup, riadok: number): Vysledok<Polozka> {
  const x = n.polozky[riadok - 1]
  return x ? (x.storno ? nie('riadok_stornovany') : ano(x)) : nie('neznamy_riadok')
}

function pridajTovar(p: Pokladnica, o: Predajna, t: Tovar, mnozstvo: number | undefined): Vysledok<Pokladnica> {
  const vaha = t.predaj === 'vaha'
  if (vaha && !mnozstvo) return nie('prazdna_vaha')
  const kolko = mnozstvo ?? 1
  if (!celeOd1(kolko, vaha ? GRAMOV_NAJVIAC : KUSOV_NAJVIAC)) return nie('zle_mnozstvo')
  const smie = daSaPredat(o, t)
  if (!smie.ok) return smie
  const zaloha = t.zaloha && o.nastavenie.zalohy === 'samy' ? zalohaZa(o, t.zaloha) : ano(0)
  const x: Polozka = {
    riadok: p.nakup.polozky.length + 1, druh: 'tovar', tovar: t.id, mnozstvo: kolko, vaha, cena: t.cena, dph: t.dph,
    obal: t.zaloha ?? null, zaloha: zaloha.ok ? zaloha.hodnota : 0, zlava: null, storno: false,
  }
  return t.vek && p.nakup.vek < t.vek ? sNakupom(p, { cakaVek: x }, 'vek') : sNakupom(p, { polozky: [...p.nakup.polozky, x] })
}

function skontrolujZlavu(z: Zlava | null, zo: number, o: Predajna, veduci: boolean): Odmietnutie | undefined {
  if (z === null) return undefined
  const plati = 'percent' in z ? celeOd1(z.percent, 100) : celeOd1(z.centy, zo)
  if (!plati) return nie('zla_zlava')
  const hranica = o.nastavenie.zlavaBezVeduceho
  const privela = 'percent' in z ? z.percent > hranica : z.centy * 100 > zo * hranica
  return privela && !veduci ? nie('treba_veduceho') : undefined
}

function stornuj(p: Pokladnica, x: Polozka, mnozstvo: number | undefined, veduci: boolean): Vysledok<Pokladnica> {
  if (p.nakup.platby.length > 0) return nie('uz_platene')
  if (p.nakup.poMedzisucte && !veduci) return nie('treba_veduceho')
  const kolko = mnozstvo ?? x.mnozstvo
  if (!celeOd1(kolko, x.mnozstvo) || (x.vaha && kolko !== x.mnozstvo)) return nie('zle_mnozstvo')
  const polozky = kolko === x.mnozstvo
    ? zmenRiadok(p.nakup, x.riadok, (y) => ({ ...y, storno: true }))
    : [...zmenRiadok(p.nakup, x.riadok, (y) => ({ ...y, mnozstvo: y.mnozstvo - kolko })), { ...x, riadok: p.nakup.polozky.length + 1, mnozstvo: kolko, storno: true }]
  // Po storne sa zákazníkovi povie nová suma, preto sa z medzisúčtu ide späť k položkám.
  return sNakupom(p, { polozky }, 'nakup')
}

function zaplat(p: Pokladnica, platba: Platba, vydavok = 0): Vysledok<Pokladnica> {
  const nakup = { ...p.nakup, platby: [...p.nakup.platby, platba], vydavok }
  const zasuvka = platba.prijate ? pridajHotovost(p.zasuvka, platba.prijate) : p.zasuvka
  return ano({ ...p, nakup, zasuvka, stav: zostava(nakup) !== 0 ? 'medzisucet' : vydavok > 0 ? 'vydavok' : 'hotovo' })
}

function platHotovostou(p: Pokladnica, o: Predajna, prijate: Hotovost): Vysledok<Pokladnica> {
  if (!platnaHotovost(prijate)) return nie('zla_suma')
  const [presne, treba, dal] = [zostava(p.nakup), zostavaHotovost(p.nakup, o), hodnotaHotovosti(prijate)]
  // Zákazník len vrátil obaly: nič nepodáva, dostane peniaze on.
  if (presne < 0 ? dal !== 0 : dal === 0) return nie('zla_suma')
  if (dal >= treba) return zaplat(p, { sposob: 'hotovost', suma: treba, zaokruhlenie: treba - presne, prijate }, dal - treba)
  // Zvyšok doplatí inak, preto časť v hotovosti musí byť sama zaokrúhlená.
  return dal % o.krokHotovosti === 0 ? zaplat(p, { sposob: 'hotovost', suma: dal, zaokruhlenie: 0, prijate }) : nie('hotovost_na_5')
}

const vsetkyDoklady = (p: Pokladnica): readonly Doklad[] => [...p.predosle, ...p.doklady]
/** Koľko sa z riadka dokladu už vrátilo. */
export const uzVratene = (p: Pokladnica, cislo: string, riadok: number): number =>
  -sucetZ(vsetkyDoklady(p).filter((d) => d.povodny === cislo), (d) => sucetZ(d.riadky, (r) => (r.riadok === riadok ? r.mnozstvo : 0))) || 0

function vrat(p: Pokladnica, o: Predajna, v: Extract<Povel, { co: 'vratenie' }>): Vysledok<Pokladnica> {
  if (!jePrazdny(p.nakup)) return nie('rozrobeny_nakup')
  if (!v.veduci) return nie('treba_veduceho')
  const d = vsetkyDoklady(p).find((x) => x.cislo === v.doklad && x.druh === 'predaj')
  if (!d) return nie('neznamy_doklad')
  if (v.polozky.length === 0 || new Set(v.polozky.map((x) => x.riadok)).size !== v.polozky.length) return nie('zle_mnozstvo')
  const riadky: RiadokDokladu[] = []
  for (const { riadok, mnozstvo } of v.polozky) {
    const r = d.riadky.find((x) => x.riadok === riadok && x.druh === 'tovar')
    if (!r) return nie('neznamy_riadok')
    if (!celeOd1(mnozstvo, r.mnozstvo)) return nie('zle_mnozstvo')
    const pred = uzVratene(p, d.cislo, riadok)
    if (pred + mnozstvo > r.mnozstvo) return nie('uz_vratene')
    // Diel sa počíta z toho, čo už bolo vrátené, takže všetky vrátenia spolu dajú presne zaplatenú sumu.
    const diel = (celok: number): number => podiel(celok * pred, r.mnozstvo) - podiel(celok * (pred + mnozstvo), r.mnozstvo) || 0
    const [spolu, zlava] = [diel(r.spolu), diel(r.zlava)]
    riadky.push({ ...r, mnozstvo: -mnozstvo, suma: spolu + zlava, zlava, spolu, zaloha: diel(r.zaloha) })
  }
  const nakup: Nakup = { ...PRAZDNY, vratenie: { povodny: d.cislo, riadky } }
  const presne = scitaj(nakup).spolu
  const suma = v.sposob === 'hotovost' ? zaokruhliHotovost(presne, o.krokHotovosti) : presne
  return zaplat({ ...p, nakup }, { sposob: v.sposob, suma, zaokruhlenie: suma - presne }, v.sposob === 'hotovost' ? -suma || 0 : 0)
}

/** Číslo dokladu: deň a poradie v ňom, aby sa dal doklad nájsť aj na druhý deň. */
const cisloDokladu = (p: Pokladnica, cas: Cas): string => `${denZ(cas).replaceAll('-', '')}-${String(p.poradie).padStart(4, '0')}`

function vydajDoklad(p: Pokladnica, cas: Cas): Vysledok<Pokladnica> {
  if (p.papier < 1) return nie('dosiel_papier')
  const n = p.nakup
  const doklad: Doklad = {
    ...scitaj(n), druh: n.vratenie ? 'vratenie' : 'predaj', cislo: cisloDokladu(p, cas), cas, pokladnik: p.smena!.pokladnik, platby: n.platby,
    zaokruhlenie: sucetZ(n.platby, (x) => x.zaokruhlenie), prijate: sucetZ(n.platby, (x) => hodnotaHotovosti(x.prijate ?? {})),
    vydavok: n.vydavok, vydane: n.vydane ?? {}, povodny: n.vratenie?.povodny ?? null,
  }
  return ano({ ...p, stav: 'nakup', nakup: PRAZDNY, doklady: [...p.doklady, doklad], poradie: p.poradie + 1, papier: p.papier - 1 })
}

/** Jeden povel. Keď sa nedá, stav ostáva, aký bol, a výsledok povie prečo. */
export function krok(p: Pokladnica, povel: Povel, o: Predajna, cas: Cas): Vysledok<Pokladnica> {
  if (!daSa(p, povel.co)) return nie(povel.co === 'vek' && p.stav === 'nakup' ? 'nic_na_overenie' : PRECO_NIE[p.stav])
  const n = p.nakup
  switch (povel.co) {
    case 'kod': {
      const k = najdiKod(o, povel.kod)
      if (!k.ok) return k
      const { tovar, gramy } = k.hodnota
      return gramy !== undefined && povel.ks !== undefined ? nie('len_kusy') : pridajTovar(p, o, tovar, gramy ?? povel.ks)
    }
    case 'tovar':
    case 'plu': {
      const t = povel.co === 'tovar' ? o.tovar.get(povel.id) : o.podlaPlu.get(povel.plu)
      return t ? pridajTovar(p, o, t, povel.mnozstvo) : nie('neznamy_tovar')
    }
    case 'obal': {
      if (!celeOd1(povel.ks, KUSOV_NAJVIAC)) return nie('zle_mnozstvo')
      const z = zalohaZa(o, povel.druh)
      if (!z.ok) return z
      const x: Polozka = { riadok: n.polozky.length + 1, druh: 'obal', tovar: povel.druh, mnozstvo: povel.ks, vaha: false, cena: -z.hodnota, dph: 0, obal: null, zaloha: 0, zlava: null, storno: false }
      return sNakupom(p, { polozky: [...n.polozky, x] })
    }
    case 'mnozstvo': {
      const x = najdiRiadok(n, povel.riadok)
      if (!x.ok) return x
      if (x.hodnota.vaha) return nie('len_kusy')
      if (!celeOd1(povel.ks, KUSOV_NAJVIAC)) return nie('zle_mnozstvo')
      // Ubrať sa dá len stornom, aby po tom ostala stopa.
      return povel.ks < x.hodnota.mnozstvo ? nie('len_storno') : sNakupom(p, { polozky: zmenRiadok(n, povel.riadok, (y) => ({ ...y, mnozstvo: povel.ks })) })
    }
    case 'zaloha': {
      const x = najdiRiadok(n, povel.riadok)
      if (!x.ok) return x
      if (n.platby.length > 0) return nie('uz_platene')
      if (x.hodnota.obal === null || x.hodnota.zaloha !== 0) return nie('nema_zalohu')
      const z = zalohaZa(o, x.hodnota.obal)
      return z.ok ? sNakupom(p, { polozky: zmenRiadok(n, povel.riadok, (y) => ({ ...y, zaloha: z.hodnota })) }) : z
    }
    case 'vek': {
      const caka = n.cakaVek!
      if (!povel.ano) return sNakupom(p, { cakaVek: null }, 'nakup')
      return sNakupom(p, { cakaVek: null, vek: o.tovar.get(caka.tovar)?.vek ?? n.vek, polozky: [...n.polozky, caka] }, 'nakup')
    }
    case 'zlava_polozky': {
      const x = najdiRiadok(n, povel.riadok)
      if (!x.ok) return x
      if (n.platby.length > 0) return nie('uz_platene')
      if (x.hodnota.druh === 'obal') return nie('zla_zlava')
      const zle = skontrolujZlavu(povel.zlava, x.hodnota.vaha ? sumaZa({ predaj: 'vaha', cena: x.hodnota.cena }, x.hodnota.mnozstvo) : x.hodnota.cena * x.hodnota.mnozstvo, o, povel.veduci ?? false)
      return zle ?? sNakupom(p, { polozky: zmenRiadok(n, povel.riadok, (y) => ({ ...y, zlava: povel.zlava })) })
    }
    case 'zlava_nakupu': {
      if (jePrazdny(n)) return nie('prazdny_nakup')
      if (n.platby.length > 0) return nie('uz_platene')
      const zo = sucetZ(scitaj({ ...n, zlava: null }).riadky, (r) => (r.druh === 'tovar' ? r.spolu : 0))
      return skontrolujZlavu(povel.zlava, zo, o, povel.veduci ?? false) ?? sNakupom(p, { zlava: povel.zlava })
    }
    case 'storno_poslednej': {
      const x = platne(n).at(-1)
      return x ? stornuj(p, x, undefined, povel.veduci ?? false) : nie('prazdny_nakup')
    }
    case 'storno_polozky': {
      const x = najdiRiadok(n, povel.riadok)
      return x.ok ? stornuj(p, x.hodnota, povel.mnozstvo, povel.veduci ?? false) : x
    }
    case 'storno_nakupu': {
      if (n.polozky.length === 0) return nie('prazdny_nakup')
      if (n.platby.length > 0) return nie('uz_platene')
      if (n.poMedzisucte && !povel.veduci) return nie('treba_veduceho')
      return ano({ ...p, stav: 'nakup', nakup: PRAZDNY, smena: { ...p.smena!, stornovanych: p.smena!.stornovanych + 1 } })
    }
    case 'odloz': {
      if (jePrazdny(n)) return nie('prazdny_nakup')
      const cislo = Math.max(0, ...p.odlozene.map((x) => x.cislo)) + 1
      return ano({ ...p, nakup: PRAZDNY, odlozene: [...p.odlozene, { cislo, nakup: n }] })
    }
    case 'vyvolaj': {
      if (!jePrazdny(n)) return nie('rozrobeny_nakup')
      const x = p.odlozene.find((y) => y.cislo === povel.cislo)
      return x ? ano({ ...p, nakup: x.nakup, odlozene: p.odlozene.filter((y) => y !== x) }) : nie('neznamy_doklad')
    }
    case 'medzisucet':
      if (jePrazdny(n)) return nie('prazdny_nakup')
      // Nákup za nulu (celá zľava, rovnaká záloha) netreba platiť, stačí doklad.
      return sNakupom(p, { poMedzisucte: true }, scitaj(n).spolu === 0 ? 'hotovo' : 'medzisucet')
    case 'spat':
      return n.platby.length > 0 ? nie('uz_platene') : sNakupom(p, {}, 'nakup')
    case 'hotovost':
      return platHotovostou(p, o, povel.prijate)
    case 'karta':
    case 'qr': {
      const treba = zostava(n)
      if (treba <= 0) return nie('len_hotovost')
      const suma = povel.suma ?? treba
      if (!celeOd1(suma, treba)) return nie('zla_suma')
      return povel.schvalena ? zaplat(p, { sposob: povel.co, suma, zaokruhlenie: 0 }) : sNakupom(p, { zamietnute: n.zamietnute + 1 })
    }
    case 'poukaz': {
      const treba = zostava(n)
      if (treba <= 0) return nie('len_hotovost')
      if (!celeOd1(povel.hodnota, 1_000_000)) return nie('zla_suma')
      const suma = Math.min(povel.hodnota, treba)
      return zaplat(p, { sposob: 'poukaz', suma, zaokruhlenie: 0, ...(povel.hodnota > suma ? { prepadlo: povel.hodnota - suma } : {}) })
    }
    case 'zrus_platby': {
      if (n.platby.length === 0) return nie('nie_je_platba')
      if (!povel.veduci) return nie('treba_veduceho')
      const zasuvka = odoberHotovost(p.zasuvka, n.platby.reduce<Hotovost>((h, x) => pridajHotovost(h, x.prijate ?? {}), {}))
      if (!zasuvka.ok) return zasuvka
      return n.vratenie ? ano({ ...p, stav: 'nakup', nakup: PRAZDNY }) : ano({ ...p, stav: 'medzisucet', zasuvka: zasuvka.hodnota, nakup: { ...n, platby: [], vydavok: 0 } })
    }
    case 'vydavok': {
      if (!platnaHotovost(povel.vydane)) return nie('zla_suma')
      if (hodnotaHotovosti(povel.vydane) === 0) return nie('chyba_vydavok')
      // Nesprávna suma sa prijme: zákazník ju naozaj dostal a rozdiel sa nájde pri uzávierke.
      const zasuvka = odoberHotovost(p.zasuvka, povel.vydane)
      return zasuvka.ok ? ano({ ...p, stav: 'hotovo', zasuvka: zasuvka.hodnota, nakup: { ...n, vydane: povel.vydane } }) : zasuvka
    }
    case 'dokonci':
      return vydajDoklad(p, cas)
    case 'vratenie':
      return vrat(p, o, povel)
    case 'vklad':
    case 'odvod': {
      if (!platnaHotovost(povel.hotovost) || hodnotaHotovosti(povel.hotovost) === 0) return nie('zla_suma')
      if (povel.co === 'odvod' && !jePrazdny(n)) return nie('rozrobeny_nakup')
      const zasuvka = povel.co === 'vklad' ? ano(pridajHotovost(p.zasuvka, povel.hotovost)) : odoberHotovost(p.zasuvka, povel.hotovost)
      if (!zasuvka.ok) return zasuvka
      return ano({ ...p, zasuvka: zasuvka.hodnota, smena: { ...p.smena!, pohyby: [...p.smena!.pohyby, { cas, druh: povel.co, hotovost: povel.hotovost }] } })
    }
    case 'papier':
      return ano({ ...p, papier: KOTUC_PAPIERA })
    case 'zamkni':
      return ano({ ...p, stav: 'zamknuta', predZamknutim: p.stav })
    case 'odomkni':
      return o.nastavenie.pokladnici[p.smena!.pokladnik] === povel.kod ? ano({ ...p, stav: p.predZamknutim }) : nie('zly_kod')
  }
}

/** Čo žiak urobil a kedy; z toho sa hodnotí postup. */
export interface Zaznam {
  readonly cas: Cas
  readonly povel: Povel
  /** Prečo pokladnica povel odmietla; `null` = prijala. */
  readonly odmietnute: Dovod | null
}
/** Prehrá povely za sebou; odmietnutý nič nezmení. */
export function odohraj(p: Pokladnica, povely: readonly Povel[], o: Predajna, cas: Cas): { readonly pokladnica: Pokladnica; readonly zaznam: readonly Zaznam[] } {
  let teraz = p
  const zaznam = povely.map((povel): Zaznam => {
    const v = krok(teraz, povel, o, cas)
    if (v.ok) teraz = v.hodnota
    return { cas, povel, odmietnute: v.ok ? null : v.dovod }
  })
  return { pokladnica: teraz, zaznam }
}

// ── Výpis ──

/** Všetko, čo má byť na vytlačenom doklade. Vzhľad je vec obrazovky, údaje sú tu. */
export interface VypisDokladu extends Pick<Doklad, 'druh' | 'cislo' | 'cas' | 'pokladnik' | 'riadky' | 'kusov' | 'zlavy' | 'zalohy' | 'vrateneObaly' | 'spolu' | 'zaokruhlenie' | 'dph' | 'platby' | 'prijate' | 'vydavok' | 'povodny'> {
  /** Nadpis CVIČNÝ DOKLAD musí byť na každom. */
  readonly cvicny: true
  readonly predajna: string
  readonly adresa: string
  readonly kodPokladnice: string
  readonly naUhradu: number
  /** Text QR kódu; zámerne nie je adresa ani tvar, ktorý by overila finančná správa. */
  readonly qr: string
}
export function vypisDokladu(d: Doklad, o: Predajna): VypisDokladu {
  const { druh, cislo, cas, pokladnik, riadky, kusov, zlavy, zalohy, vrateneObaly, spolu, zaokruhlenie, dph, platby, prijate, vydavok, povodny } = d
  const { nazov, adresa, kodPokladnice } = o.nastavenie
  const naUhradu = spolu + zaokruhlenie
  return {
    cvicny: true, predajna: nazov, adresa, kodPokladnice, druh, cislo, cas, pokladnik, riadky, kusov, zlavy, zalohy, vrateneObaly, spolu, zaokruhlenie, naUhradu, dph, platby, prijate, vydavok, povodny,
    qr: ['CVICNY DOKLAD', kodPokladnice, cislo, cas, naUhradu].join(';'),
  }
}
