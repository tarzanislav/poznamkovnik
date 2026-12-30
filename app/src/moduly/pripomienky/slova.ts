// SPDX-License-Identifier: MPL-2.0
// Slová upozornení pre jadro, v jazyku zariadenia, ktorému sa upozornenie chystá. Bez platformy, aby ich vedela použiť aj
// práca na pozadí v Androide (pozadie.ts).

import type { TextyUpozorneni } from '@poznamkovnik/jadro'
import { txt, vzhlad } from '../../lib/vzhlad.svelte'
import { type Jazyk, JAZYKY } from '../../texty/jazyky'
import { textyV } from './texty.svelte'
import { slovaUpozorneni } from './upozornenie'

const KODY: Readonly<Record<Jazyk, string>> = { sk: 'sk-SK', cs: 'cs-CZ', en: 'en-GB', de: 'de-DE', ru: 'ru-RU' }

/** Jazyk, ktorý táto verzia nepozná, má zariadenie s novšou; lepšie po anglicky než nič. */
export async function slova(jazyk: string): Promise<TextyUpozorneni> {
  const znamy = JAZYKY.find((j) => j === jazyk) ?? 'en'
  return slovaUpozorneni(await textyV(znamy), znamy === vzhlad.teraz.jazyk ? txt().kod : KODY[znamy])
}
