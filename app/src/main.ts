import { mount } from 'svelte'
import App from './App.svelte'

const ciel = document.getElementById('app')
if (!ciel) throw new Error('Chýba prvok #app')

export default mount(App, { target: ciel })
