// SPDX-License-Identifier: MPL-2.0
//
// Spojí jadro s prehliadačom: slová upozornení, povolenie a čo zaznelo, kým bola aplikácia zavretá. Načíta sa hneď po
// otvorení aplikácie; na nič sa nepýta a bez zapnutia na tomto zariadení len chystá upozornenia pre ostatné moje.

import type { Jadro } from '@poznamkovnik/jadro'
import { chod, rozober } from '../../lib/cesta.svelte'
import { jeOkno } from '../../lib/pokoj'
import { txt, vzhlad } from '../../lib/vzhlad.svelte'
import { platforma } from '../../platforma'
import { type Jazyk, JAZYKY } from '../../texty/jazyky'
import { textyV } from './texty.svelte'
import { slovaUpozorneni } from './upozornenie'

const KODY: Readonly<Record<Jazyk, string>> = { sk: 'sk-SK', cs: 'cs-CZ', en: 'en-GB', de: 'de-DE', ru: 'ru-RU' }

/** Jazyk, ktorý táto verzia nepozná, má zariadenie s novšou; lepšie po anglicky než nič. */
async function slova(jazyk: string) {
  const znamy = JAZYKY.find((j) => j === jazyk) ?? 'en'
  return slovaUpozorneni(await textyV(znamy), znamy === vzhlad.teraz.jazyk ? txt().kod : KODY[znamy])
}

let ohlasovanie = Promise.resolve()
/** Povie jadru, čo ukázal systém bez aplikácie, aby to nezaznelo druhý raz. Kto sa opýta uprostred, počká. */
export const ohlasUkazane = (jadro: Jadro): Promise<void> =>
  (ohlasovanie = ohlasovanie
    .then(() => platforma.ukazane?.())
    .then((co) => jadro.upozornenia.dorucovanie.ukazane(co ?? []))
    .catch(() => {}))

/** Prejde na vec z upozornenia; kým má človek otvorené okno, počká. */
function prejdi(modul: string, ...casti: readonly string[]): void {
  if (jeOkno()) setTimeout(() => prejdi(modul, ...casti), 500)
  else chod(modul, ...casti)
}

/** Telefón vráti to, čo dostal v pláne: Id pripomienky alebo celú cestu, keď upozornenie pripomienka nie je. */
function otvorZaznam(kam: string): void {
  if (!kam.includes('/') && kam !== 'dni' && kam !== 'napady') return prejdi('pripomienky', ...(kam ? [kam] : []))
  const { modul, casti } = rozober(kam)
  prejdi(modul, ...casti)
}

/** Vracia odpojenie. */
export function pripojDorucovanie(jadro: Jadro): () => void {
  const { dorucovanie } = jadro.upozornenia
  const { webPush, telefon } = platforma
  dorucovanie.pripoj({ texty: slova, jazyk: () => vzhlad.teraz.jazyk, ...(webPush ? { push: webPush.push } : {}) })
  if (telefon) return telefon.pocuvaj({ ukazane: () => void ohlasUkazane(jadro), otvor: (kam) => otvorZaznam(kam) })
  if (!webPush) return () => {}
  const zrus = [
    webPush.pocuvaj({
      ukazane: () => void ohlasUkazane(jadro),
      otvor: (kam) => {
        const { modul, casti } = rozober(kam)
        // Výzva „Otvor Poznámkovník“ nikam nevedie, stačí, že je aplikácia vpredu.
        if (modul) prejdi(modul, ...casti)
      },
    }),
    dorucovanie.stav.subscribe((s) => {
      if (s.stav === 'zapnute') void slova(vzhlad.teraz.jazyk).then((t) => webPush.ulozVyzvu(t.vyzva)).catch(() => {})
    }),
  ]
  return () => zrus.forEach((f) => f())
}
