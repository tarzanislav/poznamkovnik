// SPDX-License-Identifier: MPL-2.0
//
// Práca na pozadí v aplikácii pre Android (0020). Systém zariadenie na chvíľu zobudí, táto stránka bez obrazovky otvorí
// to isté jadro ako aplikácia, dotiahne novinky, odovzdá telefónu, čo má byť na ploche a kedy čo zazvoní, a hneď zariadenie pustí. Beží len
// vtedy, keď aplikácia otvorená nie je; jadro smie bežať v zariadení raz (0002 §4.1).

import { otvorJadro } from '@poznamkovnik/jadro'
import { kniznica } from './lib/loro'
import { obnovPlochu } from './lib/nakup-na-ploche'
import { pripojVzhlad, spustiVzhlad, txt, vzhlad } from './lib/vzhlad.svelte'
import { slova } from './moduly/pripomienky/slova'
import { telefonAndroid, ukazPlochu, type Volaj, uschovaAndroid } from './platforma/android-most'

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

async function praca(): Promise<Record<string, unknown>> {
  await kniznica.priprav()
  const stav = await otvorJadro({
    server: __SYNC__, platforma: 'android', verziaAplikacie: __VERZIA__, nazovZariadenia: 'Android', uschova: uschovaAndroid(volaj), autor: '', kniznica,
    // Na upozornenie človek ťuká, len keď sa otvára aplikácia.
    telefon: telefonAndroid(volaj, () => () => {}).budiky,
  })
  if (stav.stav === 'prazdne') stav.zavri()
  if (stav.stav !== 'pripravene') return { stav: stav.stav }
  const { jadro } = stav
  try {
    // Jazyk a zápis času, aké má človek v aplikácii.
    await spustiVzhlad()
    await pripojVzhlad(jadro)
    const { dorucovanie, plan } = jadro.upozornenia
    dorucovanie.pripoj({ texty: slova, jazyk: () => vzhlad.teraz.jazyk })
    // Čo zaznelo alebo odložil človek bez aplikácie, sa tým dozvedia aj jeho ostatné zariadenia.
    await dorucovanie.ukazane([]).catch(() => {})
    const { jazyk, hodiny } = vzhlad.teraz
    const aktualne = await obnovPlochu(jadro, { ukaz: ukazPlochu(volaj) }, { t: txt(), jazyk, hodiny })
    // Neúplný plán by pripomienky z telefónu zmazal, preto sa čaká na všetky záznamy; odovzdá ho až predPozadim.
    const upozorneni = (await plan.pripravene()).length
    await jadro.synchronizacia.predPozadim({ zavriPo: 0 })
    return { stav: 'hotovo', aktualne, upozorneni }
  } finally {
    await jadro.zatvor()
  }
}

// Výsledok ide do záznamov telefónu, preto v ňom nikdy nie je obsah.
void praca()
  .catch((e: unknown) => ({ stav: 'chyba', kod: (e as { kod?: string }).kod ?? (e as Error).name }))
  .then((vysledok) => volaj('hotovo', { vysledok: JSON.stringify(vysledok) }))
