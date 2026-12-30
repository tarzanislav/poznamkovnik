// SPDX-License-Identifier: MPL-2.0
// Čo bude na zamknutej obrazovke. Číta sa v čase `Upozornenie.kedy`, preto sa „dnes“ a „zajtra“ rátajú k nemu, a v pásme
// a jazyku zariadenia, ktorému sa upozornenie chystá.

import { casTerminu, type DenRoka, type LimitRozpoctu, oKolkoDni, type PolozkaUpozornenia, rokovV, type TextUpozornenia, type TextyUpozorneni, terminZCasu, type Upozornenie } from '@poznamkovnik/jadro'
import type { TextyPripomienok } from '../../texty/pripomienky/sk'
import { kedySlovom } from './logika'

const velke = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1)

/** Od koľkých dní vopred má zmysel hovoriť o darčeku. */
const NA_DARCEK = 7

/**
 * „Zajtra má narodeniny, 42 rokov“; meno je v nadpise. `dni` je, koľko ostáva odvtedy, keď to človek číta. Pri pamätnom dni sa
 * o narodeninách ani o veku nehovorí.
 */
export function vetaDna(d: DenRoka, datum: string, dni: number, t: TextyPripomienok): string {
  const rokov = rokovV(d, datum)
  const kedy = dni < 0 ? t.den.bolo(-dni) : t.cas.ostava(dni)
  const vek = rokov === undefined ? '' : `, ${t.den.rokov(rokov)}`
  if (d.druh === 'vlastna' || (d.druh === 'vyrocie' && rokov === undefined)) return velke(kedy)
  if (d.druh === 'vyrocie') return velke(`${kedy}, ${t.den.vyrocie(rokov!)}`)
  if (dni < 0 || d.druh === 'pamiatka') return velke(`${kedy}, ${t.den.druhy[d.druh]}${vek}`)
  if (d.druh === 'meniny') return velke(t.den.meniny(kedy))
  return `${velke(t.den.narodeniny(kedy))}${vek}${dni >= NA_DARCEK && !d.maDarcek ? `. ${t.den.vyberDarcek}` : ''}`
}

/** Limit nemá vlastný názov, keď je kategória vstavaná; povie sa v jazyku zariadenia. */
export const nazovLimitu = (l: Pick<LimitRozpoctu, 'nazov' | 'kategoria'>, t: TextyPripomienok): string => l.nazov || (t.kategorieRozpoctu[l.kategoria as 'ostatne'] ?? t.kategorieRozpoctu.ostatne)
export const nazovPolozky = (p: PolozkaUpozornenia, t: TextyPripomienok): string => (p.co === 'limit' ? nazovLimitu(p.zaznam, t) : p.zaznam.nazov)
/** Suma sa nehovorí nikde: na zamknutej obrazovke ju môže čítať ktokoľvek. */
export const vetaPlatby = (dni: number, t: TextyPripomienok): string => `${t.platba.nadpis}, ${dni < 0 ? t.platba.po(-dni) : t.cas.ostava(dni)}`
export const vetaLimitu = (l: Pick<LimitRozpoctu, 'percent'>, t: TextyPripomienok): string => (l.percent === 100 ? t.limit.vycerpany : t.limit.minute(l.percent))

function text(u: Upozornenie, pasmo: string, skryty: boolean, kod: string, t: TextyPripomienok): TextUpozornenia {
  if (skryty) return { nadpis: u.polozky.length > 0 && u.polozky.every((p) => p.co === 'platba') ? t.platba.nadpis : t.balik.skryte, text: '' }
  const [prva] = u.polozky
  if (u.polozky.length > 1 || !prva) return { nadpis: t.balik.viac(u.polozky.length), text: u.polozky.map((p) => nazovPolozky(p, t)).join(', ') }
  if (prva.co === 'den') return { nadpis: prva.zaznam.nazov, text: vetaDna(prva.zaznam, prva.vyskyt.datum, oKolkoDni(prva.vyskyt.datum, u.kedy, pasmo), t) }
  if (prva.co === 'platba') return { nadpis: prva.zaznam.nazov, text: vetaPlatby(oKolkoDni(prva.vyskyt.datum, u.kedy, pasmo), t) }
  if (prva.co === 'limit') return { nadpis: nazovLimitu(prva.zaznam, t), text: vetaLimitu(prva.zaznam, t) }
  if (prva.co === 'napad') return { nadpis: prva.zaznam.nazov, text: t.napad }
  if ('kategoria' in prva.zaznam) {
    const dni = oKolkoDni(prva.vyskyt.datum, u.kedy, pasmo)
    return { nadpis: prva.zaznam.nazov, text: `${t.kategorie[prva.zaznam.kategoria] ?? t.kategorie.ine} · ${dni < 0 ? t.cas.po(-dni) : t.cas.ostava(dni)}` }
  }
  const kedy = prva.vyskyt.cas === undefined ? prva.vyskyt : terminZCasu(casTerminu(prva.vyskyt), pasmo)
  return { nadpis: prva.zaznam.nazov, text: velke(kedySlovom(kedy, u.kedy, kod, t, pasmo)) }
}

export const slovaUpozorneni = (t: TextyPripomienok, kod: string): TextyUpozorneni => ({
  upozornenie: (u, { pasmo, skryty }) => text(u, pasmo, skryty, kod, t),
  vyzva: { nadpis: 'Poznámkovník', text: t.balik.vyzva },
  nakup: (skryty) => (skryty ? { nadpis: t.nakup.skryte, text: '' } : t.nakup.balik),
  pridelene: (skryty) => (skryty ? { nadpis: t.balik.skryte, text: '' } : { nadpis: t.pripomienky, text: t.pridelene.balik }),
  zmeskane: t.balik.zmeskane,
  telefon: { kanal: t.pripomienky, odlozit: t.balik.odlozit, zmeskaneNadpis: t.balik.zmeskaneViac, zmeskaneText: t.balik.zmeskaneSkryte },
})
