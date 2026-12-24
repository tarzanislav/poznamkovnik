// SPDX-License-Identifier: MPL-2.0
// Čo sa dá s nápadom urobiť; rovnaké z okna, z týždenného prezretia aj z rýchleho zápisu.

import { type Cas, type Id, type Kolekcia, type Napad, pasmoZariadenia, type Poznamka, terminZCasu, zapisSpomienku } from '@poznamkovnik/jadro'
import { jadro, skus } from '../../lib/app.svelte'
import { chod } from '../../lib/cesta.svelte'
import { velkeZaciatocne } from '../../lib/text'
import { oznamSoSpat } from '../../lib/toasty.svelte'
import { zRychlehoZapisu } from '../poznamky/logika'
import { slovom } from '../pripomienky/ukony'
import { ntxt } from './texty.svelte'
import { KLUC_PREZRETIA, KLUC_SPOMIENOK, ZIADNE } from './zdroje.svelte'

export const napady = (): Kolekcia<Napad> => jadro().sukromny!.napady

/** „štvrtok 31. 12. 9:00“. */
export const casSlovom = (cas: Cas): string => slovom(terminZCasu(cas, pasmoZariadenia()))

/** `otvorit`: v ozname je aj Otvoriť; treba ho, keď sa zapisuje z inej obrazovky. */
export async function pridajNapad(text: string, otvorit = false): Promise<Napad | undefined> {
  const n = await skus(() => napady().pridaj({ text: velkeZaciatocne(text.trim()), stav: 'novy' }))
  if (n) oznamSoSpat(ntxt().zapis.pridany, { vrat: async () => void (await napady().zmaz(n.id)) }, 'pridane', undefined, otvorit ? () => chod('napady', n.id) : undefined)
  return n
}

export async function zahod(n: Napad): Promise<void> {
  const v = await skus(() => napady().zmaz(n.id))
  if (v) oznamSoSpat(ntxt().okno.zahodeny, v, 'zmazane', n.id)
}

export const ponechaj = (n: Napad) => skus(() => napady().uprav(n.id, { prezrety: Date.now() }))

/**
 * Z nápadu urobí poznámku a otvorí ju; nápad si pamätá, ktorá to je. Keď sa odkaz nezapíše, poznámka po sebe neostane.
 * Bez `prejdi` človek ostane, kde je, a poznámku mu ponúkne oznam.
 */
export async function rozpracuj(n: Pick<Napad, 'id' | 'text' | 'stav'>, prejdi = true): Promise<void> {
  const { poznamky } = jadro().sukromny!
  const p = await skus(async (): Promise<Poznamka> => {
    const nova = await poznamky.vytvor({ ...zRychlehoZapisu(n.text), zdroj: 'rucne' })
    try {
      await napady().uprav(n.id, { stav: 'rozpracovany', poznamka_id: nova.id })
    } catch (chyba) {
      await poznamky.zmaz(nova.id).catch(() => {})
      throw chyba
    }
    return nova
  })
  if (!p) return
  const vrat = async () => {
    await napady().uprav(n.id, { stav: n.stav, poznamka_id: null })
    await poznamky.zmaz(p.id)
    if (prejdi) chod('napady')
  }
  const otvor = () => chod('poznamky', p.id)
  if (prejdi) otvor()
  oznamSoSpat(ntxt().okno.vPoznamke, { vrat }, 'pridane', undefined, prejdi ? undefined : otvor)
}

// ─────────── toto zariadenie ───────────

/** „Teraz nie“: do ďalšieho týždenného prezretia sa karta neukáže. */
export const odlozPrezretie = (hranica: Cas) => skus(() => jadro().nastavenia.nastavZariadenie(KLUC_PREZRETIA, hranica))

/** Zapíše, že sa nápad dnes pripomenul, alebo že ho človek na dnes zavrel. */
export async function zapisUkazanu(id: Id, dnes: string, zavrete = false): Promise<void> {
  const { nastavenia } = jadro()
  const teraz = await nastavenia.zariadenie(KLUC_SPOMIENOK, ZIADNE).pripravene()
  await nastavenia.nastavZariadenie(KLUC_SPOMIENOK, { ...teraz, ukazane: zapisSpomienku(teraz.ukazane, id, dnes), ...(zavrete ? { zavrete: dnes } : {}) })
}
