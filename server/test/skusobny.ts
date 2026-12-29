// SPDX-License-Identifier: AGPL-3.0-only
//
// Skutočný Worker v miestnom workerd pre testy servera aj jadra. Použitie:
//   import { spustiSkusobnyServer } from '@poznamkovnik/server/skusobny'
import { fileURLToPath } from 'node:url'
import { novyMiniflare, zostavWorker } from './miniflare'
import type { MoznostiServera, SkusobnyServer } from './skusobny-typy'

export { spustiSkusobnuSluzbu } from './sluzba'

const NASTAVENIA = {
  PRILOHY: 'vypnute', UPOZORNENIA: 'vypnute', APLIKACIA_MIN: '0.1.0', POVODY_NAVYSE: '', UCTY_MAX: '300', VELKOST_MAX_MB: '4500', RIADKY_MAX: '80000', CITANIE_MAX: '4000000',
  PRIESTORY_ADRESA_MAX: '20', CERSTVE_DNI: '7',
}

/**
 * Denné počty sa o polnoci UTC správne nulujú, takže test, ktorý ich sčítava alebo posúva hodiny po minútach, by pár minút denne
 * padal. Tesne pred polnocou preto celý beh (test aj server) žije o chvíľu neskôr, už v novom dni.
 */
const DEN = 86_400_000
const PRED_POLNOCOU = 20 * 60_000
const skutocnyCas = Date.now
const posunBehu = DEN - (skutocnyCas() % DEN) < PRED_POLNOCOU ? PRED_POLNOCOU : 0
if (posunBehu > 0) Date.now = () => skutocnyCas() + posunBehu
/** Budík objektu zvoní podľa skutočných hodín. S posunutým behom by prišiel o 20 minút neskôr, preto sa vtedy testy, ktoré naň čakajú, vynechajú. */
export const BUDIK_ZVONI_NACAS = posunBehu === 0

const VSTUP = fileURLToPath(new URL('./worker-skusobny.ts', import.meta.url))
const zostavy = new Map<string, Promise<string>>()

export async function spustiSkusobnyServer(moznosti: MoznostiServera = {}): Promise<SkusobnyServer> {
  const { vstup = VSTUP } = moznosti
  const zostava = zostavy.get(vstup) ?? zostavWorker({ entryPoints: [vstup] })
  zostavy.set(vstup, zostava)
  const mf = novyMiniflare(await zostava, { PRIESTOR: 'Priestor', SCHRANKA: 'Schranka' }, { ...NASTAVENIA, ...moznosti.nastavenia }, moznosti.kam)
  const url = (await mf.ready).origin
  const ovladaj = async <T>(co: string, udaje: object = {}): Promise<T> => {
    const o = await fetch(`${url}/skuska`, { method: 'POST', body: JSON.stringify({ co, ...udaje }) })
    if (!o.ok) throw new Error(`Ovládanie skúšobného servera zlyhalo (${co}): ${await o.text()}`)
    return (await o.json()) as T
  }
  if (posunBehu > 0) await ovladaj('hodiny', { posun: posunBehu })
  return {
    url,
    posunHodiny: (posun) => ovladaj('hodiny', { posun: posunBehu + posun }),
    budik: (meno) => ovladaj('budik', { meno }),
    zrusBudik: (meno) => ovladaj('zrus_budik', { meno }),
    budikSchranky: (meno) => ovladaj('budik', { trieda: 'Schranka', meno }),
    uspi: async (meno) => mf.unsafeEvictDurableObject('server', 'Priestor', { id: await ovladaj<string>('id', { meno }), webSockets: 'hibernate' }),
    prerus: (meno) => ovladaj('prerus', { meno }),
    prerusSchranku: (meno) => ovladaj('prerus', { trieda: 'Schranka', meno }),
    zabudni: (meno) => ovladaj('zabudni', { meno }),
    dennyLimit: (zapnute, po = 0) => ovladaj('limit', { zapnute, po }),
    sql: (meno, prikaz, ...hodnoty) => ovladaj('sql', { meno, prikaz, hodnoty }),
    sqlSchranky: (meno, prikaz, ...hodnoty) => ovladaj('sql', { trieda: 'Schranka', meno, prikaz, hodnoty }),
    stav: () => ovladaj('stav'),
    zastav: () => mf.dispose(),
  }
}
