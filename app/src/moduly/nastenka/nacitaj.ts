// SPDX-License-Identifier: MPL-2.0
import { pripravTexty as pripravTextyPridania } from '../../kostra/pridat/texty.svelte'
import { pripravTexty as pripravTextyPripomienok } from '../pripomienky/texty.svelte'
import { pripravTexty as pripravTextyReceptov } from '../recepty/texty.svelte'
import { pripravTexty } from './texty.svelte'

/** Obrazovka spolu s textami; pripnutá pripomienka, dôležitý deň a jedálniček hovoria rovnako ako vo svojej časti. */
export const nacitaj = () => Promise.all([import('./Nastenka.svelte'), pripravTexty(), pripravTextyPridania(), pripravTextyPripomienok(), pripravTextyReceptov()]).then(([m]) => m.default)
/** Úkony pre iné časti aplikácie: „Pripnúť na nástenku“ a rýchly zápis. */
export const nacitajUkony = () => Promise.all([import('./ukony'), pripravTexty()]).then(([m]) => m)
const sVyzvami = <T>(co: Promise<{ readonly default: T }>): Promise<T> => Promise.all([co, import('./vyzvy/texty.svelte').then((t) => t.pripravVyzvy())]).then(([m]) => m.default)
/** Výzvy majú vlastný súbor aj úlohy; stiahne ich, kto nejakú má alebo si ju vyberá. */
export const nacitajKartickuVyzvy = () => sVyzvami(import('./vyzvy/Vyzva.svelte'))
export const nacitajOknaVyziev = () => Promise.all([sVyzvami(import('./vyzvy/OknoVyzvy.svelte')), sVyzvami(import('./vyzvy/OknoVyberu.svelte'))]).then(([OknoVyzvy, OknoVyberu]) => ({ OknoVyzvy, OknoVyberu }))
/** Úloha mojej výzvy na Prehľade; až keď človek nejakú výzvu má. */
export const nacitajVyzvuNaPrehlad = async () => {
  const [riadok, vyzvy, texty] = await Promise.all([import('./vyzvy/VyzvaNaPrehlade.svelte'), import('../../lib/vyzvy'), import('./vyzvy/texty.svelte'), pripravTexty()])
  await texty.pripravVyzvy()
  return { Obsah: riadok.default, vyzvaNaDnes: vyzvy.vyzvaNaDnes }
}
/** Pochvaly pre mňa na Prehľade; sťahujú sa, až keď nejaká je. */
export const nacitajPochvaly = () => Promise.all([import('./PochvalyNaPrehlade.svelte'), pripravTexty()]).then(([m]) => m.default)
