// SPDX-License-Identifier: MPL-2.0
//
// Spojí otvorený účet s obalom vo Windows: ponuka pri hodinách, skratka na rýchly zápis, zavretie okna a ukončenie
// (docs/rozhodnutia/0015). Načíta sa až po otvorení aplikácie.

import type { Jadro } from '@poznamkovnik/jadro'
import { chod } from '../../lib/cesta.svelte'
import { ulozRozpisane } from '../../lib/rozpisane'
import { oznam } from '../../lib/toasty.svelte'
import { txt } from '../../lib/vzhlad.svelte'
import { platforma } from '../../platforma'
import type { Skratka } from '../../platforma'
import { spustiListky } from './listky.svelte'
import { klavesy, KLUC_SKRATKY, PREDVOLENA } from './skratka'
import { pripravTexty, wtxt } from './texty.svelte'

const KLUC_ZAVRETIA = 'm12.zavrete'
const KLUC_OBSADENEJ = 'm12.obsadena'
/** Ako často sa skryté okno pozrie, čo pribudlo na iných zariadeniach. Stále spojenie by rodine tvrdilo, že sa niekto pozerá (0006). */
const NAVSTEVA = 15 * 60_000
const NAJDLHSIA_NAVSTEVA = 20_000

const pockaj = (ms: number) => new Promise((s) => setTimeout(s, ms))
export const menoSkratky = (s: Skratka): string => klavesy(s, wtxt().nastavenie.medzernik, txt().kod.startsWith('de')).join(' + ')

/** Vracia odpojenie. */
export async function pripoj(jadro: Jadro, zapisat: () => void): Promise<() => void> {
  await pripravTexty()
  const { windows } = platforma
  if (!windows) return () => {}
  const { nastavenia, synchronizacia } = jadro

  async function prveZavretie() {
    const uzVie = nastavenia.zariadenie(KLUC_ZAVRETIA, false)
    if (await uzVie.pripravene()) return
    await nastavenia.nastavZariadenie(KLUC_ZAVRETIA, true)
    // Kto má oznámenia vypnuté, dočíta sa to, keď okno znova otvorí.
    if ((await windows!.povedz(txt().aplikacia, wtxt().zavrete)) !== 'hotovo') oznam(wtxt().zavrete, { trvaly: true })
  }

  const listky = spustiListky(jadro, {
    otvorHlavne({ druh, id }) {
      chod(druh === 'poznamka' ? 'poznamky' : 'nakupy', id)
      void windows.ukazOkno().catch(() => {})
    },
    // Kto má kurzor v lístku, používa aplikáciu, aj keď je hlavné okno zavreté: spojenie sa otvorí a po odchode zavrie
    // ako po zavretí okna (App.svelte). Inak by nákup z lístka odišiel až o štvrť hodiny.
    priPraci(zacal) {
      if (!skryte()) return
      if (zacal) synchronizacia.teraz()
      else void ulozRozpisane().then(() => synchronizacia.predPozadim()).catch(() => {})
    },
  })

  const zrusSlova = $effect.root(() => {
    $effect(() => {
      windows.pripoj(
        { ...wtxt().ponuka, zapisat: txt().zapis.tlacidlo },
        {
          zapis: zapisat,
          zavrete: () => void prveZavretie().catch(() => {}),
          listky: listky.zmeny,
          // Rozpísané sa uloží do zariadenia vždy; odoslanie má najviac tri sekundy, zvyšok odíde nabudúce.
          koniec: () => Promise.race([ulozRozpisane(), pockaj(3000)]).then(() => synchronizacia.predPozadim({ zavriPo: 0 })),
        },
      )
    })
  })

  async function nastavSkratku() {
    const s = await nastavenia.zariadenie<Skratka | null>(KLUC_SKRATKY, PREDVOLENA).pripravene()
    if (s === null || (await windows!.skratka(s)) !== 'obsadena') return
    // Raz pre každú skratku; v Nastaveniach to svieti stále.
    const meno = menoSkratky(s)
    if ((await nastavenia.zariadenie(KLUC_OBSADENEJ, '').pripravene()) === meno) return
    await nastavenia.nastavZariadenie(KLUC_OBSADENEJ, meno)
    oznam(wtxt().nastavenie.obsadena(meno), { trvaly: true, akcia: { text: txt().moduly.nastavenia, spusti: () => chod('nastavenia') } })
  }
  void nastavSkratku().catch(() => {})

  const skryte = () => document.visibilityState !== 'visible'
  /** Krátka návšteva servera, aby zazvonila aj pripomienka z telefónu. Potom sa spojenie zavrie. */
  async function pozriSa() {
    if (!skryte() || listky.pracuje() || !navigator.onLine) return
    synchronizacia.teraz()
    await Promise.all(jadro.priestory.hodnota().map((p) => synchronizacia.dotiahni(p.info.hodnota().id, NAJDLHSIA_NAVSTEVA)))
    if (skryte() && !listky.pracuje()) await synchronizacia.predPozadim({ zavriPo: 0 })
  }
  const navstevy = setInterval(() => void pozriSa().catch(() => {}), NAVSTEVA)

  return () => {
    clearInterval(navstevy)
    listky.koniec()
    zrusSlova()
    windows.odpoj()
  }
}
