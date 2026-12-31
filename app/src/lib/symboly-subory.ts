// SPDX-License-Identifier: MPL-2.0
// Adresy obrázkov k symbolom; zvlášť, aby ich zoznam nebol v prvej obrazovke.

import type { MenoSymbolu } from './symboly'

const subory = import.meta.glob<string>('../obrazky/symbol-*.webp', { eager: true, query: '?url', import: 'default' })
export const SUBORY_SYMBOLOV = Object.fromEntries(Object.entries(subory).map(([k, v]) => [k.slice('../obrazky/symbol-'.length, -'.webp'.length), v])) as Readonly<Record<MenoSymbolu, string>>
