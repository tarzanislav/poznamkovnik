// SPDX-License-Identifier: MPL-2.0
// Maľované zariadenia a súčiastky. Hadice kreslí kód, lebo farbou ukazujú tlak.

import { Maliar } from '../maliar.svelte'

export const malba = new Maliar({
  auto: 'hydro-auto', bremeno: 'hydro-bremeno', dosky: 'hydro-dosky', gula: 'hydro-gula', hadica: 'hydro-hadica', hlava: 'hydro-piest-hlava', koliesko: 'hydro-koliesko', kolieskoOtvorene: 'hydro-koliesko-otvorene',
  motor: 'obvod-motor', nadrz: 'hydro-nadrz', olej: 'hydro-olej', pilier: 'hydro-pilier', plosina: 'hydro-plosina', poistny: 'hydro-poistny', pumpa: 'hydro-pumpa', rozvadzac: 'hydro-rozvadzac', rucicka: 'hydro-rucicka',
  rucka: 'hydro-rucka', skrtenie: 'hydro-skrtenie', spatny: 'hydro-spatny', tlakomer: 'hydro-tlakomer', tyc: 'hydro-piest-tyc', vajcia: 'hydro-vajcia', vajciaRozbite: 'hydro-vajcia-rozbite', valec: 'hydro-valec', ventil: 'hydro-ventil',
  veza: 'hydro-veza', vrtula: 'obvod-vrtula',
})
