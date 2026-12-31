// SPDX-License-Identifier: MPL-2.0
// Stránka jedného lístka na ploche Windows (docs/rozhodnutia/0023). Má vlastnú zostavu (src-tauri/nastroje/web-windows.mjs);
// na webe ani v Androide nie je.
import '../styl/tokeny.css'
import '../styl/zaklad.css'
import '../styl/kontrast.css'
import { mount } from 'svelte'
import { spustiVzhlad } from '../lib/vzhlad.svelte'
import { pripravTexty } from '../moduly/windows/texty.svelte'
import Listok from './Listok.svelte'
import { povedz, pripoj } from './stav.svelte'

const TEXTOVE = 'input, textarea, [contenteditable=true]'

// Nové načítanie by zahodilo, čo sa ešte neuložilo, a tlač ani ukladanie stránky tu nemajú zmysel.
addEventListener('keydown', (e) => {
  const pismeno = (e.ctrlKey || e.metaKey) && !e.altKey && ['r', 'p', 's', 'u', 'g', 'f', 'j', 'w'].includes(e.key.toLowerCase())
  if (pismeno || /^F(3|5|7|12)$/.test(e.key) || (e.altKey && /^Arrow(Left|Right)$/.test(e.key))) e.preventDefault()
}, { capture: true })
// V ponuke pravého tlačidla je „Obnoviť“; pri písaní je v nej kopírovanie, tam ostáva.
addEventListener('contextmenu', (e) => !(e.target as Element).closest(TEXTOVE) && e.preventDefault())

addEventListener('focus', () => povedz({ co: 'praca', zacal: true }))
addEventListener('blur', () => povedz({ co: 'praca', zacal: false }))
// Hlavné okno podľa toho vie, že sa práve nemá samo obnoviť (lib/pokoj.ts). Stačí na začiatku a potom raz za chvíľu; posledná
// správa vždy hovorí, ako to ostalo.
let caka = false
let pribudlo = false
const dotyk = () => {
  if (caka) return void (pribudlo = true)
  caka = true
  pribudlo = false
  povedz({ co: 'dotyk', rozpisane: !!document.querySelector('input')?.value })
  setTimeout(() => {
    caka = false
    if (pribudlo) dotyk()
  }, 5_000)
}
for (const u of ['pointerdown', 'keydown', 'input', 'wheel']) addEventListener(u, dotyk, { capture: true, passive: true })

void Promise.all([spustiVzhlad(), pripravTexty()])
  .then(() => mount(Listok, { target: document.getElementById('app')! }))
  .then(pripoj)
