// SPDX-License-Identifier: MPL-2.0
//
// Spojí otvorený účet s obalom vo Windows: ponuka pri hodinách, skratka na rýchly zápis, zavretie okna a ukončenie
// (docs/rozhodnutia/0015). Načíta sa až po otvorení aplikácie.

import type { Jadro } from '@poznamkovnik/jadro'
import { chod } from '../../lib/cesta.svelte'
import { ohlasNaPozadi, uzVie } from '../../lib/ohlas-na-pozadi'
import { ulozRozpisane } from '../../lib/rozpisane'
import { oznam } from '../../lib/toasty.svelte'
import { txt, vzhlad } from '../../lib/vzhlad.svelte'
import { platforma } from '../../platforma'
import type { Skratka } from '../../platforma'
import { textyV } from '../pripomienky/texty.svelte'
import { planNaposledy } from '../recepty/tyzden'
import { spustiListky } from './listky.svelte'
import { klavesy, KLUC_SKRATKY, PREDVOLENA } from './skratka'
import { pripravTexty, wtxt } from './texty.svelte'

const KLUC_ZAVRETIA = 'm12.zavrete'
const KLUC_OBSADENEJ = 'm12.obsadena'
/** Ako často sa skryté okno pozrie, čo pribudlo na iných zariadeniach. Stále spojenie by rodine tvrdilo, že sa niekto pozerá (0006). */
const NAVSTEVA = 15 * 60_000
const NAJDLHSIA_NAVSTEVA = 20_000
/** Ako často sa overí, že spojenie lístkov žije (rovnako často sa pýta aj samo), a za aký čas po skrytí okna; aplikácia ho vtedy chystá zavrieť. */
const DRZANIE = 15 * 60_000
const PO_SKRYTI = 4_000
/** Ako často sa skryté okno pozrie, či má o čom povedať. Číta len to, čo už v zariadení je. */
const HLASENIE = 20_000
/** Kto si zapol opakovanie nákupu, počuje ho rovnako často ako v otvorenom okne (Zvonenie.svelte). */
const POLHODINA = 30 * 60_000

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
    otvorHlavne({ druh, id }, karticka) {
      if (druh === 'pripomienky' || druh === 'dni') chod(druh)
      else if (druh === 'jedalnicek') {
        planNaposledy.ktory = id === 'rodina' ? 'rodina' : 'ja'
        chod('recepty', 'jedalnicek')
      } else if (druh === 'casti') chod('hry')
      else if (druh === 'nastenka' && karticka) chod('nastenka', id, 'tabula', karticka)
      else chod({ poznamka: 'poznamky', zoznam: 'nakupy', nastenka: 'nastenka', recept: 'recepty' }[druh], id)
      void windows.ukazOkno().catch(() => {})
    },
    otvorCast(kam) {
      chod(...kam.split('/'))
      void windows.ukazOkno().catch(() => {})
    },
    otvorVyber() {
      chod('nastavenia', 'plocha')
      void windows.ukazOkno().catch(() => {})
    },
    // Kto má kurzor v lístku, používa aplikáciu, aj keď je hlavné okno zavreté. Po odchode odíde hneď, čo ešte čakalo.
    priPraci(zacal) {
      if (!skryte()) return
      if (zacal) synchronizacia.teraz()
      else void ulozRozpisane().then(() => synchronizacia.odosli()).catch(() => {})
    },
  })

  const zrusSlova = $effect.root(() => {
    $effect(() => {
      windows.pripoj(
        { ...wtxt().ponuka, zapisat: txt().zapis.tlacidlo },
        {
          zapis: zapisat,
          zavrete: () => void prveZavretie().catch(() => {}),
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
  const navstevy = setInterval(() => void (listky.naPloche() || pozriSa().catch(() => {})), NAVSTEVA)

  /**
   * Na lístok na ploche sa niekto pozerá, aj keď je hlavné okno zavreté: spojenie preto ostáva otvorené a zmena z telefónu
   * je na ňom hneď. Nečinné spojenie stojí server štyri krátke otázky za hodinu (0023).
   */
  const drz = () => void (skryte() && listky.naPloche() && navigator.onLine && synchronizacia.teraz())
  const drzanie = setInterval(drz, DRZANIE)

  /** Čo pribudlo od rodiny, kým okno nevidno: vec v nákupe a pridelená pripomienka. V otvorenom okne to povie samo (0019, 0022). */
  let rad: Promise<unknown> = Promise.resolve()
  /** Po jednom: keby sa hlásenie stretlo so skrytím okna, povedalo by aj to, čo v okne práve bolo. */
  const poPoradi = (praca: () => Promise<unknown>) => (rad = rad.then(praca).catch(() => {}))
  let opakovatOd = Date.now() + POLHODINA
  async function povedzNove() {
    if (!skryte()) return
    const ohlas = async ({ hlasenia }: { readonly hlasenia: readonly { readonly nadpis: string; readonly text: string }[] }) => {
      for (const h of hlasenia) await windows!.povedz(h.nadpis, h.text, true)
    }
    const teraz = Date.now()
    if ((await ohlasNaPozadi(jadro, { ohlas }, await textyV(vzhlad.teraz.jazyk), teraz, teraz >= opakovatOd)) > 0) opakovatOd = teraz + POLHODINA
  }
  const hlasenie = setInterval(() => void poPoradi(povedzNove), HLASENIE)
  let poSkryti = setTimeout(drz, PO_SKRYTI)
  const zmenaOkna = () => {
    clearTimeout(poSkryti)
    if (!skryte()) return
    poSkryti = setTimeout(drz, PO_SKRYTI)
    // Čo v okne bolo, o tom už človek vie.
    opakovatOd = Date.now() + POLHODINA
    void poPoradi(() => uzVie(jadro))
  }
  document.addEventListener('visibilitychange', zmenaOkna)

  return () => {
    for (const c of [navstevy, drzanie, hlasenie]) clearInterval(c)
    clearTimeout(poSkryti)
    document.removeEventListener('visibilitychange', zmenaOkna)
    listky.koniec()
    zrusSlova()
    windows.odpoj()
  }
}
