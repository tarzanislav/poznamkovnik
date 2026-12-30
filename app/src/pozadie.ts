// SPDX-License-Identifier: MPL-2.0
//
// Práca na pozadí v aplikácii pre Android (0020). Systém zariadenie na chvíľu zobudí, táto stránka bez obrazovky otvorí
// to isté jadro ako aplikácia, dotiahne novinky, odovzdá telefónu, čo má byť na ploche, a hneď zariadenie pustí. Beží len
// vtedy, keď aplikácia otvorená nie je; jadro smie bežať v zariadení raz (0002 §4.1).

import { otvorJadro } from '@poznamkovnik/jadro'
import { kniznica } from './lib/loro'
import { type Volaj, uschovaAndroid } from './platforma/android-most'

/** Objekt, ktorý stránke dáva Pozadie.kt; iná adresa ho nedostane. */
declare const obal: { postMessage(sprava: string): void; onmessage: ((s: { readonly data: string }) => void) | null }

/** Toľko sa čaká na server. Celé zobudenie ukončí po 45 sekundách telefón. */
const NAJVIAC = 20_000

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
  const zaciatok = performance.now()
  const cas = () => Math.round(performance.now() - zaciatok)
  await kniznica.priprav()
  const kniznicaMs = cas()
  const stav = await otvorJadro({ server: __SYNC__, platforma: 'android', verziaAplikacie: __VERZIA__, nazovZariadenia: 'Android', uschova: uschovaAndroid(volaj), autor: '', kniznica })
  if (stav.stav === 'prazdne') stav.zavri()
  if (stav.stav !== 'pripravene') return { stav: stav.stav, ms: cas() }
  const { jadro } = stav
  const jadroMs = cas()
  try {
    const priestory = await jadro.priestory.pripravene()
    const aktualne = await Promise.all(priestory.map((p) => jadro.synchronizacia.dotiahni(p.kontext.id, NAJVIAC)))
    const siet = cas()
    const p = jadro.rodina.priestor.hodnota() ?? jadro.sukromny
    const zoznam = p?.zoznamy.predvoleny.hodnota()
    const veci = p === undefined || zoznam === undefined ? [] : await p.zoznamy.polozky(zoznam).pripravene()
    await volaj('plocha', { veci: veci.filter((v) => !v.odskrtnute).map((v) => v.nazov) })
    await jadro.synchronizacia.predPozadim({ zavriPo: 0 })
    return { stav: 'hotovo', kniznicaMs, jadroMs, siet, aktualne, veci: veci.length }
  } finally {
    await jadro.zatvor()
  }
}

void praca()
  .catch((e: unknown) => ({ stav: 'chyba', kod: (e as { kod?: string }).kod ?? (e as Error).name }))
  .then((vysledok) => volaj('hotovo', { vysledok: JSON.stringify(vysledok) }))
