// SPDX-License-Identifier: MPL-2.0
import './styl/tokeny.css'
import './styl/zaklad.css'
import './styl/kresba.css'
import './styl/kontrast.css'
import { mount } from 'svelte'
import App from './App.svelte'
import { pripravVopred } from './jadro-zdroj'
import { smieSamocinne, zapisSamocinne } from './lib/aktualizacia'
import { coRobiaIneOkna, spustiPokoj } from './lib/pokoj'
import { sledujChyby } from './lib/chyby'
import { sledujPismoZariadenia } from './lib/pismo-zariadenia'
import { sledujVysku } from './lib/vyska'
import { spustiVzhlad } from './lib/vzhlad.svelte'
import { platforma } from './platforma'

const ciel = document.getElementById('app')
if (!ciel) throw new Error('Chýba prvok #app')

pripravVopred()
sledujChyby()
sledujVysku()
sledujPismoZariadenia()
spustiPokoj()

/** Pri štarte človek ešte nič nerobí; stačí sa opýtať ostatných okien. Najviac raz za hodinu, nech nevznikne slučka. */
const smiePrevziat = async () =>
  smieSamocinne(sessionStorage, Date.now()) && !(await coRobiaIneOkna()) && zapisSamocinne(sessionStorage, Date.now())

// Safari na iPhone ukáže stlačenie tlačidla (:active), len ak stránka počúva dotyk.
document.addEventListener('touchstart', () => {}, { passive: true })
// Najprv texty zvoleného jazyka, potom prvé vykreslenie, aby obrazovka nepreblikla v inom jazyku.
void Promise.all([
  spustiVzhlad(),
  // Verzia, ktorá sa stiahla naposledy, sa prevezme skôr, než človek niečo uvidí. Keď sa to nepodarí, beží doterajšia.
  platforma.dokonciPriStarte?.(smiePrevziat).catch(() => {}),
]).then(() => mount(App, { target: ciel }))
