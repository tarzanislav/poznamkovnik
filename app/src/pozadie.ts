// SPDX-License-Identifier: MPL-2.0
//
// Práca na pozadí v aplikácii pre Android (0020). Systém zariadenie na chvíľu zobudí, táto stránka bez obrazovky otvorí
// to isté jadro ako aplikácia, dotiahne novinky, odovzdá telefónu, čo má byť na ploche, a hneď zariadenie pustí. Beží len
// vtedy, keď aplikácia otvorená nie je; jadro smie bežať v zariadení raz (0002 §4.1).

import { otvorJadro, type Jadro } from '@poznamkovnik/jadro'
import { kniznica } from './lib/loro'
import { obnovPlochu, type Slova } from './lib/nakup-na-ploche'
import { ukazPlochu, type Volaj, uschovaAndroid } from './platforma/android-most'
import { type Jazyk, JAZYKY, jazykZariadenia, kodPreZariadenie } from './texty/jazyky'
import { sk, type Texty } from './texty/sk'

/** Objekt, ktorý stránke dáva Pozadie.kt; iná adresa ho nedostane. */
declare const obal: { postMessage(sprava: string): void; onmessage: ((s: { readonly data: string }) => void) | null }

const cakaju = new Map<number, { ok(v: unknown): void; zle(e: unknown): void }>()
let cislo = 0
obal.onmessage = ({ data }) => {
  const { id, ok, kod } = JSON.parse(data) as { id: number; ok?: unknown; kod?: string }
  const c = cakaju.get(id)
  cakaju.delete(id)
  if (kod === undefined) c?.ok(ok)
  else c?.zle(Object.assign(new Error(kod), { code: kod }))
}
const volaj: Volaj = <T>(prikaz: string, argumenty?: Record<string, unknown>) =>
  new Promise<T>((ok, zle) => {
    cakaju.set(++cislo, { ok: ok as (v: unknown) => void, zle })
    obal.postMessage(JSON.stringify({ id: cislo, prikaz, argumenty }))
  })

const TEXTY: Readonly<Record<Exclude<Jazyk, 'sk'>, () => Promise<Texty>>> = {
  cs: () => import('./texty/cs').then((m) => m.cs),
  en: () => import('./texty/en').then((m) => m.en),
  de: () => import('./texty/de').then((m) => m.de),
  ru: () => import('./texty/ru').then((m) => m.ru),
}

/** Jazyk a zápis času, aké má človek v aplikácii (`m0.vzhlad` v lib/vzhlad.svelte.ts). */
async function slova(jadro: Jadro): Promise<Slova> {
  const v = ((await jadro.nastavenia.zariadenie<unknown>('m0.vzhlad', null).pripravene()) ?? {}) as { readonly jazyk?: unknown; readonly hodiny?: unknown }
  const jazyk = JAZYKY.find((j) => j === v.jazyk) ?? jazykZariadenia(navigator.languages)
  const t = jazyk === 'sk' ? sk : await TEXTY[jazyk]()
  return { t: { ...t, kod: kodPreZariadenie(jazyk, t.kod, navigator.languages) }, jazyk, hodiny: v.hodiny === '12' ? '12' : '24' }
}

async function praca(): Promise<Record<string, unknown>> {
  await kniznica.priprav()
  const stav = await otvorJadro({ server: __SYNC__, platforma: 'android', verziaAplikacie: __VERZIA__, nazovZariadenia: 'Android', uschova: uschovaAndroid(volaj), autor: '', kniznica })
  if (stav.stav === 'prazdne') stav.zavri()
  if (stav.stav !== 'pripravene') return { stav: stav.stav }
  const { jadro } = stav
  try {
    const aktualne = await obnovPlochu(jadro, { ukaz: ukazPlochu(volaj) }, await slova(jadro))
    await jadro.synchronizacia.predPozadim({ zavriPo: 0 })
    return { stav: 'hotovo', aktualne }
  } finally {
    await jadro.zatvor()
  }
}

// Výsledok ide do záznamov telefónu, preto v ňom nikdy nie je obsah.
void praca()
  .catch((e: unknown) => ({ stav: 'chyba', kod: (e as { kod?: string }).kod ?? (e as Error).name }))
  .then((vysledok) => volaj('hotovo', { vysledok: JSON.stringify(vysledok) }))
