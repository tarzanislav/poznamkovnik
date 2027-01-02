// SPDX-License-Identifier: MPL-2.0
// Zákazník pri pokladni: čo položí na pás, čo povie, čím platí a čo sa pritom pokazí. Každý sa hneď pri výrobe aj obslúži,
// takže úloha, ktorá by sa nedala dokončiť, nevznikne.

import { bezZalohy, krok, type Pokladnica, type Povel, zostava, zostavaHotovost } from './doklad'
import { type Hotovost, hodnotaHotovosti, najlepsiVydavok, najmenejKusov, pridajHotovost } from './peniaze'
import { daSaPredat, odVeku, type Predajna, zalohovane } from './predajna'
import { eanKusu, eanVahy, type Obal, type Tovar } from './tovar'
import { type Cas, jedno, medzi, nadol, type Nahoda, nahor, sucetZ, vyber } from './zaklad'

export const PORUCHY_POKLADNE = ['necitatelny_kod', 'neznamy_kod', 'rozmyslel_si', 'karta_zamietnuta', 'stlaceny_obal', 'odlozi_nakup', 'mladistvy', 'dosiel_papier', 'chybaju_drobne'] as const
export type PoruchaPokladne = (typeof PORUCHY_POKLADNE)[number]

/** Čo zákazník povie; vety sú v texty-sk.json, v časti `reci`. Zákazník pokladníkovi vyká. */
export const RECI = [
  'dobry_den', 'ponahlam_sa', 'mam_obaly', 'nech_sa_paci_preukaz', 'toto_nechcem', 'este_nieco_mi_chyba', 'platim_hotovost', 'mam_to_presne', 'platim_karta', 'platim_qr', 'platim_poukaz',
  'cast_hotovost_cast_karta', 'karta_nejde',
] as const
export type Rec = (typeof RECI)[number]

/**
 * Ako sa vec dostane na doklad: `kod` prečíta čítačka, `etiketa` je kód z váhy v oddelení, `vazit` treba odvážiť pri
 * pokladnici s číslom tovaru, `vyber` je kusový tovar bez kódu z rýchlej voľby, `necitatelny` treba opísať rukou a
 * `neznamy` v systéme nie je, takže sa nepredá.
 */
export type AkoNaDoklad = 'kod' | 'etiketa' | 'vazit' | 'vyber' | 'necitatelny' | 'neznamy'
export interface VecNaPase {
  readonly tovar: string
  /** Kusy, pri váženom tovare gramy. */
  readonly mnozstvo: number
  readonly ako: AkoNaDoklad
  /** Číslice pod čiarovým kódom, ak na veci nejaký je. */
  readonly kod: string | null
  /** Keď je už na doklade, zákazník si to rozmyslí a treba ju stornovať. */
  readonly rozmysli: boolean
}
export type PlatbaZakaznika =
  /** Presne tieto bankovky a mince podá. */
  | { readonly sposob: 'hotovost'; readonly podane: Hotovost }
  /** `suma: null` = celý zvyšok; neschválená sa musí uhradiť ďalšou platbou v zozname. */
  | { readonly sposob: 'karta' | 'qr'; readonly suma: number | null; readonly schvalena: boolean }
  | { readonly sposob: 'poukaz'; readonly hodnota: number }
export interface Zakaznik {
  /** Id obrázka. */
  readonly obraz: string
  /** Koľko má rokov, keď má medzi vecami tovar od určitého veku; inak na tom nezáleží. */
  readonly vek: number | null
  /** V poradí, v akom idú po páse. */
  readonly pas: readonly VecNaPase[]
  /** Prázdne obaly; stlačené sa neprijímajú. */
  readonly obaly: readonly { readonly druh: Obal; readonly ks: number; readonly stlacene: number }[]
  /** Uprostred nákupu si ide po niečo, čo zabudol: nákup treba odložiť a potom vyvolať. */
  readonly odlozi: boolean
  /** V poradí, v akom ich podá. */
  readonly platby: readonly PlatbaZakaznika[]
  readonly povie: readonly { readonly kedy: 'prichod' | 'vek' | 'vec' | 'odlozenie' | 'platba'; readonly co: Rec }[]
  /** Čo sa pri ňom pokazí; učiteľ to vidí, žiak nie. */
  readonly poruchy: readonly PoruchaPokladne[]
}
export interface TypZakaznika {
  readonly id: string
  readonly od: number
  readonly do: number
  /** Tovar od určitého veku tento zákazník nekupuje. */
  readonly bez_veku?: true
}

// ── Obsluha bez chyby ──

export interface Obsluha {
  readonly pokladnica: Pokladnica
  readonly povely: readonly Povel[]
  /** Čo z prinesených drobných vedúcemu ostalo; `null`, keď ich už použil. */
  readonly drobne: Hotovost | null
}
class Pracuje {
  povely: Povel[] = []
  p: Pokladnica
  readonly o: Predajna
  readonly cas: Cas
  constructor(p: Pokladnica, o: Predajna, cas: Cas) {
    this.p = p
    this.o = o
    this.cas = cas
  }
  urob(povel: Povel): boolean {
    const v = krok(this.p, povel, this.o, this.cas)
    this.povely.push(povel)
    if (v.ok) this.p = v.hodnota
    return v.ok
  }
}

/** Predá sa vec? Neznámy kód a tovar pre staršieho nie. */
const predaSa = (v: VecNaPase, z: Pick<Zakaznik, 'vek'>, o: Predajna): boolean => {
  const od = odVeku(o, o.tovar.get(v.tovar)!)
  return v.ako !== 'neznamy' && od.ok && (od.hodnota === 0 || (z.vek ?? 0) >= od.hodnota)
}
/** Čo má byť na doklade, keď pokladník neurobí chybu. */
export const maBytNaDoklade = (z: Zakaznik, o: Predajna): readonly VecNaPase[] => z.pas.filter((v) => !v.rozmysli && predaSa(v, z, o))

/** Povel, ktorým sa vec dostane na doklad. */
export function povelVeci(v: VecNaPase, o: Predajna): Povel {
  if (v.ako === 'vazit') return { co: 'plu', plu: o.tovar.get(v.tovar)!.plu!, mnozstvo: v.mnozstvo }
  if (v.ako === 'vyber') return { co: 'tovar', id: v.tovar, mnozstvo: v.mnozstvo }
  return { co: 'kod', kod: v.kod!, ...(v.ako === 'etiketa' || v.mnozstvo === 1 ? {} : { ks: v.mnozstvo }), ...(v.ako === 'necitatelny' ? { rucne: true as const } : {}) }
}

/** Od prvej veci po medzisúčet. */
function namarkuj(m: Pracuje, z: Omit<Zakaznik, 'platby' | 'povie'>): void {
  const stornovat: number[] = []
  for (const v of z.pas) {
    m.urob(povelVeci(v, m.o))
    if (m.p.stav === 'vek') m.urob({ co: 'vek', ano: predaSa(v, z, m.o) })
    if (v.rozmysli && predaSa(v, z, m.o)) stornovat.push(m.p.nakup.polozky.length)
  }
  for (const riadok of stornovat) m.urob({ co: 'storno_polozky', riadok })
  for (const { druh, ks, stlacene } of z.obaly) if (ks > stlacene) m.urob({ co: 'obal', druh, ks: ks - stlacene })
  if (z.odlozi) {
    m.urob({ co: 'odloz' })
    m.urob({ co: 'vyvolaj', cislo: m.p.odlozene.at(-1)!.cislo })
  }
  for (const x of bezZalohy(m.p.nakup)) m.urob({ co: 'zaloha', riadok: x.riadok })
  m.urob({ co: 'medzisucet' })
}
/** Od platby po doklad. Keď v zásuvke nie je z čoho vydať, vedúci prinesie drobné. */
function zauctuj(m: Pracuje, platby: readonly PlatbaZakaznika[], drobne: Hotovost | null): Hotovost | null {
  let ostava = drobne
  for (const x of platby) {
    if (x.sposob === 'hotovost') m.urob({ co: 'hotovost', prijate: x.podane })
    else if (x.sposob === 'poukaz') m.urob({ co: 'poukaz', hodnota: x.hodnota })
    else m.urob({ co: x.sposob, schvalena: x.schvalena, ...(x.suma === null ? {} : { suma: x.suma }) })
  }
  if (m.p.stav === 'vydavok') {
    if (ostava && !najlepsiVydavok(m.p.nakup.vydavok, m.p.zasuvka)) {
      m.urob({ co: 'vklad', hotovost: ostava })
      ostava = null
    }
    m.urob({ co: 'vydavok', vydane: najlepsiVydavok(m.p.nakup.vydavok, m.p.zasuvka) ?? {} })
  }
  if (m.p.papier < 1) m.urob({ co: 'papier' })
  m.urob({ co: 'dokonci' })
  return ostava
}
/** Vzorová obsluha jedného zákazníka; z nej je ukážka aj skúška, že sa úloha dá splniť. */
export function obsluz(p: Pokladnica, z: Zakaznik, o: Predajna, drobne: Hotovost | null, cas: Cas): Obsluha {
  const m = new Pracuje(p, o, cas)
  namarkuj(m, z)
  const ostava = zauctuj(m, z.platby, drobne)
  return { pokladnica: m.p, povely: m.povely, drobne: ostava }
}

// ── Výroba ──

/** Tovar, ktorý sa v danom mesiaci dá predať; darčekové karty sa aktivujú inak, do košíka nejdú. */
export const vPredaji = (o: Predajna, mesiac: number, len?: readonly string[]): readonly Tovar[] =>
  [...o.tovar.values()].filter((t) => t.dph !== 0 && daSaPredat(o, t).ok && (t.mesiace?.includes(mesiac) ?? true) && (!len || len.includes(t.id)))

export function bezneMnozstvo(r: Nahoda, t: Tovar): number {
  // Drahé na kilogram sa kupuje po deckách, ťažké (zemiaky, melón) po kilogramoch.
  if (t.predaj === 'vaha') return 5 * (t.cena >= 900 ? medzi(r, 16, 80) : t.balenie >= 12_000 ? medzi(r, 120, 500) : medzi(r, 30, 220))
  if (t.oddelenie === 'pecivo' && t.cena < 50) return medzi(r, 2, 12)
  return t.zaloha === 'plast' ? jedno(r, [1, 1, 2, 6]) : jedno(r, [1, 1, 1, 1, 2, 3])
}
function naPas(r: Nahoda, t: Tovar): VecNaPase {
  const mnozstvo = bezneMnozstvo(r, t)
  const etiketa = t.predaj === 'vaha' && (t.oddelenie === 'maso' || r() < 0.4)
  return {
    tovar: t.id, mnozstvo, rozmysli: false,
    ako: t.predaj === 'vaha' ? (etiketa ? 'etiketa' : 'vazit') : t.ean ? 'kod' : 'vyber',
    kod: etiketa ? eanVahy(t.plu!, mnozstvo) : (t.ean ?? null),
  }
}
/** Ktoré poruchy sa dajú v tejto predajni nacvičiť: mladistvý len vtedy, keď je vek overený v zákone. */
export const moznePoruchy = (o: Predajna): readonly PoruchaPokladne[] => {
  const sVekom = [...o.tovar.values()].some((t) => t.vek && daSaPredat(o, t).ok)
  return PORUCHY_POKLADNE.filter((x) => (x !== 'mladistvy' || sVekom) && (x !== 'stlaceny_obal' || zalohovane(o).length > 0))
}

/** Ako zákazník v hotovosti zaplatí: presne, bankovkou, alebo pridá drobné, aby dostal okrúhly výdavok. */
function podaj(r: Nahoda, treba: number, presne: boolean): Hotovost {
  const BANKOVKA = 10_000
  if (presne || r() < 0.15) return najmenejKusov(treba, BANKOVKA)
  const na = nahor(treba, 500) * 500 === treba || r() < 0.4 ? jedno(r, [1000, 2000, 5000] as const) : 500
  const hore = nahor(treba, na) * na
  const drobne = treba % 100
  return najmenejKusov(hore !== treba && drobne > 0 && r() < 0.25 ? hore + drobne : hore, BANKOVKA)
}

export interface VyrobaZakaznika {
  readonly typy: readonly TypZakaznika[]
  readonly mesiac: number
  readonly cas: Cas
  readonly poruchy: readonly PoruchaPokladne[]
  readonly drobne: Hotovost | null
  readonly tovar?: readonly string[] | undefined
  /** Kto tu bol pred chvíľou, aby sa tváre zbytočne neopakovali. */
  readonly nedavni?: readonly string[]
  /** Musí platiť v hotovosti a dostať výdavok. */
  readonly vydavok?: boolean
}
export function vyrobZakaznika(r: Nahoda, p: Pokladnica, o: Predajna, v: VyrobaZakaznika): Obsluha & { readonly zakaznik: Zakaznik } {
  const ma = (x: PoruchaPokladne): boolean => v.poruchy.includes(x)
  // Vlastný výber učiteľa môže byť aj samé pivo; potom si zákazník doberie z celej predajne.
  const vybrane = vPredaji(o, v.mesiac, v.tovar)
  const ponuka = vybrane.some((t) => !t.vek) ? vybrane : vPredaji(o, v.mesiac)
  const [bezVeku, sVekom] = [ponuka.filter((t) => !t.vek), ponuka.filter((t) => t.vek)]
  const vekovy = sVekom.length > 0 && (ma('mladistvy') || r() < 0.2) ? jedno(r, sVekom) : undefined
  const hranica = vekovy ? odVeku(o, vekovy) : undefined
  const od = hranica?.ok ? hranica.hodnota : 0
  const hodiSa = v.typy.filter((t) => (!vekovy ? true : t.bez_veku ? false : ma('mladistvy') ? t.od < od : t.do >= od))
  const novi = hodiSa.filter((t) => !v.nedavni?.includes(t.id))
  const typ = jedno(r, novi.length > 0 ? novi : hodiSa)
  const vek = vekovy ? (ma('mladistvy') ? medzi(r, typ.od, Math.min(typ.do, od - 1)) : medzi(r, Math.max(typ.od, od), typ.do)) : null

  let pas = vyber(r, bezVeku, medzi(r, 2, 6)).map((t) => naPas(r, t))
  if (vekovy) pas.splice(medzi(r, 0, pas.length), 0, naPas(r, vekovy))
  // Každá porucha dostane inú vec a aspoň jedna obyčajná ostane, aby nákup nezostal prázdny.
  const volne = vyber(r, pas.filter((x) => x.tovar !== vekovy?.id), pas.length).slice(1)
  const pokaz = (plati: boolean, hodi: (x: VecNaPase) => boolean, zmena: Partial<VecNaPase>): boolean => {
    const i = plati ? volne.findIndex(hodi) : -1
    if (i < 0) return false
    const [x] = volne.splice(i, 1)
    pas = pas.map((y) => (y === x ? { ...y, ...zmena } : y))
    return true
  }
  const sKodom = (x: VecNaPase): boolean => x.ako === 'kod'
  // Keď by na poruchu nebola vhodná vec, pridá sa jedna s kódom.
  for (const x of ['necitatelny_kod', 'neznamy_kod'] as const) {
    if (!ma(x) || volne.some(sKodom)) continue
    const t = jedno(r, bezVeku.filter((y) => y.ean && !pas.some((z) => z.tovar === y.id)))
    if (!t) continue
    const vec = naPas(r, t)
    pas = [...pas, vec]
    volne.push(vec)
  }
  const poruchy = new Set<PoruchaPokladne>()
  if (vekovy && ma('mladistvy')) poruchy.add('mladistvy')
  if (pokaz(ma('necitatelny_kod'), sKodom, { ako: 'necitatelny' })) poruchy.add('necitatelny_kod')
  if (pokaz(ma('neznamy_kod'), sKodom, { ako: 'neznamy', kod: eanKusu(medzi(r, 900_000_000, 999_999_999)), mnozstvo: 1 })) poruchy.add('neznamy_kod')
  if (pokaz(ma('rozmyslel_si'), () => true, { rozmysli: true })) poruchy.add('rozmyslel_si')

  const obaly = zalohovane(o).length > 0 && (ma('stlaceny_obal') || r() < 0.2)
    ? [{ druh: jedno(r, zalohovane(o)), ks: medzi(r, 2, 5), stlacene: ma('stlaceny_obal') ? 1 : 0 }] : []
  if (ma('odlozi_nakup')) poruchy.add('odlozi_nakup')
  const zaklad = { obraz: typ.id, vek, pas, odlozi: ma('odlozi_nakup') }

  // Obaly za viac, než je nákup, by z platby urobili vyplácanie; to sa cvičí samostatne.
  const m = new Pracuje(p, o, v.cas)
  namarkuj(m, { ...zaklad, obaly, poruchy: [] })
  const sObalmi = zostava(m.p.nakup) > 0
  if (!sObalmi) ((m.p = p), (m.povely = []), namarkuj(m, { ...zaklad, obaly: [], poruchy: [] }))
  if (sObalmi && ma('stlaceny_obal')) poruchy.add('stlaceny_obal')

  const [presne, treba] = [zostava(m.p.nakup), zostavaHotovost(m.p.nakup, o)]
  const hotovost = (suma: number): PlatbaZakaznika => {
    const podane = podaj(r, suma, false)
    const vydavok = hodnotaHotovosti(podane) - suma
    // Keď sa vydať nedá a vedúci drobné nemá, zákazník radšej zaplatí presne.
    const daSa = vydavok === 0 || v.drobne !== null || najlepsiVydavok(vydavok, pridajHotovost(m.p.zasuvka, podane)) !== undefined
    return { sposob: 'hotovost', podane: daSa ? podane : podaj(r, suma, true) }
  }
  let platby: readonly PlatbaZakaznika[]
  let rec: Rec = 'platim_hotovost'
  const los = r()
  const karta: PlatbaZakaznika = { sposob: 'karta', suma: null, schvalena: true }
  if (v.vydavok || ma('chybaju_drobne')) {
    platby = [{ sposob: 'hotovost', podane: najmenejKusov((nadol(treba, 1000) + 1) * 1000, 10_000) }]
  } else if (ma('karta_zamietnuta')) {
    platby = [{ ...karta, schvalena: false }, hotovost(treba)]
    rec = 'platim_karta'
    poruchy.add('karta_zamietnuta')
  } else if (presne <= 100 || los < 0.5) platby = [hotovost(treba)]
  else if (los < 0.78) ((platby = [karta]), (rec = 'platim_karta'))
  else if (los < 0.86) ((platby = [{ ...karta, sposob: 'qr' }]), (rec = 'platim_qr'))
  else if (los < 0.94 && presne > 1010) {
    platby = [{ sposob: 'hotovost', podane: najmenejKusov(nadol(presne - 5, 1000) * 1000, 10_000) }, karta]
    rec = 'cast_hotovost_cast_karta'
  } else {
    const hodnota = jedno(r, [1000, 2000, 5000])
    platby = [{ sposob: 'poukaz', hodnota }, ...(hodnota < presne ? [karta] : [])]
    rec = 'platim_poukaz'
  }
  const prva = platby[0]!
  if (rec === 'platim_hotovost' && prva.sposob === 'hotovost' && hodnotaHotovosti(prva.podane) === treba) rec = 'mam_to_presne'
  const [predPapierom, predDrobnymi] = [m.p.papier, v.drobne]
  const drobne = zauctuj(m, platby, v.drobne)
  if (predPapierom < 1) poruchy.add('dosiel_papier')
  if (predDrobnymi && !drobne) poruchy.add('chybaju_drobne')

  const povie: Zakaznik['povie'] = [
    { kedy: 'prichod', co: 'dobry_den' },
    ...(['zak-robotnik', 'zk-podnikatel'].includes(typ.id) ? [{ kedy: 'prichod', co: 'ponahlam_sa' } as const] : []),
    ...(sObalmi && obaly.length > 0 ? [{ kedy: 'prichod', co: 'mam_obaly' } as const] : []),
    ...(vekovy ? [{ kedy: 'vek', co: 'nech_sa_paci_preukaz' } as const] : []),
    ...(poruchy.has('rozmyslel_si') ? [{ kedy: 'vec', co: 'toto_nechcem' } as const] : []),
    ...(zaklad.odlozi ? [{ kedy: 'odlozenie', co: 'este_nieco_mi_chyba' } as const] : []),
    { kedy: 'platba', co: rec },
    ...(poruchy.has('karta_zamietnuta') ? [{ kedy: 'platba', co: 'karta_nejde' } as const] : []),
  ]
  const zakaznik: Zakaznik = { ...zaklad, obaly: sObalmi ? obaly : [], platby, povie, poruchy: PORUCHY_POKLADNE.filter((x) => poruchy.has(x)) }
  return { zakaznik, pokladnica: m.p, povely: m.povely, drobne }
}
/** Koľko vecí má pokladník cez ruky; z toho sa dá odhadnúť čas. */
export const pocetVeci = (z: Zakaznik): number => z.pas.length + sucetZ(z.obaly, () => 1)
