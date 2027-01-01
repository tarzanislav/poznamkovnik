// SPDX-License-Identifier: MPL-2.0
// Maľované súčiastky; značky v schéme sa kreslia v kóde.

import { Maliar } from '../maliar.svelte'

export const malba = new Maliar({
  bateria: 'obvod-bateria', ziarovka: 'obvod-ziarovka', svieti: 'obvod-ziarovka-svieti', vypinac: 'obvod-vypinac-podlozka', prepinac: 'obvod-prepinac-podlozka', pakaZapnuta: 'obvod-paka-zapnuta', pakaVypnuta: 'obvod-paka-vypnuta',
  pakaModra: 'obvod-paka-modra', odpor: 'obvod-odpor', led: 'obvod-led', ledSvieti: 'obvod-led-svieti', motor: 'obvod-motor', vrtula: 'obvod-vrtula', bzuciak: 'obvod-bzuciak', poistka: 'obvod-poistka',
})
