// SPDX-License-Identifier: MPL-2.0
//
// Upozornenia do zavretej aplikácie v telefóne s Androidom (0009 B3): aký plán telefón dostane a čo sa jadro dozvie späť.
import { describe, expect, test } from 'vitest'
import { planUpozorneni } from '../src/pripomienky'
import { neplati, planDoTelefonu, type VstupTelefonu } from '../src/pripomienky/telefon'
import type { Novy, Pripomienka, Termin, Zaznelo, ZaznamyPlanu } from '../src/rozhranie'
import { pockaj, posun, simulovanyCas, ZACIATOK } from './pomocky/cas'
import { Nahoda } from './pomocky/nahoda'
import { SkusobnyPush, texty } from './pomocky/push'
import { sukromny } from './pomocky/scenare'
import { ServerVPamati } from './pomocky/server'
import { SkusobnyTelefon } from './pomocky/telefon'
import { sparuj, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const [MINUTA, HODINA, DEN] = [60_000, 3_600_000, 86_400_000]
const PASMO = 'Europe/Bratislava'
const TERAZ = ZACIATOK
const TICHO = [{ od: '22:00', do: '07:00', dni: [1, 2, 3, 4, 5, 6, 7] }]
const spolocne = { priestor: 'p', okruh: 'vsetci', vytvorene: 0, upravene: 0, vytvoril: 'ja' } as const
const miestny = (kedy: number) => new Date(kedy + HODINA).toISOString()
let n = 0
const prip = (kedy: number, z: Partial<Pripomienka> = {}): Pripomienka => ({ ...spolocne, id: `p${++n}`, nazov: `vec ${n}`, termin: { datum: miestny(kedy).slice(0, 10), cas: miestny(kedy).slice(11, 16), pasmo: PASMO }, predstihy: [0], stupnovanie: 'vypnute', stav: 'aktivna', ...z })
const term = (dni: number, z: Partial<Termin> = {}): Termin => ({ ...spolocne, id: `t${++n}`, nazov: `termín ${n}`, kategoria: 'stk', do: miestny(TERAZ + dni * DEN).slice(0, 10), vybavenia: [], ...z })
const vstup = (z: Partial<VstupTelefonu> = {}): VstupTelefonu => ({ teraz: TERAZ, ja: 'ja', pasmo: PASMO, nastavenia: { tiche_hodiny: TICHO, skryt_text_upozorneni: false }, zaznelo: new Map(), ...z })
const len = (...pripomienky: Pripomienka[]): ZaznamyPlanu => ({ pripomienky, terminy: [] })

describe('plán pre telefón', () => {
  test('R44 čas, text, kam otvoriť; pri skrytom texte v ňom názov nikde nie je', () => {
    const z: ZaznamyPlanu = { pripomienky: [prip(TERAZ + HODINA, { nazov: 'Tajný liek' }), prip(TERAZ + 8 * HODINA, { nazov: 'Nočná A' }), prip(TERAZ + 9 * HODINA, { nazov: 'Nočná B' })], terminy: [term(3, { nazov: 'Škodovka' })] }
    const { plan, neskor } = planDoTelefonu(z, vstup(), texty('sk'))
    expect(plan.budiky.slice(0, 3).map((b) => [b.kedy - TERAZ, b.nadpis, b.zaznam, b.odlozit])).toEqual([
      [HODINA, 'Tajný liek', z.pripomienky[0]!.id, true],
      // Čo vyjde do tichých hodín, príde naraz o siedmej a otvorí zoznam.
      [13 * HODINA, 'Nočná A + Nočná B', '', false],
      [14 * HODINA, 'Škodovka', z.terminy[0]!.id, false],
    ])
    expect(plan.ticho[0]).toEqual({ od: TERAZ + 4 * HODINA, do: TERAZ + 13 * HODINA })
    expect(plan.slova).toMatchObject({ kanal: 'kanál sk', zmeskaneText: '' })
    expect(neskor.size).toBe(0)

    const skryty = planDoTelefonu(z, vstup({ nastavenia: { tiche_hodiny: TICHO, skryt_text_upozorneni: true } }), texty('sk')).plan
    expect(skryty.budiky.map((b) => b.kedy)).toEqual(plan.budiky.map((b) => b.kedy))
    expect(JSON.stringify(skryty)).not.toMatch(/Tajný|Nočná|Škodovka/)
    expect(skryty.slova.zmeskaneText).toBe('otvor')
  })

  test('R44 (časť) dlhší plán sa končí výzvou, kratší ju nemá', () => {
    const lieky = len(...[7, 13, 20].map((h) => prip(TERAZ + (h + 6) * HODINA, { opakovanie: 'FREQ=DAILY' })))
    const v = planDoTelefonu(lieky, vstup(), texty('sk'))
    expect(v.plan.budiky.length).toBeGreaterThan(80)
    expect(v.plan.budiky.at(-1)).toMatchObject({ kluc: 'vyzva', kluce: ['vyzva'], text: 'výzva sk' })
    expect(v.plan.budiky.at(-1)!.kedy - TERAZ).toBeGreaterThan(28 * DEN)
    // Viac, než sa zmestí: výzva príde v čase prvého, ktoré chýba.
    const vela = len(...Array.from({ length: 10 }, (_, i) => prip(TERAZ + HODINA + i * MINUTA, { opakovanie: 'FREQ=DAILY' })))
    const w = planDoTelefonu(vela, vstup(), texty('sk')).plan.budiky
    expect(w).toHaveLength(151)
    expect(w.at(-1)!.kedy - w.at(-2)!.kedy).toBe(DEN - 9 * MINUTA)
    const daleka = planDoTelefonu(len(prip(TERAZ + 200 * DEN)), vstup(), texty('sk'))
    expect([daleka.plan.budiky.map((b) => b.kluc), daleka.neskor.size]).toEqual([['vyzva'], 1])
    expect(planDoTelefonu(len(prip(TERAZ + 5 * DEN)), vstup(), texty('sk')).plan.budiky.map((b) => b.kluc)).not.toContain('vyzva')
  })

  test('R68 (časť) Windows s oknom pri hodinách ohlási aj zmeškané, iným zariadeniam sa plán nemení', () => {
    const [rano, obed] = [prip(TERAZ - 3 * HODINA, { nazov: 'Tajný liek' }), prip(TERAZ - HODINA, { nazov: 'Obed' })]
    const z = len(rano, obed, prip(TERAZ + HODINA, { nazov: 'Kostým' }))
    expect(planDoTelefonu(z, vstup(), texty('sk')).plan.budiky.map((b) => b.nadpis)).toEqual(['Kostým'])
    const v = planDoTelefonu(z, vstup({ zmeskane: true }), texty('sk'))
    const [suhrn, kostym] = v.plan.budiky
    expect(suhrn).toMatchObject({ kedy: TERAZ, nadpis: 'zmeškané', zaznam: '', odlozit: false })
    expect(suhrn!.kluce).toHaveLength(2)
    expect(kostym!.nadpis).toBe('Kostým')
    // Pri zmeškanej veci aplikácia nesmie sľubovať, že ešte zazvoní.
    expect([...v.naplanovane]).toEqual([kostym!.zaznam])
    // Čo už zaznelo, sa neopakuje, a jedna vec sa povie menom.
    const jedna = planDoTelefonu(z, vstup({ zmeskane: true, zaznelo: new Map([[suhrn!.kluce[0]!, { kedy: TERAZ }]]) }), texty('sk')).plan.budiky[0]!
    expect([jedna.nadpis, jedna.zaznam, jedna.odlozit]).toEqual(['zmeškané sk: Obed', obed.id, false])
    // V tichých hodinách počká na ich koniec; pri skrytom texte v ňom názvy nie sú.
    const noc = { teraz: TERAZ + 5 * HODINA, zmeskane: true, nastavenia: { tiche_hodiny: TICHO, skryt_text_upozorneni: true } }
    const skryty = planDoTelefonu(len(rano, obed), vstup(noc), texty('sk')).plan.budiky[0]!
    expect([skryty.kedy, skryty.text]).toEqual([TERAZ + 13 * HODINA, 'otvor'])
    expect(JSON.stringify(skryty)).not.toMatch(/Tajný|Obed/)
  })

  test('R45 čo telefón po odozve zruší sám, zrušilo by aj jadro', () => {
    for (let semienko = 1; semienko <= 200; semienko++) {
      const r = new Nahoda(semienko)
      const z: ZaznamyPlanu = {
        pripomienky: Array.from({ length: 6 }, () => prip(TERAZ + r.cele(20 * 24) * HODINA, { stupnovanie: r.ano() ? 'bezne' : 'vypnute', predstihy: r.ano() ? [0] : [60, 1440], ...(r.ano(0.3) ? { opakovanie: 'FREQ=DAILY' } : {}) })),
        terminy: Array.from({ length: 3 }, () => term(r.cele(50))),
      }
      const nastavenia = { tiche_hodiny: r.ano() ? TICHO : [], skryt_text_upozorneni: false }
      const { budiky } = planDoTelefonu(z, vstup({ nastavenia }), texty('sk')).plan
      const b = budiky[r.cele(Math.min(budiky.length, 20))]!
      if (b.kluc === 'vyzva') continue
      const reagoval = new Map<string, Zaznelo>(b.kluce.map((k) => [k, { kedy: b.kedy, odozva: b.kedy }]))
      const jadro = planUpozorneni(TERAZ, z, { ja: 'ja', pasmo: PASMO, tiche_hodiny: nastavenia.tiche_hodiny, zaznelo: reagoval, dopredu: 30 * DEN, lenBuduce: true }).flatMap((u) => u.kluce)
      const telefon = budiky.flatMap((x) => x.kluce).filter((k) => k !== 'vyzva' && !b.kluce.includes(k) && !b.rusi.includes(k))
      if (budiky.length < 150) expect([...telefon].sort(), `semienko ${semienko}`).toEqual([...jadro].sort())
    }
  })

  test('R45 (časť) ukázané upozornenie zhasne, keď vec prestala platiť', () => {
    const p = prip(TERAZ - HODINA, { opakovanie: 'FREQ=DAILY' })
    const kluc = `${p.id}|${p.termin.datum}T${p.termin.cas}|0`
    const t = term(3)
    const ako = (z: Partial<Pripomienka>) => neplati(kluc, len({ ...p, ...z }), 'ja', TERAZ)
    expect(ako({})).toBe(false)
    expect([ako({ stav: 'hotova' }), ako({ zmazane: 1 }), ako({ komu: 'otec' }), ako({ stav: 'odlozena', odlozene_do: TERAZ + HODINA }), ako({ termin: { ...p.termin, datum: '2026-12-23' } })]).toEqual([true, true, true, true, true])
    expect(neplati(`${t.id}|${t.do}|3`, { pripomienky: [], terminy: [t] }, 'ja', TERAZ)).toBe(false)
    expect(neplati(`${t.id}|${t.do}|3`, { pripomienky: [], terminy: [{ ...t, do: '2028-01-01' }] }, 'ja', TERAZ)).toBe(true)
    // Súhrn a výzvu nahradila otvorená aplikácia.
    for (const k of ['zmeskane', 'vyzva', 'ticho|2026-12-22T07:00', 'neznama|x|0']) expect(neplati(k, len(p), 'ja', TERAZ)).toBe(true)
  })
})

describe('telefón a jadro', () => {
  const nova = (nazov: string, kedy: number, z: Partial<Novy<Pripomienka>> = {}): Novy<Pripomienka> => {
    const { nazov: _, termin, predstihy, stupnovanie, stav } = prip(kedy)
    return { nazov, termin, predstihy, stupnovanie, stav, ...z }
  }
  const pridaj = (z: Zariadenie, ...x: Parameters<typeof nova>) => pockaj(sukromny(z).pripomienky.pridaj(nova(...x)))
  const dorucovanie = (z: Zariadenie) => z.jadro.upozornenia.dorucovanie
  const obal = new SkusobnyPush().obal
  let jazyk = 'sk'
  const pripoj = (z: Zariadenie) => dorucovanie(z).pripoj({ texty: obal.texty, jazyk: () => jazyk })
  const vec = (z: Zariadenie, id: string) => pockaj(sukromny(z).pripomienky.jeden(id).pripravene())
  async function mobil(povolenie: 'povolene' | 'mozno' = 'povolene') {
    jazyk = 'sk'
    const s = new ServerVPamati()
    const a = new Zariadenie('A', s, 'android')
    const t = new SkusobnyTelefon()
    t.teraz = { ...t.teraz, povolenie }
    a.telefon = t
    await a.novyUcet('Mama')
    await pockaj(a.jadro.nastavenia.upravUcet({ tiche_hodiny: [] }))
    pripoj(a)
    await posun(500)
    return { s, a, t }
  }
  /** Aplikácia sa zavrela a po čase znova otvorila. */
  async function znova(a: Zariadenie) {
    await a.restart()
    pripoj(a)
    await pockaj(dorucovanie(a).ukazane([]))
    await posun(500)
  }

  test('R46 povolenie: pýta sa len ťuknutím, odmietnuté sa rešpektuje a plán sa dovtedy neodovzdá', async () => {
    const { a, t } = await mobil('mozno')
    const { id } = await pridaj(a, 'Lieky', ZACIATOK + HODINA)
    const stav = async () => pockaj(dorucovanie(a).pre(id).pripravene())
    expect([await stav(), t.otazok, t.nazvy]).toEqual([{ stav: 'len_otvorena', preco: 'nezapnute' }, 0, []])
    t.odpoved = 'odmietnute'
    expect(await pockaj(dorucovanie(a).zapni())).toEqual({ stav: 'vypnute', preco: 'telefon_odmietnute' })
    expect(await pockaj(dorucovanie(a).zapni())).toMatchObject({ stav: 'vypnute' })
    expect([t.otazok, t.nazvy]).toEqual([1, []])
    // Povolil ich v nastaveniach telefónu a vrátil sa.
    t.teraz = { ...t.teraz, povolenie: 'povolene', presne: false }
    await pockaj(dorucovanie(a).ukazane([]))
    await posun(500)
    expect([await stav(), t.nazvy]).toEqual([{ stav: 'v_telefone', presne: false }, ['Lieky']])
    t.teraz = { ...t.teraz, obmedzene: true }
    await pockaj(dorucovanie(a).ukazane([]))
    await posun(500)
    expect([await stav(), t.nazvy]).toEqual([{ stav: 'len_otvorena', preco: 'telefon_obmedzene' }, ['Lieky']])
    // Vypnuté v aplikácii ostane vypnuté aj po reštarte.
    t.teraz = { ...t.teraz, obmedzene: false }
    await pockaj(dorucovanie(a).vypni())
    expect(t.nazvy).toEqual([])
    await znova(a)
    expect([dorucovanie(a).stav.hodnota(), t.nazvy]).toEqual([{ stav: 'vypnute', preco: 'nezapnute' }, []])
    expect(await pockaj(dorucovanie(a).zapni())).toEqual({ stav: 'zapnute' })
    expect([t.nazvy, t.otazok]).toEqual([['Lieky'], 1])
  })

  test('R46 (časť) každá zmena vymení celý plán; nezmenený sa neposiela', async () => {
    const { a, t } = await mobil()
    const { id } = await pridaj(a, 'Lieky', ZACIATOK + HODINA)
    await pridaj(a, 'Kostým', ZACIATOK + 2 * HODINA)
    await posun(500)
    expect(t.nazvy).toEqual(['Lieky', 'Kostým'])
    const pred = t.odovzdani
    a.jadro.upozornenia.prepocitaj()
    await posun(2000)
    expect(t.odovzdani).toBe(pred)
    await pockaj(sukromny(a).pripomienky.hotovo(id))
    await posun(500)
    expect(t.nazvy).toEqual(['Kostým'])
    // Zapísal a hneď zamkol telefón: plán odíde skôr, než systém aplikáciu uspí.
    await pridaj(a, 'Rúra', ZACIATOK + 20 * MINUTA)
    await pockaj(a.jadro.synchronizacia.predPozadim())
    expect(t.nazvy).toEqual(['Rúra', 'Kostým'])
    // Iný jazyk alebo iný zápis času (17:00, 5:00 PM) mení len slová; telefón ich dostane pri odchode z aplikácie.
    jazyk = 'de'
    await pockaj(a.jadro.synchronizacia.predPozadim())
    expect(t.plan.slova.kanal).toBe('kanál de')
    await pockaj(a.jadro.nastavenia.nastavModul('pripomienky', false))
    await posun(500)
    expect(t.nazvy).toEqual([])
  })

  test('R47 čo zaznelo so zavretou aplikáciou, nezaznie znova; odloženie sa prenesie aj na iné zariadenia', async () => {
    const { s, a, t } = await mobil()
    const b = new Zariadenie('B', s)
    await zosynchronizovane(a)
    await sparuj(a, b)
    const lieky = await pridaj(a, 'Lieky', ZACIATOK + HODINA, { stupnovanie: 'bezne' })
    const kostym = await pridaj(a, 'Kostým', ZACIATOK + HODINA)
    const [zubar, siet] = [await pridaj(a, 'Zubár', ZACIATOK + HODINA), await pridaj(a, 'Sieť', ZACIATOK + HODINA)]
    await posun(500)
    await zosynchronizovane(a, b)
    await pockaj(a.jadro.zatvor())

    await posun(HODINA + 5 * MINUTA, 1000)
    const [l, k, zu, si] = ['Lieky', 'Kostým', 'Zubár', 'Sieť'].map((x) => t.zazvon(Date.now()).find((y) => y.nadpis === x) ?? t.ukazane.find((y) => y.nadpis === x)!)
    expect(l!.rusi).toHaveLength(2)
    t.tukni(l!, Date.now())
    const dokedy = Date.now() + HODINA
    t.tukni(k!, Date.now(), dokedy)
    // Kým sa aplikácia otvorila, odloženie zubára už uplynulo a sieť medzitým vybavil počítač.
    t.tukni(zu!, Date.now(), Date.now() + MINUTA)
    t.tukni(si!, Date.now(), dokedy)
    await pockaj(sukromny(b).pripomienky.hotovo(siet.id))
    await posun(2 * MINUTA, 1000)
    await a.znova()
    await zosynchronizovane(a, b)
    pripoj(a)
    await pockaj(dorucovanie(a).ukazane([]))
    await posun(500)

    expect(a.jadro.upozornenia.plan.hodnota().map((u) => [u.polozky[0]!.zaznam.nazov, u.kedy])).toEqual([['Kostým', dokedy]])
    expect([t.nazvy, t.udalosti]).toEqual([['Kostým'], []])
    expect(await Promise.all([kostym, zubar, siet, lieky].map(async (x) => (await vec(a, x.id))?.stav))).toEqual(['odlozena', 'aktivna', 'hotova', 'aktivna'])
    await zosynchronizovane(a, b)
    expect((await vec(b, kostym.id))?.odlozene_do).toBe(dokedy)
  })

  test('R47 (časť) plán, ktorý telefón nevie prečítať, dostane po návrate do aplikácie znova celý', async () => {
    const { a, t } = await mobil()
    await pridaj(a, 'Lieky', ZACIATOK + HODINA)
    await pridaj(a, 'Kostým', ZACIATOK + 5 * HODINA)
    await posun(HODINA, 1000)
    t.tukni(t.zazvon(Date.now())[0]!, Date.now())
    await pockaj(dorucovanie(a).ukazane([]))
    await posun(500)
    // Aplikácia beží ďalej na pozadí a jej plán sa nezmenil.
    t.pokazeny = true
    await expect(pockaj(dorucovanie(a).ukazane([]))).rejects.toThrow()
    await posun(500)
    expect([t.pokazeny, t.nazvy]).toEqual([false, ['Kostým']])
    // Telefón odteraz čísluje udalosti znova od jednotky a jadro ich nesmie prehliadnuť.
    await posun(4 * HODINA, 1000)
    const [kostym] = t.zazvon(Date.now() + MINUTA)
    t.tukni(kostym!, Date.now(), Date.now() + HODINA)
    await pockaj(dorucovanie(a).ukazane([]))
    expect(Object.fromEntries((await pockaj(sukromny(a).pripomienky.vsetky.pripravene())).map((p) => [p.nazov, p.stav]))).toEqual({ Lieky: 'aktivna', Kostým: 'odlozena' })
  })

  test('R68 Windows: zmeškané zaznie, len kým okno nikto nevidí, a len raz', async () => {
    const { a, t } = await mobil()
    let skryte = false
    t.zmeskane = () => skryte
    await pridaj(a, 'Lieky', Date.now() + HODINA)
    await pridaj(a, 'Kostým', Date.now() + HODINA)
    await posun(500)
    // Počítač spal a obal nezvonil; okno je otvorené, takže to povie pruh v ňom.
    await posun(2 * HODINA, 1000)
    await pockaj(dorucovanie(a).ukazane([]))
    await posun(500)
    expect(t.nazvy).toEqual([])
    skryte = true
    await pockaj(a.jadro.synchronizacia.predPozadim())
    expect(t.nazvy).toEqual(['zmeškané'])
    t.zazvon(Date.now())
    await pockaj(dorucovanie(a).ukazane([]))
    await posun(500)
    expect([t.nazvy, a.jadro.upozornenia.plan.hodnota()]).toEqual([[], []])
    // Oznámenie ostane, kým si ho človek neprečíta alebo kým neotvorí okno.
    expect(t.ukazane).toHaveLength(1)
    skryte = false
    await pockaj(dorucovanie(a).ukazane([]))
    await posun(500)
    expect(t.ukazane).toEqual([])
  })

  test('R47 (časť) po odhlásení a po zmazaní všetkého v telefóne nič neostane', async () => {
    const { a, t } = await mobil()
    await pridaj(a, 'Lieky', ZACIATOK + HODINA)
    await posun(500)
    expect(t.nazvy).toEqual(['Lieky'])
    await pockaj(a.jadro.ucet.zmazUcet())
    await posun(5000)
    expect([t.zmazani, t.nazvy]).toEqual([1, []])
  })
})
