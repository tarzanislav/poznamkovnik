// SPDX-License-Identifier: MPL-2.0
import { pripravTexty } from './texty.svelte'

/** Fotky v otvorenej poznámke; sťahujú sa až s prvou z nich. */
export const nacitajFotky = async () => {
  const [m] = await Promise.all([import('./Fotky.svelte'), pripravTexty()])
  return m.default
}
export const nacitajPrezerac = async () => {
  const [m] = await Promise.all([import('./Prezerac.svelte'), pripravTexty()])
  return m.default
}
/** Pridanie fotiek a jeho hlásenia. */
export const nacitajPridanie = async () => {
  const [m] = await Promise.all([import('./pridaj'), pripravTexty()])
  return m.pridajFotky
}
/** Poznámka rovno s fotkou, na nástenku. */
export const nacitajZalozenie = async () => {
  const [m] = await Promise.all([import('./pridaj'), pripravTexty()])
  return m.zalozSFotkou
}
