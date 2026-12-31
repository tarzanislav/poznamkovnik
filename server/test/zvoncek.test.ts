// SPDX-License-Identifier: AGPL-3.0-only
//
// Zvonček nákupu (0019) a pridelenej pripomienky (0022) na serveri. Balíky sú tu náhodné bajty; všetko odchádza do miestnej náhrady služby.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { randomBytes } from 'node:crypto'
import { DLZKA_BALIKA_UPOZORNENIA, naB64, type OknoZvonceka, type RolaClena, type SpravaKlienta, type SpravaServera, ZVONCEK } from '@poznamkovnik/protokol'
import { b, prihlas, Rodina, type Spojenie, Ucet, type Zariadenie, zaloz } from './klient'
import { spustiSkusobnuSluzbu, spustiSkusobnyServer } from './skusobny'
import type { SkusobnaSluzba, SkusobnyServer } from './skusobny-typy'

const [MINUTA, HODINA, DEN] = [60_000, 3_600_000, 86_400_000]
let sluzba: SkusobnaSluzba
let server: SkusobnyServer
beforeAll(async () => {
  sluzba = await spustiSkusobnuSluzbu()
  server = await spustiSkusobnyServer({ nastavenia: { UPOZORNENIA: 'zapnute', SKUSOBNA_SLUZBA: sluzba.url } })
}, 30_000)
afterAll(async () => {
  await server?.zastav()
  await sluzba?.zavri()
})
beforeEach(async () => {
  sluzba.odpovedaj(() => 201)
  await server.posunHodiny(0)
})

const listok = () => `${'a'.repeat(36)}.${naB64(b(randomBytes(110)))}.${naB64(b(randomBytes(64)))}`
/** Okná po sebe bez medzery od `od`, spolu `dni` dní. */
const okna = (od: number, dni = 30): OknoZvonceka[] => Array.from({ length: Math.ceil((dni * DEN) / ZVONCEK.okno) }, (_, i) => ({ od: od + i * ZVONCEK.okno, do: Math.min(od + (i + 1) * ZVONCEK.okno, od + dni * DEN), listok: listok() }))

/** Zariadenie člena so zvončekom. */
class Clen {
  s!: Spojenie
  adresa = `https://web.push.apple.com/${naB64(b(randomBytes(30)))}`
  readonly kluc = b(randomBytes(65))
  constructor(readonly z: Zariadenie, readonly p: string) {}
  async pripoj(): Promise<this> {
    ;({ s: this.s } = await prihlas(server.url, this.z, this.p))
    return this
  }
  sprava(co: Partial<Extract<SpravaKlienta, { typ: 'zvoncek' }>> = {}): Extract<SpravaKlienta, { typ: 'zvoncek' }> {
    return {
      typ: 'zvoncek', podpis: randomBytes(8).toString('hex'), adresa: this.adresa, kluc: this.kluc, opakovat: false, okna: okna(Date.now() - MINUTA),
      upozornenia: [b(randomBytes(DLZKA_BALIKA_UPOZORNENIA))], ...co,
    }
  }
  /** Druhý zvonček toho istého zariadenia, na pridelené pripomienky. */
  pripomienky(co: Partial<Extract<SpravaKlienta, { typ: 'zvoncek' }>> = {}): Extract<SpravaKlienta, { typ: 'zvoncek_pripomienky' }> {
    return { ...this.sprava(co), typ: 'zvoncek_pripomienky' }
  }
  async posli(co: SpravaKlienta): Promise<SpravaServera | undefined> {
    this.s.prijate.splice(0)
    this.s.posli(co)
    await this.s.daj(0)
    const von = this.s.prijate.filter((x) => x.typ === 'zvoncek_mam' || x.typ === 'zvoncek_pripomienky_mam' || x.typ === 'chyba').at(-1)
    this.s.prijate.splice(0)
    return von
  }
  zvoni(): number {
    return sluzba.prijate.filter((x) => x.adresa === this.adresa).length
  }
  /** Koľkokrát prišiel práve tento balík. */
  zvonilo(s: { readonly upozornenia: readonly Uint8Array[] }): number {
    return sluzba.prijate.filter((x) => x.adresa === this.adresa && naB64(x.balik) === naB64(s.upozornenia[0]!)).length
  }
}
const zrusenie = { typ: 'zvoncek', podpis: '00'.repeat(8), adresa: null, kluc: null, opakovat: false, okna: [], upozornenia: [] } as const

async function pridajZaznam(s: Spojenie, r: Rodina, zaznam: Uint8Array<ArrayBuffer>) {
  s.posli({ typ: 'clenstvo', n: r.retaz.length, zaznam })
  await s.cakaj('zaznamy')
  r.retaz.push(zaznam)
}
/** Rodina: prvý člen ju založil, ostatní majú dané roly. */
async function rodina(...roly: RolaClena[]) {
  const ucty = [new Ucet(), ...roly.map(() => new Ucet())]
  const r = new Rodina(ucty[0]!)
  const clenovia = ucty.map((u) => new Clen(u.zariadenie(), r.id))
  clenovia[0]!.s = (await zaloz(server.url, clenovia[0]!.z, r.id, r.retaz)).s
  for (const [i, rola] of roly.entries()) {
    await pridajZaznam(clenovia[0]!.s, r, r.pridaj(ucty[0]!, ucty[i + 1]!, rola))
    await clenovia[i + 1]!.pripoj()
  }
  return { r, ucty, clenovia: clenovia as [Clen, Clen, ...Clen[]] }
}
/** Hodiny servera sa posunú a budík objektu zazvoní, ak naň prišiel čas. */
async function o(ms: number, p: string): Promise<void> {
  await server.posunHodiny(ms)
  await server.budik(p)
}
const ulozene = async (p: string) => JSON.stringify(await server.sql(p, "SELECT k, v FROM meta WHERE k LIKE 'zvon%'"))

describe('zvonček', () => {
  it('R102 (Z1) desať vecí po sebe je jedno zazvonenie všetkým ostatným a nikdy tomu, kto pridal', async () => {
    const { r, clenovia } = await rodina('dospely', 'dieta')
    const [mama, otec, dieta] = clenovia as unknown as [Clen, Clen, Clen]
    const zvonceky = clenovia.map((c) => c.sprava())
    for (const [i, c] of clenovia.entries()) expect(await c.posli(zvonceky[i]!)).toMatchObject({ typ: 'zvoncek_mam', podpis: zvonceky[i]!.podpis, zruseny: false, do: zvonceky[i]!.okna.at(-1)!.do })
    for (let i = 0; i < 10; i++) otec.s.posli({ typ: 'zazvon', okruh: 0 })
    await otec.s.daj(0)
    await o(30_000, r.id)
    expect(clenovia.map((c) => c.zvoni())).toEqual([0, 0, 0])
    await o(MINUTA + 5_000, r.id)
    expect(clenovia.map((c) => c.zvoni())).toEqual([1, 0, 1])
    await o(HODINA, r.id)
    expect(clenovia.map((c) => c.zvoni())).toEqual([1, 0, 1])
    const doslo = sluzba.prijate.find((x) => x.adresa === mama.adresa)!
    expect(doslo.balik).toEqual(new Uint8Array(zvonceky[0]!.upozornenia[0]!))
    expect(doslo.hlavicky).toMatchObject({ authorization: `vapid t=${zvonceky[0]!.okna[0]!.listok}, k=${naB64(mama.kluc)}`, 'content-encoding': 'aes128gcm', urgency: 'high', topic: zvonceky[0]!.podpis })
    // Čo služba vidí nezašifrované, nesmie povedať, o čo ide.
    expect(JSON.stringify(doslo.hlavicky)).not.toMatch(/nakup|nákup/i)
    expect(Number(doslo.hlavicky['ttl'])).toBeLessThanOrEqual(4 * 3600)
    // Okruh dospelých dieťaťu nezvoní a dieťa ním zvoniť nesmie.
    otec.s.posli({ typ: 'zazvon', okruh: 1 })
    await otec.s.daj(0)
    dieta.s.posli({ typ: 'zazvon', okruh: 1 })
    await dieta.s.daj(0)
    await o(HODINA + 2 * MINUTA, r.id)
    expect(clenovia.map((c) => c.zvoni())).toEqual([2, 0, 1])
  })

  it('R102 (Z2) odstup desať minút a najviac dvadsať za deň', async () => {
    const { r, clenovia: [mama, otec] } = await rodina('dospely')
    await mama.posli(mama.sprava())
    // Uprostred dňa UTC, aby sa počítadlo počas testu nevynulovalo.
    const den = (Math.floor(Date.now() / DEN) + 1) * DEN - Date.now()
    let cas = den
    const pridaj = async (o_: number) => {
      cas = den + o_
      await server.posunHodiny(cas)
      await otec.posli({ typ: 'zazvon', okruh: 0 })
    }
    await pridaj(MINUTA)
    await o(cas + 61_000, r.id)
    expect(mama.zvoni()).toBe(1)
    await pridaj(3 * MINUTA)
    await o(cas + 2 * MINUTA, r.id)
    expect(mama.zvoni()).toBe(1)
    await o(den + 13 * MINUTA, r.id)
    expect(mama.zvoni()).toBe(2)
    for (let i = 1; i < 25; i++) {
      await pridaj(i * 20 * MINUTA)
      await o(cas + 61_000, r.id)
    }
    expect(mama.zvoni()).toBe(20)
    await pridaj(DEN + HODINA)
    await o(cas + 61_000, r.id)
    expect(mama.zvoni()).toBe(21)
  })

  it('R102 (Z3) kto zoznam videl, tomu už nezvoní; opakovanie ide po pol hodine a samo skončí', async () => {
    const { r, clenovia: [mama, otec] } = await rodina('dospely')
    const tablet = await new Clen(mama.z.ucet.zariadenie(), r.id).pripoj()
    await mama.posli(mama.sprava({ opakovat: true }))
    await tablet.posli(tablet.sprava())
    await otec.posli({ typ: 'zazvon', okruh: 0 })
    // Videla ho skôr, než malo zazvoniť; platí to pre všetky jej zariadenia.
    await tablet.posli({ typ: 'videne' })
    await o(5 * MINUTA, r.id)
    expect([mama.zvoni(), tablet.zvoni()]).toEqual([0, 0])

    await otec.posli({ typ: 'zazvon', okruh: 0 })
    await o(7 * MINUTA, r.id)
    expect([mama.zvoni(), tablet.zvoni()]).toEqual([1, 1])
    await o(30 * MINUTA, r.id)
    expect(mama.zvoni()).toBe(1)
    await o(38 * MINUTA, r.id)
    expect([mama.zvoni(), tablet.zvoni()]).toEqual([2, 1])
    // Cudzie „videné“ nič neruší.
    await otec.posli({ typ: 'videne' })
    await o(69 * MINUTA, r.id)
    expect(mama.zvoni()).toBe(3)
    await mama.posli({ typ: 'videne' })
    await o(3 * HODINA, r.id)
    expect(mama.zvoni()).toBe(3)

    // Kto opakovanie vypne, tomu už ďalšie nepríde; prvé zvonenie, ktoré ešte len čaká, áno.
    await otec.posli({ typ: 'zazvon', okruh: 0 })
    await mama.posli(mama.sprava({ opakovat: false }))
    await o(3 * HODINA + 2 * MINUTA, r.id)
    expect(mama.zvoni()).toBe(4)
    await mama.posli(mama.sprava({ opakovat: true }))
    await otec.posli({ typ: 'zazvon', okruh: 0 })
    await o(3 * HODINA + 15 * MINUTA, r.id)
    expect(mama.zvoni()).toBe(5)
    await mama.posli(mama.sprava({ opakovat: false }))
    await o(5 * HODINA, r.id)
    expect(mama.zvoni()).toBe(5)
    await mama.posli(mama.sprava({ opakovat: true }))
    const [predtym, doteraz] = [mama.zvoni(), tablet.zvoni()]

    // Nikto sa nepozrel: raz a desať opakovaní.
    await otec.posli({ typ: 'zazvon', okruh: 0 })
    for (let i = 0; i < 20; i++) await o(5 * HODINA + 2 * MINUTA + i * 31 * MINUTA, r.id)
    expect(mama.zvoni()).toBe(predtym + 11)
    expect(tablet.zvoni()).toBe(doteraz + 1)
  })

  it('R102 (Z4) v tichých hodinách nezvoní nič, ozve sa na začiatku ďalšieho okna', async () => {
    const { r, clenovia: [mama, otec] } = await rodina('dospely')
    const cas = Date.now()
    const vOkne = [{ od: cas - HODINA, do: cas + 10 * MINUTA, listok: listok() }, { od: cas + 9 * HODINA, do: cas + 20 * HODINA, listok: listok() }]
    await mama.posli(mama.sprava({ okna: vOkne, opakovat: true }))
    await otec.posli({ typ: 'zazvon', okruh: 0 })
    await o(2 * MINUTA, r.id)
    expect(mama.zvoni()).toBe(1)
    // U služby nesmie čakať dlhšie, než trvá okno.
    expect(Number(sluzba.prijate.at(-1)!.hlavicky['ttl'])).toBeLessThanOrEqual(8 * 60)
    for (const h of [1, 4, 8.9]) await o(h * HODINA, r.id)
    expect(mama.zvoni()).toBe(1)
    await o(9 * HODINA + MINUTA, r.id)
    expect(mama.zvoni()).toBe(2)
    expect(sluzba.prijate.at(-1)!.hlavicky['authorization']).toContain(vOkne[1]!.listok)
  })

  it('R103 (Z5) odobratý člen, odpojené zariadenie, vypnutie a koniec lístkov po sebe na serveri nič nenechajú', async () => {
    const { r, ucty, clenovia } = await rodina('dospely', 'dospely')
    const [mama, otec, babka] = clenovia as unknown as [Clen, Clen, Clen]
    for (const c of clenovia) await c.posli(c.sprava())
    await pridajZaznam(mama.s, r, r.zaznam(ucty[0]!, { ukon: 'odober', clen: ucty[2]!.clen }))
    expect(await ulozene(r.id)).not.toContain(babka.adresa)
    expect(await ulozene(r.id)).toContain(otec.adresa)

    const druhy = await new Clen(ucty[1]!.zariadenie(), r.id).pripoj()
    await druhy.posli(druhy.sprava())
    otec.s.posli({ typ: 'zablokuj', vyrok: ucty[1]!.vyrokZablokuj(druhy.z.id) })
    await otec.s.daj(0)
    expect(await ulozene(r.id)).not.toContain(druhy.adresa)

    expect(await otec.posli(zrusenie)).toMatchObject({ podpis: null, do: 0, zruseny: false })
    expect(await ulozene(r.id)).not.toContain(otec.adresa)

    await o(29 * DEN, r.id)
    expect(await ulozene(r.id)).toContain(mama.adresa)
    await o(30 * DEN + HODINA, r.id)
    expect(await ulozene(r.id)).not.toContain(mama.adresa)
    expect(mama.zvoni() + otec.zvoni() + babka.zvoni() + druhy.zvoni()).toBe(0)
  })

  it('R103 (Z6) odmietnutý odber: adresa zmizne, zariadenie sa to dozvie a ten istý zvonček sa nevráti', async () => {
    const { r, clenovia: [mama, otec] } = await rodina('dospely')
    // Denný počet sa ráta podľa dňa v UTC: tesne pred polnocou sa začína až po nej, inak by sa pokusy rozdelili do dvoch dní.
    const z0 = DEN - (Date.now() % DEN) < 2 * HODINA ? 2 * HODINA : 0
    if (z0) await server.posunHodiny(z0)
    const co = mama.sprava()
    await mama.posli(co)
    sluzba.odpovedaj(() => 410)
    await otec.posli({ typ: 'zazvon', okruh: 0 })
    mama.s.prijate.splice(0)
    await o(z0 + 2 * MINUTA, r.id)
    await mama.s.daj(0)
    expect(mama.s.prijate.find((x) => x.typ === 'zvoncek_mam')).toMatchObject({ podpis: null, zruseny: true })
    expect(await ulozene(r.id)).not.toContain(mama.adresa)
    expect(await mama.posli(co)).toMatchObject({ podpis: null, zruseny: true })
    sluzba.odpovedaj(() => 201)
    mama.adresa += 'x'
    const novy = mama.sprava()
    expect(await mama.posli(novy)).toMatchObject({ podpis: novy.podpis, zruseny: false })
    await otec.posli({ typ: 'zazvon', okruh: 0 })
    await o(z0 + 4 * MINUTA, r.id)
    expect(mama.zvoni()).toBe(1)

    // Výpadok služby: skúsi sa ešte dvakrát a v dennom počte je raz.
    sluzba.odpovedaj(() => 503)
    await o(z0 + 20 * MINUTA, r.id)
    await otec.posli({ typ: 'zazvon', okruh: 0 })
    for (const m of [22, 24, 30, 40, 50]) await o(z0 + m * MINUTA, r.id)
    expect(mama.zvoni()).toBe(4)
    expect(await ulozene(r.id)).toContain('"dnes\\":2')
  })

  it('R104 (Z7) pokazená správa sa odmietne, zazvonenie bez práva nič neurobí a šieste zariadenie sa nezmestí', async () => {
    const { r, ucty, clenovia: [mama, otec] } = await rodina('dospely')
    const cas = Date.now()
    expect(await mama.posli(mama.sprava({ adresa: 'https://fcm.googleapis.com@zly.example/' }))).toMatchObject({ typ: 'chyba', kod: 'nespravne', na: 'zvoncek' })
    expect(await mama.posli(mama.sprava({ okna: okna(cas + 10 * DEN, 25) }))).toMatchObject({ typ: 'chyba', kod: 'nespravne' })
    expect(await mama.posli(mama.sprava({ okna: okna(cas - 3 * DEN, 4) }))).toMatchObject({ typ: 'chyba', kod: 'nespravne' })
    for (let i = 0; i < 5; i++) {
      const c = await new Clen(ucty[0]!.zariadenie(), r.id).pripoj()
      expect(await c.posli(c.sprava())).toMatchObject({ typ: 'zvoncek_mam' })
    }
    expect(await mama.posli(mama.sprava())).toMatchObject({ typ: 'chyba', kod: 'plny' })
    // Iný člen má vlastných päť.
    expect(await otec.posli(otec.sprava())).toMatchObject({ typ: 'zvoncek_mam' })
    // Súkromný priestor zvončeky nemá.
    const { s } = await zaloz(server.url, ucty[0]!.zariadenie(), ucty[0]!.sukromny)
    s.posli(mama.sprava())
    expect((await s.chyba()).kod).toBe('bez_prava')
  })

  it('R102 (Z8) zvonenie stojí pár riadkov, nech je zariadení koľkokoľvek, a pridávanie počas čakania nič', async () => {
    const { r, clenovia } = await rodina('dospely', 'dospely', 'dospely')
    for (const c of clenovia) await c.posli(c.sprava())
    const otec = clenovia[1]!
    let { zapisane } = await server.stav()
    await otec.posli({ typ: 'zazvon', okruh: 0 })
    const po = async () => {
      const teraz = (await server.stav()).zapisane
      const von = teraz - zapisane
      zapisane = teraz
      return von
    }
    expect(await po()).toBeLessThanOrEqual(3)
    for (let i = 0; i < 5; i++) await otec.posli({ typ: 'zazvon', okruh: 0 })
    expect(await po()).toBe(0)
    await o(2 * MINUTA, r.id)
    expect(clenovia.map((c) => c.zvoni())).toEqual([1, 0, 1, 1])
    expect(await po()).toBeLessThanOrEqual(3)
  })

  it('R102 (Z9) náhrobky sa natrvalo mažú, len keď na ne príde čas, nie pri každom zazvonení', async () => {
    const { r, clenovia: [mama, otec] } = await rodina('dospely')
    await mama.posli(mama.sprava())
    const dok = randomBytes(16).toString('hex')
    await otec.s.posliObalky(0, otec.z.obalka(r.id, { dok }))
    await otec.s.posliObalky(0, otec.z.obalka(r.id, { dok, druh: 3 }))
    await otec.posli({ typ: 'zazvon', okruh: 0 })
    await o(2 * MINUTA, r.id)
    expect(mama.zvoni()).toBe(1)
    expect((await server.sql<{ hotovo: number }>(r.id, 'SELECT hotovo FROM nahrobky'))[0]).toEqual({ hotovo: 0 })
    await o(32 * DEN, r.id)
    expect((await server.sql<{ hotovo: number }>(r.id, 'SELECT hotovo FROM nahrobky'))[0]).toEqual({ hotovo: 1 })
  })

  it('R102 (Z11) náhrobok, o ktorom zápis zvonenia nevie, sa zmaže načas aj po návrate zo staršej verzie servera', async () => {
    const { r, clenovia: [mama, otec] } = await rodina('dospely')
    await mama.posli(mama.sprava())
    const dok = randomBytes(16).toString('hex')
    await otec.s.posliObalky(0, otec.z.obalka(r.id, { dok }))
    await otec.s.posliObalky(0, otec.z.obalka(r.id, { dok, druh: 3 }))
    // Staršia verzia náhrobok prijala a budík nastavila, ale do zápisu zvonenia nič nenapísala.
    await server.sql(r.id, "UPDATE meta SET v = json_set(v, '$.zmazat', NULL) WHERE k = 'zvonenia'")
    await server.uspi?.(r.id)
    await o(32 * DEN, r.id)
    await server.budik(r.id)
    await server.budik(r.id)
    expect((await server.sql<{ hotovo: number }>(r.id, 'SELECT hotovo FROM nahrobky'))[0]).toEqual({ hotovo: 1 })
  })

  it('R103 (Z12) čo staršia verzia servera po odpojení a odobratí nechala, tomu nezazvoní a zmizne to; skončený zvonček sa zabudne, aj keď sa budík stratil', async () => {
    const { r, clenovia: [mama, otec, dcera] } = (await rodina('dospely', 'dieta')) as unknown as { r: Rodina; clenovia: [Clen, Clen, Clen] }
    const tablet = await new Clen(mama.z.ucet.zariadenie(), r.id).pripoj()
    for (const c of [mama, tablet, dcera]) await c.posli(c.sprava())
    const maju = async () => (await server.sql<{ k: string }>(r.id, "SELECT k FROM meta WHERE k LIKE 'zvoncek:%'")).map((x) => x.k.slice(8)).sort()
    expect(await maju()).toEqual([mama, tablet, dcera].map((c) => c.z.id).sort())
    // Výrok zapísala staršia verzia, zvonček nechala tak. Cudzí výrok s tým istým číslom zariadenia neplatí.
    await server.sql(r.id, "INSERT INTO zablokovane(clen, zariadenie, vyrok) VALUES(?, ?, unhex(?)), (?, ?, unhex(?))",
      ...[[mama, tablet], [otec, dcera]].flatMap(([kto, koho]) => [kto!.z.ucet.clen, koho!.z.id, Buffer.from(kto!.z.ucet.vyrokZablokuj(koho!.z.id)).toString('hex')]))
    await otec.posli({ typ: 'zazvon', okruh: 0 })
    await o(2 * MINUTA, r.id)
    expect([mama.zvoni(), tablet.zvoni(), dcera.zvoni()]).toEqual([1, 0, 1])
    expect(await maju()).toEqual([mama, dcera].map((c) => c.z.id).sort())

    await server.zrusBudik(r.id)
    await server.prerus(r.id)
    await otec.pripoj()
    await o(32 * DEN, r.id)
    expect(await maju()).toEqual([])
  })

  it('R102 (Z13) riadky z minulých dní sa po návrate zo staršej verzie nepripočítajú k dnešku', async () => {
    const { r, clenovia: [mama, otec] } = await rodina('dospely')
    await mama.posli(mama.sprava())
    const cislo = async (k: string) => Number((await server.sql<{ v: string }>(r.id, 'SELECT CAST(v AS TEXT) AS v FROM meta WHERE k = ?', k))[0]!.v)
    const vZvoneni = async () => (JSON.parse((await server.sql<{ v: string }>(r.id, "SELECT CAST(v AS TEXT) AS v FROM meta WHERE k = 'zvonenia'"))[0]!.v) as { riadkov: number }).riadkov
    const spolu: number[] = []
    for (let den = 0; den < 6; den++) {
      await server.posunHodiny(den * DEN)
      await otec.posli({ typ: 'zazvon', okruh: 0 })
      await o(den * DEN + 2 * MINUTA, r.id)
      spolu.push((await cislo('ine')) + (await vZvoneni()))
    }
    expect(mama.zvoni()).toBe(6)
    expect(await vZvoneni()).toBeLessThanOrEqual(8)
    // Spolu sa nič nestratilo: každý deň pribudne to, čo sa naozaj zapísalo.
    for (let i = 1; i < 6; i++) expect(spolu[i]! - spolu[i - 1]!).toBeGreaterThanOrEqual(4)
  })

  it('R103 (Z10) server s vypnutým doručovaním o zvončekoch nehovorí a staré zabudne', async () => {
    const vypnuty = await spustiSkusobnyServer()
    try {
      const u = new Ucet()
      const r = new Rodina(u)
      const { s } = await zaloz(vypnuty.url, u.zariadenie(), r.id, r.retaz)
      s.posli({ typ: 'zazvon', okruh: 0 })
      await s.daj(0)
      expect(s.prijate.some((x) => x.typ === 'zvoncek_mam')).toBe(false)
      s.posli(new Clen(u.zariadenie(), r.id).sprava())
      expect((await s.chyba()).kod).toBe('bez_prava')
    } finally {
      await vypnuty.zastav()
    }
  })
})

describe('zvonček pridelenej pripomienky', () => {
  it('R123 (P1) viac pridelení naraz je jedno zazvonenie, len vybraným členom, nikdy tomu, kto pridelil, a kto to bol, na serveri neostane', async () => {
    const { r, clenovia } = await rodina('dospely', 'dieta')
    const [mama, otec, dieta] = clenovia as unknown as [Clen, Clen, Clen]
    const nakup = clenovia.map((c) => c.sprava())
    const pridelene = clenovia.map((c) => c.pripomienky())
    for (const [i, c] of clenovia.entries()) {
      expect(await c.posli(nakup[i]!)).toMatchObject({ typ: 'zvoncek_mam', podpis: nakup[i]!.podpis })
      expect(await c.posli(pridelene[i]!)).toMatchObject({ typ: 'zvoncek_pripomienky_mam', podpis: pridelene[i]!.podpis, zruseny: false, do: pridelene[i]!.okna.at(-1)!.do })
    }
    const zvonilo = () => clenovia.map((c, i) => c.zvonilo(pridelene[i]!))
    // Mama pridelí otcovi tri veci. Seba ani cudzí účet zazvoniť nemôže, aj keby ich vymenovala.
    for (let i = 0; i < 3; i++) mama.s.posli({ typ: 'pridelene', komu: [otec.z.ucet.clen, mama.z.ucet.clen, new Ucet().clen] })
    await mama.s.daj(0)
    // Kto pridelil, si server nepoznačí: v riadku zvonení je len ten, komu sa má zvoniť.
    const [zvonenia] = await server.sql<{ v: string }>(r.id, "SELECT CAST(v AS TEXT) AS v FROM meta WHERE k = 'zvonenia'")
    expect(zvonenia!.v).toContain(`p:${otec.z.id}`)
    expect(Object.entries((JSON.parse(zvonenia!.v) as { zariadenia: Record<string, object> }).zariadenia).filter(([, z]) => Object.keys(z).length > 0).map(([k]) => k)).toEqual([`p:${otec.z.id}`])
    await o(30_000, r.id)
    expect(zvonilo()).toEqual([0, 0, 0])
    await o(MINUTA + 5_000, r.id)
    expect(zvonilo()).toEqual([0, 1, 0])
    await o(HODINA, r.id)
    expect(clenovia.map((c) => c.zvoni())).toEqual([0, 1, 0])
    const doslo = sluzba.prijate.find((x) => x.adresa === otec.adresa)!
    expect(doslo.hlavicky).toMatchObject({ authorization: `vapid t=${pridelene[1]!.okna[0]!.listok}, k=${naB64(otec.kluc)}`, topic: pridelene[1]!.podpis, urgency: 'high' })
    expect(JSON.stringify(doslo.hlavicky)).not.toMatch(/pridel|pripom/i)
    // Vypnutý telefón sa to dozvie aj neskoro poobede; pri nákupe by po štyroch hodinách bolo neskoro.
    expect(Number(doslo.hlavicky['ttl'])).toBeGreaterThan(12 * 3600)

    // Dieťa smie prideliť rodičom, a prideliť sa dá aj jemu.
    await dieta.posli({ typ: 'pridelene', komu: [mama.z.ucet.clen, otec.z.ucet.clen] })
    await otec.posli({ typ: 'pridelene', komu: [dieta.z.ucet.clen] })
    await o(HODINA + 2 * MINUTA, r.id)
    expect(zvonilo()).toEqual([1, 2, 1])
    // Nákup ide svojou cestou.
    expect(clenovia.map((c, i) => c.zvonilo(nakup[i]!))).toEqual([0, 0, 0])
  })

  it('R123 (P2) nákup a pridelené si navzájom neberú odstup, denný počet ani „videné“', async () => {
    const { r, clenovia: [mama, otec] } = await rodina('dospely')
    const [nakup, pridelene] = [mama.sprava(), mama.pripomienky()]
    await mama.posli(nakup)
    await mama.posli(pridelene)
    const oboje = async () => {
      await otec.posli({ typ: 'zazvon', okruh: 0 })
      await otec.posli({ typ: 'pridelene', komu: [mama.z.ucet.clen] })
    }
    const zvonilo = () => [mama.zvonilo(nakup), mama.zvonilo(pridelene)]
    await oboje()
    await o(2 * MINUTA, r.id)
    expect(zvonilo()).toEqual([1, 1])
    await oboje()
    await mama.posli({ typ: 'videne' })
    await o(20 * MINUTA, r.id)
    expect(zvonilo()).toEqual([1, 2])
    await oboje()
    await mama.posli({ typ: 'pridelene_videne' })
    // Cudzie „videné“ nič neruší.
    await otec.posli({ typ: 'videne' })
    await o(40 * MINUTA, r.id)
    expect(zvonilo()).toEqual([2, 2])

    // Odstup desať minút a dvadsať za deň platí aj tu; nákup medzitým zvoní ďalej.
    const den = (Math.floor(Date.now() / DEN) + 1) * DEN - Date.now()
    const [n, p] = zvonilo() as [number, number]
    for (let i = 0; i < 50; i++) {
      await server.posunHodiny(den + i * 5 * MINUTA)
      await otec.posli({ typ: 'pridelene', komu: [mama.z.ucet.clen] })
      await o(den + i * 5 * MINUTA + 61_000, r.id)
    }
    expect(mama.zvonilo(pridelene)).toBe(p + 20)
    await oboje()
    await o(den + 5 * HODINA, r.id)
    expect(zvonilo()).toEqual([n + 1, p + 20])
  })

  it('R123 (P3) v tichých hodinách nezvoní; pridelenie a zazvonenie stoja pár riadkov a ďalšie počas čakania nič', async () => {
    const { r, clenovia } = await rodina('dospely', 'dospely', 'dospely')
    const [mama, otec, ...deti] = clenovia
    const cas = Date.now()
    const vOkne = [{ od: cas - HODINA, do: cas + 10 * MINUTA, listok: listok() }, { od: cas + 9 * HODINA, do: cas + 20 * HODINA, listok: listok() }]
    for (const c of clenovia) await c.posli(c.pripomienky({ okna: vOkne }))
    let { zapisane } = await server.stav()
    const po = async () => {
      const teraz = (await server.stav()).zapisane
      const von = teraz - zapisane
      zapisane = teraz
      return von
    }
    const vsetkym = { typ: 'pridelene', komu: clenovia.map((c) => c.z.ucet.clen) } as const
    await otec.posli(vsetkym)
    expect(await po()).toBeLessThanOrEqual(3)
    for (let i = 0; i < 5; i++) await otec.posli(vsetkym)
    expect(await po()).toBe(0)
    await o(2 * MINUTA, r.id)
    expect([mama, ...deti].map((c) => c.zvoni())).toEqual([1, 1, 1])
    expect(await po()).toBeLessThanOrEqual(3)
    await server.posunHodiny(11 * MINUTA)
    await otec.posli(vsetkym)
    for (const h of [1, 4, 8.9]) await o(h * HODINA, r.id)
    expect(mama.zvoni()).toBe(1)
    await o(9 * HODINA + MINUTA, r.id)
    expect(mama.zvoni()).toBe(2)
  })

  it('R124 (P4) odobratý člen, odpojené zariadenie, vypnutie a koniec lístkov nenechajú ani druhý zvonček; odobratý už nezazvoní', async () => {
    const { r, ucty, clenovia } = await rodina('dospely', 'dospely')
    const [mama, otec, babka] = clenovia as unknown as [Clen, Clen, Clen]
    const tablet = await new Clen(ucty[1]!.zariadenie(), r.id).pripoj()
    for (const c of [...clenovia, tablet]) for (const s of [c.sprava(), c.pripomienky()]) await c.posli(s)
    const riadky = async (c: Clen) => (await server.sql<{ k: string }>(r.id, "SELECT k FROM meta WHERE k LIKE '%:' || ?", c.z.id)).map((x) => x.k.split(':')[0]).sort()
    expect(await riadky(babka)).toEqual(['zvoncek', 'zvoncek-pripomienky'])
    await babka.posli({ typ: 'pridelene', komu: [mama.z.ucet.clen] })
    await pridajZaznam(mama.s, r, r.zaznam(ucty[0]!, { ukon: 'odober', clen: ucty[2]!.clen }))
    expect(await riadky(babka)).toEqual([])
    otec.s.posli({ typ: 'zablokuj', vyrok: ucty[1]!.vyrokZablokuj(tablet.z.id) })
    await otec.s.daj(0)
    expect(await riadky(tablet)).toEqual([])
    // Čo odobratý stihol pred odobratím, zazvoní; jemu samému a odpojenému tabletu nie.
    await otec.posli({ typ: 'pridelene', komu: [babka.z.ucet.clen] })
    await mama.posli({ typ: 'pridelene', komu: [otec.z.ucet.clen, babka.z.ucet.clen] })
    await o(2 * MINUTA, r.id)
    expect([mama.zvoni(), otec.zvoni(), babka.zvoni(), tablet.zvoni()]).toEqual([1, 1, 0, 0])

    // Kto vypne pridelené, tomu ostane nákup, a naopak.
    expect(await otec.posli({ ...zrusenie, typ: 'zvoncek_pripomienky' })).toMatchObject({ typ: 'zvoncek_pripomienky_mam', podpis: null, do: 0, zruseny: false })
    expect(await riadky(otec)).toEqual(['zvoncek'])
    expect(await mama.posli(zrusenie)).toMatchObject({ typ: 'zvoncek_mam', podpis: null })
    expect(await riadky(mama)).toEqual(['zvoncek-pripomienky'])
    await o(30 * DEN + HODINA, r.id)
    expect([...(await riadky(mama)), ...(await riadky(otec))]).toEqual([])
  })

  it('R124 (P5) odmietnutý odber sa ohlási správou toho druhu, ktorého sa týka', async () => {
    const { r, clenovia: [mama, otec] } = await rodina('dospely')
    const nakup = mama.sprava()
    const pridelene = mama.pripomienky()
    await mama.posli(nakup)
    await mama.posli(pridelene)
    sluzba.odpovedaj(() => 410)
    await otec.posli({ typ: 'pridelene', komu: [mama.z.ucet.clen] })
    mama.s.prijate.splice(0)
    await o(2 * MINUTA, r.id)
    await mama.s.daj(0)
    expect(mama.s.prijate.filter((x) => x.typ.startsWith('zvoncek'))).toEqual([{ typ: 'zvoncek_pripomienky_mam', podpis: null, do: 0, zruseny: true }])
    expect(await mama.posli(pridelene)).toMatchObject({ typ: 'zvoncek_pripomienky_mam', podpis: null, zruseny: true })
    expect(await mama.posli(nakup)).toMatchObject({ typ: 'zvoncek_mam', podpis: nakup.podpis, zruseny: false })
  })

  it('R125 (P6) po prihlásení sa server ohlási oboma správami; vypnutý žiadnou; strop piatich zariadení platí pre každý druh zvlášť', async () => {
    const { r, ucty, clenovia: [mama] } = await rodina()
    for (let i = 0; i < 5; i++) {
      const c = await new Clen(ucty[0]!.zariadenie(), r.id).pripoj()
      await c.s.daj(0)
      expect(c.s.prijate.filter((x) => x.typ.startsWith('zvoncek')).map((x) => x.typ)).toEqual(['zvoncek_mam', 'zvoncek_pripomienky_mam'])
      expect(await c.posli(c.sprava())).toMatchObject({ typ: 'zvoncek_mam' })
      expect(await c.posli(c.pripomienky())).toMatchObject({ typ: 'zvoncek_pripomienky_mam' })
    }
    expect(await mama.posli(mama.pripomienky())).toMatchObject({ typ: 'chyba', kod: 'plny', na: 'zvoncek_pripomienky' })
    expect(await mama.posli(mama.pripomienky({ adresa: 'https://fcm.googleapis.com@zly.example/' }))).toMatchObject({ typ: 'chyba', kod: 'nespravne', na: 'zvoncek_pripomienky' })
    // Verzia 0.3.0 berie za zvonček nákupu každý riadok, ktorý sa takto začína; po návrate na ňu by zvonila na nákup.
    const riadky = (await server.sql<{ k: string; v: string }>(r.id, "SELECT k, CAST(v AS TEXT) AS v FROM meta WHERE k LIKE 'zvoncek%'"))
    expect(riadky.filter((x) => x.k.startsWith('zvoncek:'))).toHaveLength(5)
    expect(riadky.filter((x) => x.k.startsWith('zvoncek-pripomienky:'))).toHaveLength(5)

    const { s } = await zaloz(server.url, ucty[0]!.zariadenie(), ucty[0]!.sukromny)
    s.posli(mama.pripomienky())
    expect((await s.chyba()).kod).toBe('bez_prava')

    const vypnuty = await spustiSkusobnyServer()
    try {
      const u = new Ucet()
      const inde = new Rodina(u)
      const { s: s2 } = await zaloz(vypnuty.url, u.zariadenie(), inde.id, inde.retaz)
      s2.posli({ typ: 'pridelene', komu: [u.clen] })
      s2.posli({ typ: 'pridelene_videne' })
      await s2.daj(0)
      expect(s2.prijate.some((x) => x.typ.startsWith('zvoncek'))).toBe(false)
      s2.posli(new Clen(u.zariadenie(), inde.id).pripomienky())
      expect((await s2.chyba()).kod).toBe('bez_prava')
    } finally {
      await vypnuty.zastav()
    }
  })
})
