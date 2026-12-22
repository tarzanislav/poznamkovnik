// SPDX-License-Identifier: MPL-2.0
import './styl/tokeny.css'
import './styl/zaklad.css'
import './styl/kresba.css'
import { mount } from 'svelte'
import App from './App.svelte'
import { sledujVysku } from './lib/vyska'
import { spustiVzhlad } from './lib/vzhlad.svelte'

const ciel = document.getElementById('app')
if (!ciel) throw new Error('Chýba prvok #app')

spustiVzhlad()
sledujVysku()

export default mount(App, { target: ciel })
