// SPDX-License-Identifier: MPL-2.0
// Dôležité dni bez obrazovky: ako sa čo povie, peniaze a kto je na zozname kde.

import { type Darcek, type Datum, type DenRoka, type Mena, najblizsieDni, type Osoba, type StavDarceka, STAVY_DARCEKA, type Suma, type VyskytDna } from '@poznamkovnik/jadro'
import type { TextyPripomienok } from '../../texty/pripomienky/sk'

/** Koľko dní dopredu ukazujú „Najbližšie dni“. */
export const DOPREDU = 60

export const celeMeno = (o: Pick<Osoba, 'meno' | 'priezvisko'>): string => [o.meno, o.priezvisko].filter(Boolean).join(' ')

/** „narodeniny, 42 rokov“, „15. výročie“; meno alebo názov stojí vedľa. */
export function popisDna({ den, rokov }: Pick<VyskytDna, 'den' | 'rokov'>, t: TextyPripomienok): string {
  if (rokov === undefined) return t.den.druhy[den.druh]
  return den.druh === 'vyrocie' ? t.den.vyrocie(rokov) : `${t.den.druhy[den.druh]}, ${t.den.rokov(rokov)}`
}

/** Darček majú narodeniny, srdce spomienka, ostatné dni hviezdu; všade rovnako. */
export const ikonaDna = (d: DenRoka): 'srdce' | 'darcek' | 'hviezda' => (d.ticho ? 'srdce' : d.druh === 'narodeniny' ? 'darcek' : 'hviezda')

/** Ľudia podľa mena; pri každom jeho narodeniny, a kto ich zapísané nemá, tomu najbližší iný deň. */
export function zoradLudi(osoby: readonly Osoba[], dni: readonly DenRoka[], dnes: Datum, kod: string): readonly { readonly osoba: Osoba; readonly den: VyskytDna | undefined }[] {
  const vyber = new Map<string, VyskytDna>()
  for (const v of najblizsieDni(dni, dnes)) {
    const { osoba, id } = v.den
    if (osoba !== undefined && (!vyber.has(osoba) || id === `${osoba}:narodeniny`)) vyber.set(osoba, v)
  }
  return [...osoby].sort((a, b) => celeMeno(a).localeCompare(celeMeno(b), kod) || (a.id < b.id ? -1 : 1)).map((osoba) => ({ osoba, den: vyber.get(osoba.id) }))
}

/** Farba znaku, kým si ju človek nezvolí; pre toho istého človeka vždy tá istá. */
export const farbaOsoby = (o: Pick<Osoba, 'id' | 'farba'>): number => o.farba ?? [...o.id].reduce((n, z) => (n * 31 + z.charCodeAt(0)) % 997, 7) % 8

// ─────────── darčeky ───────────

/** Ďalší krok darčeka; odovzdaný už žiadny nemá. */
export const dalsiStav = (stav: StavDarceka): Exclude<StavDarceka, 'napad'> | undefined => STAVY_DARCEKA[STAVY_DARCEKA.indexOf(stav) + 1] as Exclude<StavDarceka, 'napad'> | undefined

/** Čo ešte treba vybaviť, je navrchu a najnovšie prvé; darované od posledného. */
export function rozdelDarceky(darceky: readonly Darcek[]): { readonly aktivne: readonly Darcek[]; readonly darovane: readonly Darcek[] } {
  const zoradene = [...darceky].sort((a, b) => b.vytvorene - a.vytvorene || (a.id < b.id ? 1 : -1))
  return {
    aktivne: zoradene.filter((d) => d.stav !== 'odovzdane').sort((a, b) => STAVY_DARCEKA.indexOf(b.stav) - STAVY_DARCEKA.indexOf(a.stav)),
    darovane: zoradene.filter((d) => d.stav === 'odovzdane').sort((a, b) => (b.rok ?? 0) - (a.rok ?? 0)),
  }
}

const formaty = new Map<string, Intl.NumberFormat>()
/** „25 €“, „24,90 €“, „600 Kč“: centy len vtedy, keď sú. */
export function sumaSlovom(suma: Suma, mena: Mena, kod: string): string {
  const cele = suma % 100 === 0
  const kluc = `${kod}|${mena}|${cele}`
  let f = formaty.get(kluc)
  if (!f) formaty.set(kluc, (f = new Intl.NumberFormat(kod, { style: 'currency', currency: mena, currencyDisplay: 'narrowSymbol', minimumFractionDigits: cele ? 0 : 2, maximumFractionDigits: cele ? 0 : 2 })))
  return f.format(suma / 100)
}
/** Viac mien vedľa seba: „54,90 € + 500 Kč“. Na kurz sa nikto nepýta, preto sa nesčítajú. */
export const sumySlovom = (sumy: readonly { readonly suma: Suma; readonly mena: Mena }[], kod: string): string => sumy.map((s) => sumaSlovom(s.suma, s.mena, kod)).join(' + ')
/** Suma do poľa na písanie: „24,90“. */
export const sumaDoPola = (suma: Suma | undefined, kod: string): string =>
  suma === undefined ? '' : new Intl.NumberFormat(kod, { useGrouping: false, minimumFractionDigits: suma % 100 === 0 ? 0 : 2 }).format(suma / 100)

/** Plán darčekov má v názve sviatok v ktoromkoľvek z piatich jazykov; iný plán má darček. */
export const obrazPlanu = (nazov: string): string =>
  /vianoc|vánoc|christmas|xmas|weihnacht|рождеств|новый год|новому году/i.test(nazov) ? 'den-vianoce' : /veľk(á|ú|ej) noc|velikonoc|easter|ostern|пасх/i.test(nazov) ? 'den-velka-noc' : 'rozpocet-darceky'
