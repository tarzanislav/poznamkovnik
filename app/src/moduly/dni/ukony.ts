// SPDX-License-Identifier: MPL-2.0
// Čo sa dá s ľuďmi, dňami a darčekmi urobiť. Všetko je len v mojom priestore.

import type { Darcek, Id, Kolekcia, Ludia, Mena, Novy, Osoba, PlanDarcekov, Prilezitost, Zaznam } from '@poznamkovnik/jadro'
import { jadro, skus } from '../../lib/app.svelte'
import { chod } from '../../lib/cesta.svelte'
import { oznamSoSpat } from '../../lib/toasty.svelte'
import { vzhlad } from '../../lib/vzhlad.svelte'
import { KLUC_KRAJINY, krajinaPodla } from '../prehlad/logika'
import { celeMeno, dalsiStav } from './logika'
import { jeKrajinaMenin, type KrajinaMenin, meninyDo } from './meniny'
import { rozpoznajDarcek, type RozpoznanyClovek, type RozpoznanyDen } from './rozpoznaj'
import { dtxt } from './texty.svelte'

export const ludia = (): Ludia => jadro().sukromny!.ludia

/** Krajina, ktorú si človek zvolil v Prehľade, inak podľa jazyka; `undefined`, keď pre ňu kalendár menín nemáme. */
export async function mojaKrajina(): Promise<KrajinaMenin | undefined> {
  const k = krajinaPodla(await jadro().nastavenia.zariadenie<string | null>(KLUC_KRAJINY, null).pripravene(), vzhlad.teraz.jazyk, navigator.languages ?? [])
  return jeKrajinaMenin(k) ? k : undefined
}
/** V Česku sa platí korunami, inde eurom; pri každej cene sa to dá zmeniť. */
export const mojaMena = (): Mena => (vzhlad.teraz.jazyk === 'cs' ? 'CZK' : 'EUR')

/** `kam`: v ozname je aj Otvoriť a vedie tam; treba ho, keď sa zapisuje z inej obrazovky. */
async function pridaj<T extends Zaznam>(k: Kolekcia<T>, novy: Novy<T>, nazov: string, kam?: (z: T) => Id): Promise<T | undefined> {
  const z = await skus(() => k.pridaj(novy))
  if (z) oznamSoSpat(dtxt().zapis.pridane(nazov), { vrat: async () => void (await k.zmaz(z.id)) }, 'pridane', undefined, kam && (() => chod('dni', kam(z))))
  return z
}

export function novyClovek(r: RozpoznanyClovek, krajina: KrajinaMenin | undefined): Novy<Osoba> {
  const { meno, priezvisko, vztah, narodeniny, rok, meniny } = r
  return { meno, priezvisko, vztah, narodeniny, rok_narodenia: rok, ...meninyDo(meno, krajina), ...(meniny ? { meniny_rucne: [meniny] } : {}) }
}
export const pridajCloveka = (n: Novy<Osoba>, otvorit = false): Promise<Osoba | undefined> => pridaj(ludia().osoby, n, celeMeno(n), otvorit ? (z) => z.id : undefined)
export const pridajDen = (n: Novy<Prilezitost>, otvorit = false): Promise<Prilezitost | undefined> => pridaj(ludia().prilezitosti, n, n.nazov, otvorit ? (z) => z.osoba ?? z.id : undefined)
export const zoRiadka = (r: RozpoznanyDen): Novy<Prilezitost> => ({ druh: r.druh, nazov: r.nazov, den: r.den!, rok: r.rok })

export async function zmaz<T extends Zaznam>(k: Kolekcia<T>, id: Id, nazov: string): Promise<void> {
  const v = await skus(() => k.zmaz(id))
  if (v) oznamSoSpat(dtxt().clovek.zmazane(nazov), v, 'zmazane', id)
}

// ─────────── darčeky ───────────

export async function pridajNapad(osoba: Id, text: string, plan?: Id): Promise<Darcek | undefined> {
  const { nazov, cena, mena } = rozpoznajDarcek(text)
  return skus(() => ludia().darceky.pridaj({ osoba, plan, nazov, cena, mena, stav: 'napad' }))
}

/** Posunie darček o krok. Kúpený dostane tento rok, aby sa neskôr vedelo, kedy sa čo darovalo. */
export async function posun(d: Darcek): Promise<void> {
  const stav = dalsiStav(d.stav)
  if (!stav) return
  const { darceky } = ludia()
  const ok = await skus(() => darceky.uprav(d.id, { stav, ...(stav === 'odovzdane' || d.rok === undefined ? { rok: new Date().getFullYear() } : {}) }).then(() => true))
  if (ok) oznamSoSpat(`${dtxt().darceky.dalsi[d.stav as 'napad']}: ${d.nazov}`, { vrat: () => darceky.uprav(d.id, { stav: d.stav, rok: d.rok ?? null }) }, 'pridane')
}

/** Do môjho nákupného zoznamu, nikdy do spoločného: tam by darček videl aj ten, pre koho je. */
export async function doNakupu(d: Darcek): Promise<void> {
  const v = await skus(async () => {
    const { pridajNaZoznam } = await import('../nakupy/pridanie')
    const moj = jadro().sukromny!
    return pridajNaZoznam(moj, await moj.zoznamy.predvoleny.pripravene(), [{ nazov: d.nazov }], 'darcek')
  })
  if (v) oznamSoSpat(dtxt().darceky.vNakupe(d.nazov), v, 'pridane')
}

export const pridajPlan = (n: Novy<PlanDarcekov>): Promise<PlanDarcekov | undefined> => pridaj(ludia().plany, n, n.sezona)
