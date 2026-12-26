// SPDX-License-Identifier: MPL-2.0
import { DLZKA_BALIKA_UPOZORNENIA, DLZKA_KARTY, DLZKA_OSVEDCENIA, naHex, type SpravaKlienta, type SpravaServera } from '../src/index'
import type { Nahoda } from './pomocky'

export function spravyKlienta(n: Nahoda): SpravaKlienta[] {
  const id = () => naHex(n.bajty(16))
  return [
    { typ: 'ahoj', protokol: 1, aplikacia: '1.0.0', osvedcenie: n.bajty(DLZKA_OSVEDCENIA), podpis: n.bajty(64) },
    {
      typ: 'zaloz', protokol: 1, aplikacia: '1.0.0-skuska.1', druh: 'rodina', karta: n.bajty(DLZKA_KARTY),
      osvedcenie: n.bajty(DLZKA_OSVEDCENIA), podpis: n.bajty(64), zaznamy: [n.bajty(300), n.bajty(163)],
    },
    { typ: 'posli', cislo: 7, okruh: 1, prilohy: { [id()]: [id(), id()], [id()]: [] }, obalky: [n.bajty(200), n.bajty(1)] },
    { typ: 'posli', cislo: 0xffffffff, okruh: 0, obalky: [] },
    { typ: 'daj', okruh: 0, od: 0, stopa: null },
    { typ: 'daj', okruh: 1, od: 9_000_000_000, stopa: naHex(n.bajty(8)) },
    { typ: 'clenstvo', n: 3, zaznam: n.bajty(300) },
    { typ: 'daj_clenstvo', od: 0 },
    { typ: 'epocha', okruh: 1, nova: 2, n: 5, baliky: [n.bajty(250)] },
    { typ: 'odovzdaj_okruh', okruh: 1, pre: id(), baliky: [n.bajty(250), n.bajty(250)] },
    { typ: 'daj_kluce', okruh: 0 },
    { typ: 'zablokuj', vyrok: n.bajty(132) },
    { typ: 'zmaz_prilohu', id: id() },
    { typ: 'zmaz_priestor', vyrok: n.bajty(137) },
    { typ: 'posli', cislo: 8, okruh: 0, zostava: true, obalky: [n.bajty(3)] },
    { typ: 'daj', okruh: 0, od: 5, stopa: naHex(n.bajty(8)), najviac: 20_000 },
    { typ: 'caka', okruh: 1, doky: [id()], pocet: 3, vek: 5_000, este: 60_000, kod: 1 },
    {
      typ: 'budiky',
      zoznamy: [
        { zariadenie: id(), adresa: 'https://web.push.apple.com/QGk3', kluc: n.bajty(65), ostavaju: [naHex(n.bajty(8))], nove: [{ id: naHex(n.bajty(8)), kedy: 1_800_000_000_000, listok: `${'a'.repeat(36)}.${'b'.repeat(150)}.${'c'.repeat(86)}` }] },
        { zariadenie: id(), adresa: null, kluc: null, ostavaju: [], nove: [] },
      ],
      upozornenia: [n.bajty(DLZKA_BALIKA_UPOZORNENIA)],
    },
  ]
}

export function spravyServera(n: Nahoda): SpravaServera[] {
  const id = () => naHex(n.bajty(16))
  const stopa = () => naHex(n.bajty(8))
  return [
    { typ: 'vyzva', nonce: n.bajty(32), generacia: null, cas_servera: 1_800_000_000_000, protokol_min: 1, protokol_max: 1, aplikacia_min: '0.1.0' },
    {
      typ: 'vitaj', generacia: id(), rola: 'hlavny', clenstvo_n: 4,
      okruhy: [{ okruh: 0, por_max: 10, epocha: 1 }, { okruh: 1, por_max: 0, epocha: null }],
      prilohy: false, kvoty: { zmeny: 1, zmeny_max: 5_000_000, prilohy: 0, prilohy_max: 10_000_000 },
      zariadenia: [{ zariadenie: id(), naposledy: 1 }, { zariadenie: id(), naposledy: 2, zablokovane: 3 }],
      chybaju_kluce: [{ clen: id(), okruh: 1 }],
    },
    { typ: 'prijate', cislo: 7, okruh: 0, vysledky: [{ dok: id(), por: 5 }, { dok: id(), kod: 'zmazany' }, { dok: null, kod: 'nespravne' }], stopa: stopa() },
    { typ: 'nove', okruh: 0, od: 6, stopa: stopa(), obalky: [n.bajty(150)] },
    { typ: 'zmeny', okruh: 0, od: 1, do: 0, koniec: true, stopa: null, obalky: [] },
    { typ: 'zmeny', okruh: 1, od: 1, do: 2, koniec: false, stopa: stopa(), obalky: [n.bajty(40), n.bajty(500)] },
    { typ: 'zaznamy', od: 0, zaznamy: [n.bajty(300)] },
    { typ: 'nova_epocha', okruh: 1, epocha: 3 },
    { typ: 'kluce', okruh: 0, epocha: 2, baliky: [n.bajty(200)] },
    { typ: 'nove_zariadenie', zariadenie: id() },
    { typ: 'hotovo', na: 'zablokuj' },
    { typ: 'pritomni', moje: 1, ini: 2 },
    { typ: 'predzvesti', zoznam: [] },
    { typ: 'predzvesti', zoznam: [{ zariadenie: id(), clen: id(), okruh: 0, doky: [], pocet: 1, od: 1_800_000_000_000, do: 1_800_000_010_000, kod: 42 }] },
    { typ: 'budiky_mam', zapisov: 3, zariadenia: [{ zariadenie: id(), odtlacok: stopa(), zruseny: false, dnes: 2, budiky: [stopa(), stopa()] }] },
    { typ: 'chyba', kod: 'epocha', na: 'posli', cislo: 7, okruh: 0, aktualna: null },
    { typ: 'chyba', kod: 'zablokovane', vyrok: n.bajty(132) },
    { typ: 'chyba', kod: 'preplnene', na: 'posli', cislo: 1, skus_po: 1_800_000_000_000 },
  ]
}
