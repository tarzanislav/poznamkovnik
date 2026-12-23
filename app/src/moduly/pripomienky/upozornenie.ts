// SPDX-License-Identifier: MPL-2.0
// Čo bude na zamknutej obrazovke. Číta sa v čase `Upozornenie.kedy`, preto sa „dnes“ a „zajtra“ rátajú k nemu, a v pásme
// a jazyku zariadenia, ktorému sa upozornenie chystá.

import { casTerminu, oKolkoDni, type TextUpozornenia, type TextyUpozorneni, terminZCasu, type Upozornenie } from '@poznamkovnik/jadro'
import type { TextyPripomienok } from '../../texty/pripomienky/sk'
import { kedySlovom } from './logika'

const velke = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1)

function text(u: Upozornenie, pasmo: string, skryty: boolean, kod: string, t: TextyPripomienok): TextUpozornenia {
  if (skryty) return { nadpis: t.balik.skryte, text: '' }
  const [prva] = u.polozky
  if (u.polozky.length > 1 || !prva) return { nadpis: t.balik.viac(u.polozky.length), text: u.polozky.map((p) => p.zaznam.nazov).join(', ') }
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
  zmeskane: t.balik.zmeskane,
  telefon: { kanal: t.pripomienky, odlozit: t.balik.odlozit, zmeskaneNadpis: t.balik.zmeskaneViac, zmeskaneText: t.balik.zmeskaneSkryte },
})
