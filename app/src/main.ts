// SPDX-License-Identifier: MPL-2.0
import './styl/tokeny.css'
import './styl/zaklad.css'
import './styl/kresba.css'
import './styl/kontrast.css'
import { mount } from 'svelte'
import App from './App.svelte'
import { sledujChyby } from './lib/chyby'
import { sledujPismoZariadenia } from './lib/pismo-zariadenia'
import { sledujVysku } from './lib/vyska'
import { spustiVzhlad } from './lib/vzhlad.svelte'

const ciel = document.getElementById('app')
if (!ciel) throw new Error('Chýba prvok #app')

sledujChyby()
sledujVysku()
sledujPismoZariadenia()
// Safari na iPhone ukáže stlačenie tlačidla (:active), len ak stránka počúva dotyk.
document.addEventListener('touchstart', () => {}, { passive: true })
// Najprv texty zvoleného jazyka, potom prvé vykreslenie, aby obrazovka nepreblikla v inom jazyku.
void spustiVzhlad().then(() => mount(App, { target: ciel }))
