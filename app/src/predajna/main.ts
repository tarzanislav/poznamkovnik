// SPDX-License-Identifier: MPL-2.0
// Samostatná cvičná predajňa: aplikácia pre Android (predajna-android) a stránka pre interaktívnu tabuľu. Bez účtu, jadra
// a servera; zostavuje ju predajna-android/nastroje/web.mjs (docs/rozhodnutia/0034).
import '../styl/tokeny.css'
import '../styl/zaklad.css'
import '../styl/kontrast.css'
import { mount } from 'svelte'
import { spustiVzhlad } from '../lib/vzhlad.svelte'
import type { Okolie } from '../moduly/hry/pokladnik/pamat'
import Predajna from '../moduly/hry/pokladnik/Predajna.svelte'
import { pripravPredajnu } from '../moduly/hry/pokladnik/texty.svelte'
import { nechajSvietit, ulozSubor, vytlac } from './obal'
import { pamatZariadenia } from './pamat'

const [pamat] = await Promise.all([pamatZariadenia(), spustiVzhlad(), pripravPredajnu()])
const okolie: Okolie = { pamat, verzia: __VERZIA__, ulozSubor, vytlac, nechajSvietit }
mount(Predajna, { target: document.getElementById('app')!, props: { okolie } })
