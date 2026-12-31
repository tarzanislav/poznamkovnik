// SPDX-License-Identifier: MPL-2.0
import type { Jadro, Recept } from '@poznamkovnik/jadro'
import { otvorNahradu } from '@poznamkovnik/jadro/nahrada'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { jadro, nastavJadro } from '../src/lib/app.svelte'
import { oznamy, zavriToast } from '../src/lib/toasty.svelte'
import { zlozZbierku } from '../src/moduly/recepty/zbierka'
import { ulozFotku } from '../src/moduly/recepty/fotka'
import { sk } from '../src/texty/fotky/sk'

vi.mock('../src/platforma', () => ({ platforma: {} }))
// Plátno je len v prehliadači; zmenšenie a skryté údaje skúša časť v4 Skúšobne.
vi.mock('../src/moduly/poznamky/fotky', async (povodne) => ({
  ...(await povodne<object>()),
  pripravFotku: async (f: File) => {
    if (f.name.startsWith('pokazena')) throw new Error('nedá sa otvoriť')
    return { obsah: f, nahlad: f, sirka: 4, vyska: 3 }
  },
}))

const subor = (meno: string, typ = 'image/jpeg'): File => new File([meno], meno, { type: typ })
const novy = { nazov: 'Lievance', porcie: 4, jedla_dna: [], stitky: [], suroviny: [], kroky: [] }
const teraz = (r: Recept): Recept => jadro().priestor(r.priestor)!.recepty.vlastne.hodnota().find((x) => x.id === r.id)!
const obsah = async (r: Recept): Promise<string[]> => Promise.all(teraz(r).prilohy.map(async (id) => (await jadro().prilohy.nahlad(id, r.id))!.text()))

describe('fotka receptu', () => {
  let r: Recept
  beforeEach(async () => {
    for (const t of oznamy.vsetky) zavriToast(t.id)
    const stav = await otvorNahradu({ oneskorenie: 0 })
    nastavJadro((stav as { jadro: Jadro }).jadro)
    await jadro().sukromny!.recepty.vlastne.pripravene()
    r = await jadro().sukromny!.recepty.vytvor(novy)
  })

  it('výmena nechá jedinú fotku a doterajšia zmizne, až keď je nová uložená', async () => {
    expect(r.prilohy).toEqual([])
    await ulozFotku(subor('prva.jpg'), r)
    expect(await obsah(r)).toEqual(['prva.jpg'])
    const [prva] = teraz(r).prilohy
    await ulozFotku(subor('druha.jpg'), teraz(r), prva)
    expect(await obsah(r)).toEqual(['druha.jpg'])
    expect(oznamy.vsetky).toEqual([])
  })

  it('súbor, ktorý sa neotvorí alebo nie je obrázok, doterajšiu fotku nezmaže a človek sa dozvie prečo', async () => {
    await ulozFotku(subor('prva.jpg'), r)
    const [prva] = teraz(r).prilohy
    await ulozFotku(subor('pokazena.jpg'), teraz(r), prva)
    await ulozFotku(subor('recept.pdf', 'application/pdf'), teraz(r), prva)
    expect(await obsah(r)).toEqual(['prva.jpg'])
    expect(oznamy.vsetky.map((t) => t.text.replaceAll('\u00a0', ' ')).sort()).toEqual([sk.neotvorila, sk.lenObrazky].sort())
  })

  it('recept zo zbierky fotku nemá a tá, ktorú dal človek inému receptu, pri ňom nie je', async () => {
    const zbierka = zlozZbierku({ a: { druh: 'hlavne', porcie: 4, minut: 10, vyskusane: false } }, { a: { nazov: 'A', suroviny: [], kroky: [] } }, 'x')
    expect(zbierka[0]!.prilohy).toEqual([])
    const iny = await jadro().sukromny!.recepty.vytvor(novy)
    await ulozFotku(subor('prva.jpg'), r)
    expect(teraz(iny).prilohy).toEqual([])
  })
})
