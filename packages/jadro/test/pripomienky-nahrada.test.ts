// SPDX-License-Identifier: MPL-2.0
import { describe, expect, test } from 'vitest'
import { otvorNahradu, ovladanieNahrady } from '../src/nahrada'
import { casTerminu, pasmoZariadenia, terminZCasu } from '../src/pripomienky'
import type { Jadro, Novy, Pripomienka, UdalostJadra } from '../src/rozhranie'

/** 23. 12. 2026, 13:00 UTC */
const TERAZ = Date.UTC(2026, 11, 23, 13)
const HODINA = 3_600_000

async function ukazka(): Promise<Jadro> {
  const s = await otvorNahradu({ oneskorenie: 0, teraz: () => TERAZ })
  if (s.stav !== 'pripravene') throw new Error(s.stav)
  return s.jadro
}
const nova = (nazov: string, cas: number, navyse: Partial<Novy<Pripomienka>> = {}): Novy<Pripomienka> => ({ nazov, termin: terminZCasu(cas, pasmoZariadenia()), predstihy: [], stupnovanie: 'vypnute', stav: 'aktivna', ...navyse })

describe('náhrada: pripomienky a termíny', () => {
  test('vybavenie, odloženie, prevzatie a vrátenie kroku', async () => {
    const j = await ukazka()
    const { pripomienky } = j.rodina.priestor.hodnota()!
    await pripomienky.vsetky.pripravene()
    const p = await pripomienky.pridaj(nova('odpad', TERAZ + HODINA, { opakovanie: 'FREQ=WEEKLY' }))
    const teraz = (): Pripomienka => pripomienky.jeden(p.id).hodnota()!
    const v = await pripomienky.hotovo(p.id)
    expect(teraz()).toMatchObject({ stav: 'aktivna', termin: { datum: '2026-12-30' } })
    await v.vrat()
    expect(teraz().termin).toEqual(p.termin)
    await expect(pripomienky.odloz(p.id, TERAZ + HODINA)).rejects.toMatchObject({ kod: 'neplatne' })
    await pripomienky.odloz(p.id, TERAZ + 2 * HODINA)
    expect(teraz()).toMatchObject({ stav: 'odlozena', odlozene_do: TERAZ + 2 * HODINA })
    await pripomienky.prijmi(p.id)
    expect(teraz()).toMatchObject({ komu: 'clen-mama', prijate: TERAZ, videne: TERAZ })
    await pripomienky.pridel(p.id, 'clen-otec')
    expect(teraz().prijate).toBeUndefined()
    await expect(pripomienky.prijmi(p.id)).rejects.toMatchObject({ kod: 'neplatne' })
    ovladanieNahrady(j).pripomienky.prijal(p.id)
    expect(teraz()).toMatchObject({ komu: 'clen-otec', prijate: TERAZ })
    await expect(pripomienky.uprav(p.id, { opakovanie: 'FREQ=HOURLY' })).rejects.toMatchObject({ kod: 'neplatne' })
  })

  test('presun nechá Id a v pôvodnom priestore nič, ani v koši', async () => {
    const j = await ukazka()
    const [moj, rodina] = [j.sukromny!, j.rodina.priestor.hodnota()!]
    const { id } = await moj.pripomienky.pridaj(nova('spolu', TERAZ + HODINA))
    expect(await moj.pripomienky.presun(id, { priestor: rodina.info.hodnota().id, okruh: 'dospeli' })).toBe(id)
    for (const s of [moj.pripomienky.vsetky, moj.pripomienky.kos]) expect((await s.pripravene()).some((x) => x.id === id)).toBe(false)
    expect((await rodina.pripomienky.vsetky.pripravene()).find((x) => x.id === id)).toMatchObject({ nazov: 'spolu', okruh: 'dospeli' })
  })

  test('termín: vybavenie pridá záznam a posunie ho, vrátenie ho vráti', async () => {
    const j = await ukazka()
    const { terminy } = j.rodina.priestor.hodnota()!
    const stk = (await terminy.vsetky.pripravene()).find((t) => t.kategoria === 'stk')!
    const v = await terminy.hotovo(stk.id)
    expect(terminy.jeden(stk.id).hodnota()).toMatchObject({ do: '2028-12-23', vybavenia: [stk.vybavenia[0], { kedy: TERAZ, kto: 'clen-mama' }] })
    await v.vrat()
    expect(terminy.jeden(stk.id).hodnota()).toMatchObject({ do: stk.do, vybavenia: stk.vybavenia })
  })

  test('plán: zmeškané v jednom súhrne, po ohlásení už nepríde, druhý mi pridelí ďalšiu', async () => {
    const j = await ukazka()
    const udalosti: UdalostJadra[] = []
    j.synchronizacia.udalosti((u) => udalosti.push(u))
    const { plan } = j.upozornenia
    const [prve] = await plan.pripravene()
    expect(prve).toMatchObject({ druh: 'zmeskane', kedy: TERAZ })
    expect(prve!.polozky.map((x) => x.zaznam.nazov)).toContain('Zavolať opravárovi práčky')
    // Čo patrí otcovi alebo je vybavené, sa mňa netýka.
    const nazvy = plan.hodnota().flatMap((u) => u.polozky.map((x) => x.zaznam.nazov))
    expect(nazvy).not.toContain('Vyniesť triedený odpad')
    expect(nazvy).not.toContain('Kúpiť lístky do divadla')
    await j.upozornenia.zaznelo(prve!.kluce)
    expect(plan.hodnota().some((u) => u.druh === 'zmeskane')).toBe(false)
    const id = ovladanieNahrady(j).pripomienky.pridelilMi('Zobrať pršiplášť')
    await Promise.resolve()
    expect(udalosti).toMatchObject([{ druh: 'pridelene_mne', co: 'pripomienka', id }])
    const u = plan.hodnota().find((x) => x.polozky.some((y) => y.zaznam.id === id))!
    expect(u.kedy).toBe(casTerminu(u.polozky[0]!.vyskyt))
    await j.nastavenia.nastavModul('pripomienky', false)
    expect(new Set(plan.hodnota().map((x) => x.druh))).toEqual(new Set(['den', 'platba', 'limit']))
    await j.nastavenia.nastavModul('dni', false)
    expect(new Set(plan.hodnota().map((x) => x.druh))).toEqual(new Set(['platba', 'limit']))
    await j.nastavenia.nastavModul('rozpocet', false)
    expect(plan.hodnota()).toEqual([])
  })
})
