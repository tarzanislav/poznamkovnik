// SPDX-License-Identifier: MPL-2.0
import type { StavSynchronizacie } from '@poznamkovnik/jadro'
import { posledneChyby } from '../../lib/chyby'
import { txt, vzhlad } from '../../lib/vzhlad.svelte'
import { platforma } from '../../platforma'
import { udajeOZariadeni } from './udaje'

/** Údaje o tomto zariadení, ako sú teraz. */
export const mojeUdaje = (sync?: StavSynchronizacie): string =>
  udajeOZariadeni(
    {
      verzia: platforma.verzia,
      platforma: platforma.platforma,
      agent: navigator.userAgent,
      dotyk: navigator.maxTouchPoints,
      vzhlad: vzhlad.teraz,
      ...(sync ? { sync } : {}),
      chyby: posledneChyby(),
    },
    txt(),
  )
