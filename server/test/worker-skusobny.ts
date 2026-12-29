// SPDX-License-Identifier: AGPL-3.0-only
//
// Skutočný Worker obalený ovládaním pre testy. Do vydania nejde: zostava servera sa začína
// v `src/index.ts`, ktorý z priečinka `test/` nič nepreberá (stráži to kontrola repozitára).
import worker, { Priestor as SkutocnyPriestor, Schranka as SkutocnaSchranka } from '../src/index'
import { nastavAutora } from '../src/autor'
import { nastavHodiny } from '../src/hodiny'
import type { Prostredie } from '../src/prostredie'

const stav = { posun: 0, limit: false, limitPo: 0, zapisane: 0, precitane: 0, instancie: 0, sluzba: '', budiky: 0, odpovede: [] as unknown[] }
nastavHodiny(() => Date.now() + stav.posun)

/**
 * Miestny workerd jurisdikcie nepozná (`jurisdiction()` v ňom vyhodí chybu). Náhrada pustí len
 * `eu` a nič iné nevie, takže test zlyhá, ak by kód otvoril objekt mimo jurisdikcie.
 * Skutočnú jurisdikciu overí až skúšobný program v Cloudflare (server/skuska/).
 */
const lenEu = <T extends Rpc.DurableObjectBranded>(ns: DurableObjectNamespace<T>): DurableObjectNamespace<T> =>
  ({
    jurisdiction: (j: string) => {
      if (j !== 'eu') throw new Error('iná jurisdikcia než eu')
      return ns
    },
  }) as unknown as DurableObjectNamespace<T>
const prostredie = (env: Prostredie & { readonly ODKAZY_KLUC?: string; readonly SKUSOBNA_SLUZBA?: string }): Prostredie => {
  nastavAutora(env.ODKAZY_KLUC ?? '')
  stav.sluzba = env.SKUSOBNA_SLUZBA ?? ''
  return { ...env, PRIESTOR: lenEu(env.PRIESTOR), SCHRANKA: lenEu(env.SCHRANKA) }
}

type Riadky = Record<string, SqlStorageValue>[]
const doJson = (r: Riadky): unknown =>
  r.map((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v instanceof ArrayBuffer ? { hex: hex(v) } : v])))
const hex = (b: ArrayBuffer): string => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')

export class Priestor extends SkutocnyPriestor {
  constructor(ctx: DurableObjectState, env: Prostredie) {
    super(ctx, prostredie(env))
    stav.instancie += 1
  }
  protected override sql<R extends Record<string, SqlStorageValue>>(prikaz: string, ...hodnoty: (SqlStorageValue | Uint8Array<ArrayBuffer>)[]): R[] {
    if (stav.limit && !prikaz.startsWith('SELECT') && (stav.limitPo -= 1) < 0) throw new Error('Exceeded allowed rows written in Durable Objects free tier.')
    return super.sql<R>(prikaz, ...hodnoty)
  }
  protected override zapocitaj(prikaz: string, zapisanych: number, precitanych: number): void {
    super.zapocitaj(prikaz, zapisanych, precitanych)
    stav.zapisane += zapisanych
    stav.precitane += precitanych
  }
  /** Skutočná adresa ide len v hlavičke; bez skúšobnej služby sa nepošle nič. */
  protected override odovzdaj(adresa: URL, poziadavka: RequestInit): Promise<Response> {
    if (stav.sluzba === 'naozaj') {
      return super.odovzdaj(adresa, poziadavka).then(async (o) => {
        const telo = await o.text()
        stav.odpovede.push({ hostitel: adresa.host, stav: o.status, telo: telo.slice(0, 300), dlzka: (poziadavka.body as Uint8Array).length })
        return new Response(telo || null, { status: o.status })
      }, (e: unknown) => {
        stav.odpovede.push({ hostitel: adresa.host, chyba: String(e) })
        throw e
      })
    }
    if (!stav.sluzba) return Promise.reject(new Error('bez skúšobnej služby'))
    return fetch(stav.sluzba, { ...poziadavka, headers: { ...(poziadavka.headers as Record<string, string>), 'x-adresa': adresa.href } })
  }
  override alarm(): Promise<void> {
    stav.budiky += 1
    return super.alarm()
  }
  skuskaSql(prikaz: string, hodnoty: SqlStorageValue[]): unknown {
    return doJson(this.ctx.storage.sql.exec(prikaz, ...hodnoty).toArray())
  }
  async skuskaBudik(): Promise<number | null> {
    const cas = await this.ctx.storage.getAlarm()
    await this.alarm()
    return cas
  }
  skuskaZrusBudik(): Promise<void> {
    return this.ctx.storage.deleteAlarm()
  }
  skuskaId(): string {
    return this.ctx.id.toString()
  }
  async skuskaZabudni(): Promise<void> {
    await this.ctx.storage.deleteAll()
    await this.ctx.storage.sync()
    this.ctx.abort('strata úložiska')
  }
  skuskaPrerus(): void {
    this.ctx.abort('výpadok')
  }
}

export class Schranka extends SkutocnaSchranka {
  constructor(ctx: DurableObjectState, env: Prostredie) {
    super(ctx, prostredie(env))
  }
  skuskaSql(prikaz: string, hodnoty: SqlStorageValue[]): unknown {
    return doJson(this.ctx.storage.sql.exec(prikaz, ...hodnoty).toArray())
  }
  async skuskaBudik(): Promise<number | null> {
    const cas = await this.ctx.storage.getAlarm()
    await this.ctx.storage.deleteAlarm()
    await this.alarm()
    return cas
  }
  skuskaId(): string {
    return this.ctx.id.toString()
  }
  async skuskaZabudni(): Promise<void> {
    await this.ctx.storage.deleteAll()
    await this.ctx.storage.sync()
    this.ctx.abort('strata úložiska')
  }
  skuskaPrerus(): void {
    this.ctx.abort('výpadok')
  }
}

interface Prikaz {
  readonly co: 'hodiny' | 'limit' | 'stav' | 'sql' | 'budik' | 'zrus_budik' | 'zabudni' | 'prerus' | 'id'
  readonly meno?: string
  readonly trieda?: 'Priestor' | 'Schranka'
  readonly posun?: number
  readonly zapnute?: boolean
  readonly po?: number
  readonly prikaz?: string
  readonly hodnoty?: (string | number | null)[]
}

async function ovladaj(p: Prikaz, env: Prostredie): Promise<unknown> {
  const priestor = () => {
    const ns = (env.PRIESTOR as unknown as DurableObjectNamespace<Priestor>)
    return ns.get(ns.idFromName(p.meno ?? ''))
  }
  const schranka = () => {
    const ns = (env.SCHRANKA as unknown as DurableObjectNamespace<Schranka>)
    return ns.get(ns.idFromName(p.meno ?? ''))
  }
  const objekt = () => (p.trieda === 'Schranka' ? schranka() : priestor())
  switch (p.co) {
    case 'hodiny': stav.posun = p.posun ?? 0; return null
    case 'limit': stav.limit = p.zapnute ?? false; stav.limitPo = p.po ?? 0; return null
    case 'stav': return stav
    case 'sql': return objekt().skuskaSql(p.prikaz ?? '', p.hodnoty ?? [])
    case 'budik': return objekt().skuskaBudik()
    case 'zrus_budik': return (await priestor().skuskaZrusBudik()) ?? null
    case 'id': return objekt().skuskaId()
    // `abort` ukončí aj toto volanie, preto chybu nečakáme ako výsledok.
    case 'zabudni': return objekt().skuskaZabudni().catch(() => null)
    case 'prerus': return (objekt().skuskaPrerus() as unknown as Promise<void>).catch(() => null)
  }
}

let poradie = 0

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname === '/skuska') return Response.json((await ovladaj(await request.json<Prikaz>(), env)) ?? null)
    // Klient v Node hlavičku Origin neposiela; každé spojenie má bez výslovnej adresy inú adresu.
    const hlavicky = new Headers(request.headers)
    if (!hlavicky.has('origin')) hlavicky.set('origin', 'https://tauri.localhost')
    if (hlavicky.get('origin') === 'ziadny') hlavicky.delete('origin')
    const n = (poradie += 1)
    hlavicky.set('cf-connecting-ip', hlavicky.get('x-skusobna-adresa') ?? `10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}`)
    return worker.fetch(new Request(request, { headers: hlavicky }), prostredie(env))
  },
} satisfies ExportedHandler<Prostredie>
