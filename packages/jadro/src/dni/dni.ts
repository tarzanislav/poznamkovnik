// SPDX-License-Identifier: MPL-2.0
//
// Narodeniny, meniny a výročia ako dni v roku (0011). Čisté funkcie nad osobami a príležitosťami; nič sa neukladá, takže
// zmena dátumu platí hneď všade: na obrazovke, v Prehľade aj v pláne upozornení.

import { denZ, denZDatumu, rozlozDen } from '../pripomienky/cas'
import { normalizujNazov } from '../pomocky'
import type { Darcek, Datum, DenRoka, DenVRoku, DruhDna, NastaveniaUctu, Osoba, Prilezitost, VyskytDna } from '../rozhranie'

/** `MM-DD`, ktorý aspoň v priestupnom roku existuje. */
export const jeDenVRoku = (d: unknown): d is DenVRoku => typeof d === 'string' && denZDatumu(`2024-${d}`) !== undefined

/** Kedy je ten deň v danom roku. 29. február sa v nepriestupnom roku pripomína 28. februára. */
export const datumVRoku = (den: DenVRoku, rok: number): Datum => {
  const datum = `${rok}-${den}`
  return denZDatumu(datum) === undefined ? `${rok}-02-28` : datum
}

/** Najbližší výskyt odo dňa `od` vrátane. */
export function najblizsiDatum(den: DenVRoku, od: Datum): Datum {
  const rok = Number(od.slice(0, 4))
  const tento = datumVRoku(den, rok)
  return tento >= od ? tento : datumVRoku(den, rok + 1)
}

/** Okrúhle výročie: pri narodeninách desiatky a od päťdesiatky aj päťky, inak každých päť rokov. */
export const jeJubileum = (druh: DruhDna, rokov: number): boolean =>
  rokov > 0 && (druh === 'narodeniny' ? rokov % (rokov < 50 ? 10 : 5) === 0 : druh === 'vyrocie' && rokov % 5 === 0)

/** Meno človeka. Keď je rovnakých mien viac, doplní sa priezvisko alebo vzťah. */
export function menoOsoby(o: Pick<Osoba, 'id' | 'meno' | 'priezvisko' | 'vztah'>, osoby: readonly Pick<Osoba, 'id' | 'meno'>[]): string {
  const meno = normalizujNazov(o.meno)
  if (!osoby.some((x) => x.id !== o.id && normalizujNazov(x.meno) === meno)) return o.meno
  return o.priezvisko !== undefined ? `${o.meno} ${o.priezvisko}` : o.vztah !== undefined ? `${o.meno} (${o.vztah})` : o.meno
}

export interface ZaznamyDni {
  readonly osoby: readonly Osoba[]
  readonly prilezitosti: readonly Prilezitost[]
  readonly darceky: readonly Darcek[]
}

const zostupne = (kroky: readonly number[]): readonly number[] => [...new Set(kroky)].sort((a, b) => b - a)
/** Na pamätný deň sa vopred neupozorňuje; kto ho nechce pripomínať vôbec, má kroky prázdne. */
const tiche = (kroky: readonly number[] | undefined): readonly number[] => (kroky?.length === 0 ? [] : [0])

/** Všetky dni, ktoré sa majú pripomínať. */
export function dniRoka({ osoby, prilezitosti, darceky }: ZaznamyDni, nastavenia: Pick<NastaveniaUctu, 'kroky_narodenin' | 'kroky_menin'>): readonly DenRoka[] {
  const cakaDarcek = new Set(darceky.filter((d) => d.plan === undefined && (d.stav === 'kupene' || d.stav === 'zabalene')).map((d) => d.osoba))
  const dni: DenRoka[] = []
  for (const o of osoby) {
    const spolocne = { nazov: menoOsoby(o, osoby), osoba: o.id, vytvorene: o.vytvorene, maDarcek: cakaDarcek.has(o.id) }
    if (o.narodeniny !== undefined) {
      const rok = o.rok_narodenia === undefined ? {} : { rok: o.rok_narodenia }
      dni.push({
        ...spolocne, ...rok, id: `${o.id}:narodeniny`, den: o.narodeniny,
        ...(o.pamiatka === true ? { druh: 'pamiatka', ticho: true, kroky: tiche(o.kroky_dni) } : { druh: 'narodeniny', ticho: false, kroky: zostupne(o.kroky_dni ?? nastavenia.kroky_narodenin) }),
      })
    }
    // Dvaja mohli naraz zadať každý iný vlastný deň; na všetkých zariadeniach platí ten istý.
    const meniny = [...(o.meniny_rucne ?? [])].sort()[0] ?? o.meniny
    if (meniny !== undefined && o.pamiatka !== true) dni.push({ ...spolocne, id: `${o.id}:meniny`, druh: 'meniny', den: meniny, ticho: false, kroky: zostupne(o.kroky_menin ?? nastavenia.kroky_menin) })
  }
  for (const p of prilezitosti) {
    // Deň zmazaného človeka sa vráti s ním, dovtedy ho netreba.
    if (!jeDenVRoku(p.den) || (p.osoba !== undefined && !osoby.some((o) => o.id === p.osoba))) continue
    const ticho = p.ticho ?? p.druh === 'pamiatka'
    dni.push({
      id: p.id, druh: p.druh, nazov: p.nazov, den: p.den, ticho, vytvorene: p.vytvorene, maDarcek: false,
      ...(p.osoba === undefined ? {} : { osoba: p.osoba }),
      ...(p.rok === undefined ? {} : { rok: p.rok }),
      kroky: p.druh === 'pamiatka' ? tiche(p.kroky_dni) : zostupne(p.kroky_dni ?? nastavenia.kroky_narodenin),
    })
  }
  return dni
}

/** Koľko rokov to bude v danom roku; pri tichom dni a v roku narodenia sa nehovorí. */
export function rokovV(d: Pick<DenRoka, 'rok' | 'ticho'>, datum: Datum): number | undefined {
  const rokov = d.rok === undefined || d.ticho ? 0 : Number(datum.slice(0, 4)) - d.rok
  return rokov > 0 ? rokov : undefined
}

export function vyskytDna(den: DenRoka, od: Datum): VyskytDna {
  const datum = najblizsiDatum(den.den, od)
  const rokov = rokovV(den, datum)
  return { den, datum, o: denZDatumu(datum)! - denZDatumu(od)!, ...(rokov === undefined ? {} : { rokov }), jubileum: rokov !== undefined && jeJubileum(den.druh, rokov) }
}

const PORADIE: readonly DruhDna[] = ['narodeniny', 'vyrocie', 'meniny', 'vlastna', 'pamiatka']

/** Najbližšie výskyty odo dňa `od` na `kolko` dní vrátane neho, od najskoršieho; bez `kolko` celý rok, teda každý deň raz. */
export function najblizsieDni(dni: readonly DenRoka[], od: Datum, kolko = 367): readonly VyskytDna[] {
  return dni
    .map((d) => vyskytDna(d, od))
    .filter((v) => v.o < kolko)
    .sort((a, b) => a.o - b.o || PORADIE.indexOf(a.den.druh) - PORADIE.indexOf(b.den.druh) || (a.den.nazov < b.den.nazov ? -1 : a.den.nazov > b.den.nazov ? 1 : a.den.id < b.den.id ? -1 : 1))
}

/** Výskyty okolo dňa `odDna` ako poradové čísla; plán upozornení potrebuje aj ten, ktorý práve bol. */
export function dniVyskytov(den: DenVRoku, odDna: number, poDen: number): readonly number[] {
  const von: number[] = []
  for (let rok = rozlozDen(odDna).rok; denZ(rok, 1, 1) <= poDen; rok++) {
    const d = denZDatumu(datumVRoku(den, rok))
    if (d !== undefined && d >= odDna && d <= poDen) von.push(d)
  }
  return von
}
