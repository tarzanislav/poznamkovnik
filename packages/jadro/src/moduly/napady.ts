// SPDX-License-Identifier: MPL-2.0
//
// Nápady (0001 §5, M9): jedna kolekcia v jednom dokumente súkromného priestoru.

import { bezPrazdnych, cisloAleboNic, text, textAleboNic } from '../dokumenty/polia'
import { overNapad } from '../napady/zaznamy'
import { type Napad, STAVY_NAPADU } from '../rozhranie'
import { KolekciaLoro, type PopisKolekcie } from './kolekcia'
import { jedinyDokument, type KontextPriestoru } from './kontext'

export const DOKUMENT_NAPADOV = 'napady'

const POPIS: PopisKolekcie<Napad> = {
  dokument: DOKUMENT_NAPADOV,
  koren: 'napady',
  polia: ['text', 'stav', 'pripomenut', 'prezrety', 'poznamka_id'],
  zoSurovych: (s) =>
    bezPrazdnych({
      text: text(s['text']),
      // Stav z novšej verzie sa ukáže medzi novými; v dátach ostáva, kým ho človek nezmení (0001 §7).
      stav: STAVY_NAPADU.find((x) => x === s['stav']) ?? 'novy',
      pripomenut: cisloAleboNic(s['pripomenut']),
      prezrety: cisloAleboNic(s['prezrety']),
      poznamka_id: textAleboNic(s['poznamka_id']),
    }),
  over: overNapad,
}

export const napadyJadra = (k: KontextPriestoru, vCieli: (priestor: string) => KolekciaLoro<Napad> | undefined): KolekciaLoro<Napad> =>
  new KolekciaLoro(k, POPIS, jedinyDokument(k, 0, DOKUMENT_NAPADOV), vCieli)
