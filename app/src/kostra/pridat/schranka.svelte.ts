// SPDX-License-Identifier: MPL-2.0
// „Vložiť skopírované“, Ctrl + V mimo poľa a pretiahnutie myšou. Schránka sa číta len po ťuknutí, nikdy sama.

import { mount } from 'svelte'
import { oznam, zavriToast } from '../../lib/toasty.svelte'
import { pocas } from '../../lib/pokoj'
import { premietanie } from '../../lib/premietanie.svelte'
import { prijmi } from '../../lib/prijate.svelte'
import { obrazky, zoSchranky } from '../../moduly/poznamky/fotky'
import { videna } from '../../moduly/nastenka/videna'
import type { Prijate } from '../../platforma/rozhranie'
import { kodyZObrazka } from './kod-z-obrazka'
import type { VidenaNastenka } from '../../moduly/nastenka/zdroje.svelte'
import Pretiahnutie from './Pretiahnutie.svelte'
import { pdtxt } from './texty.svelte'
import { naNastenku } from './uloz'
import { NA_KARTICKU, NAJVIAC_ZNAKOV, vecZTextu } from './veci'

/** Čo je v schránke pri vložení alebo v ruke pri pretiahnutí; HTML sa nečíta. `undefined`: nič, s čím si vieme poradiť. */
export function zPrenosu(d: Pick<DataTransfer, 'files' | 'getData'> | null): Prijate | undefined {
  if (!d) return undefined
  const fotky = zoSchranky(d)
  if (fotky.length > 0) return { text: '', fotky }
  // Odkaz pretiahnutý z riadku s adresou alebo zo stránky; zoznam adries môže mať komentáre začínajúce mriežkou.
  const adresa = d.getData('text/uri-list').split(/\r?\n/u).find((r) => r && !r.startsWith('#')) ?? ''
  const text = (d.getData('text/plain') || adresa).slice(0, NAJVIAC_ZNAKOV)
  return text.trim() ? { text } : undefined
}

/** Kto sa pozerá na nástenku, už povedal, kam; len keď je na obrázku kód, treba sa opýtať, čo z toho chce. */
export async function zachyt(co: Prijate): Promise<void> {
  const v = videna.teraz
  if (!v) return prijmi(co)
  // Dvanásťmegapixelová fotka sa zmenšuje aj sekundu; človek má vidieť, že sa niečo deje.
  const priebeh = co.fotky && oznam(pdtxt().uklada, { trvaly: true })
  const hotovo = await pocas('fotka', () => naVidenu(co, v)).catch(() => false)
  if (priebeh !== undefined) zavriToast(priebeh)
  if (!hotovo) prijmi(co)
}

/** `false`: rozhodnúť musí človek v okne. Pri obrázku s kódom to, čo z neho chce; čo sa nezmestilo alebo neuložilo, skúsi znova; čo sa neotvorilo, okno povie a zavrie sa. */
async function naVidenu(co: Prijate, v: VidenaNastenka): Promise<boolean> {
  const fotky = await co.fotky
  const kody = fotky?.length === 1 ? await kodyZObrazka(fotky[0]!) : []
  if (!kody || kody.length > 0) return false
  const vec = fotky ? ({ druh: 'fotka', text: co.text, fotky } as const) : vecZTextu(co.text)
  if (!vec || (vec.druh === 'text' && vec.text.length > NA_KARTICKU)) return false
  return naNastenku(vec, { priestor: v.priestor, nastenka: v.nastenka.id, spolocna: v.spolocna })
}

const jePole = (p: EventTarget | null): boolean => p instanceof Element && p.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])') !== null
const smie = (): boolean => !premietanie.ide && !document.querySelector('dialog[open]')

/** Pripojí sa raz a platí, kým je okno otvorené. Čo si vybavila obrazovka sama (fotka v otvorenej poznámke), sem už nepríde. */
let pripojene = false
export function pocuvaj(): void {
  if (pripojene) return
  pripojene = true
  const stav = $state({ taha: false })
  /** Ťahá sa niečo z našej stránky: odkaz v menu alebo obrázok; to nie je nič nové. */
  let vlastne = false
  let mimo: ReturnType<typeof setTimeout> | undefined
  mount(Pretiahnutie, { target: document.body, props: { stav } })

  addEventListener('paste', (e) => {
    if (e.defaultPrevented) return
    const pole = jePole(e.target)
    // Do poľa sa vkladá ako vždy. Len obrázok, s ktorým by si pole rýchleho zápisu neporadilo, ide do výberu.
    if (pole ? !(e.target as Element).closest('[data-prijima]') : !smie()) return
    const co = zPrenosu(e.clipboardData)
    if (!co || (pole && !co.fotky)) return
    e.preventDefault()
    if (pole) prijmi(co)
    else void zachyt(co)
  })

  addEventListener('dragstart', () => (vlastne = true), true)
  addEventListener('dragend', () => (vlastne = false), true)
  const nesie = (e: DragEvent): boolean => !vlastne && !e.defaultPrevented && !jePole(e.target) && smie() && (e.dataTransfer?.types ?? []).some((t) => ['Files', 'text/uri-list', 'text/plain'].includes(t))
  addEventListener('dragover', (e) => {
    const ano = nesie(e)
    stav.taha = ano
    if (!ano) return
    e.preventDefault()
    e.dataTransfer!.dropEffect = 'copy'
    clearTimeout(mimo)
    // Odchod z okna každý prehliadač hlási inak; keď sa nad ním nič nehýbe, nápis zmizne.
    mimo = setTimeout(() => (stav.taha = false), 700)
  })
  addEventListener('drop', (e) => {
    stav.taha = false
    if (!nesie(e)) return
    e.preventDefault()
    const subory = [...e.dataTransfer!.files]
    const co = zPrenosu(e.dataTransfer)
    if (subory.length > 0 && !co?.text && obrazky(subory).length === 0) return void oznam(pdtxt().neznamy)
    if (co) void zachyt(co)
  })
}
