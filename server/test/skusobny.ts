// SPDX-License-Identifier: AGPL-3.0-only
//
// Skutočný Worker v miestnom workerd pre testy servera aj jadra. Použitie:
//   import { spustiSkusobnyServer } from '@poznamkovnik/server/skusobny'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { Log, LogLevel, Miniflare } from 'miniflare'
import type { MoznostiServera, SkusobnyServer } from './skusobny-typy'

const NASTAVENIA = {
  PRILOHY: 'vypnute', APLIKACIA_MIN: '0.1.0', POVODY_NAVYSE: '', UCTY_MAX: '300', RIADKY_MAX: '80000', PRIESTORY_ADRESA_MAX: '20',
}

let zostava: Promise<string> | undefined
const zostav = (): Promise<string> =>
  (zostava ??= build({
    entryPoints: [fileURLToPath(new URL('./worker-skusobny.ts', import.meta.url))],
    bundle: true, format: 'esm', target: 'es2024', external: ['cloudflare:workers'], write: false, logLevel: 'silent',
  }).then((v) => v.outputFiles[0]!.text))

export async function spustiSkusobnyServer(moznosti: MoznostiServera = {}): Promise<SkusobnyServer> {
  const kod = await zostav()
  const nastavenia = Object.entries({ ...NASTAVENIA, ...moznosti.nastavenia }).map(([k, value]) => [k, { type: 'text' as const, value }])
  const objekt = (exportName: string) => ({ type: 'durable-object' as const, worker: 'server', exportName })
  const trieda = { type: 'durable-object' as const, storage: 'sqlite' as const }
  const mf = new Miniflare({
    host: '127.0.0.1', port: 0, log: new Log(LogLevel.ERROR),
    workers: [{
      config: {
        name: 'server', compatibilityDate: '2026-12-01',
        manifest: { mainModule: 'worker.js', modulesRoot: '/', modules: { 'worker.js': { type: 'esm', contents: kod } } },
        env: { ...Object.fromEntries(nastavenia), PRIESTOR: objekt('Priestor'), SCHRANKA: objekt('Schranka') },
        exports: { Priestor: trieda, Schranka: trieda },
      },
      dev: { rootPath: '/' },
    }],
  })
  const url = (await mf.ready).origin
  const ovladaj = async <T>(co: string, udaje: object = {}): Promise<T> => {
    const o = await fetch(`${url}/skuska`, { method: 'POST', body: JSON.stringify({ co, ...udaje }) })
    if (!o.ok) throw new Error(`Ovládanie skúšobného servera zlyhalo (${co}): ${await o.text()}`)
    return (await o.json()) as T
  }
  return {
    url,
    posunHodiny: (posun) => ovladaj('hodiny', { posun }),
    budik: (meno) => ovladaj('budik', { meno }),
    uspi: async (meno) => mf.unsafeEvictDurableObject('server', 'Priestor', { id: await ovladaj<string>('id', { meno }), webSockets: 'hibernate' }),
    prerus: (meno) => ovladaj('prerus', { meno }),
    zabudni: (meno) => ovladaj('zabudni', { meno }),
    dennyLimit: (zapnute) => ovladaj('limit', { zapnute }),
    sql: (meno, prikaz, ...hodnoty) => ovladaj('sql', { meno, prikaz, hodnoty }),
    sqlSchranky: (meno, prikaz, ...hodnoty) => ovladaj('sql', { trieda: 'Schranka', meno, prikaz, hodnoty }),
    stav: () => ovladaj('stav'),
    zastav: () => mf.dispose(),
  }
}
