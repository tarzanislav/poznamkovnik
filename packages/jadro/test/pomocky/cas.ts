// SPDX-License-Identifier: MPL-2.0
import { afterEach, beforeAll, beforeEach, vi } from 'vitest'
import { type Oneskorenia, Plan } from './plan'
import { dobehniPracu } from './skutocna-praca'

/** 22. 12. 2026, 17:00 UTC */
export const ZACIATOK = Date.UTC(2026, 11, 22, 17)

/** Simulovaný čas pre celý súbor testov. IndexedDB v testoch beží na `setImmediate`, ten ostáva skutočný. */
export function simulovanyCas(): void {
  // Skutočný čas testu závisí od vyťaženia stroja; čo sa má stať včas, sa meria v simulovanom čase.
  vi.setConfig({ testTimeout: 60_000 })
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'], now: ZACIATOK })
  })
  afterEach(() => {
    vi.useRealTimers()
  })
}

let skutocny = false
export const jeSkutocnyCas = (): boolean => skutocny
/** Testy proti skutočnému serveru: čas sa neposúva, len sa naň čaká. */
export function skutocnyCas(): void {
  vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 })
  beforeAll(() => {
    skutocny = true
  })
}
const pocka = (ms: number): Promise<void> => new Promise((s) => setTimeout(s, ms))

let plan: Plan | undefined
/** Vykoná test na jedinej časovej osi, ktorú určuje semienko (`plan.ts`); ostatné pomôcky sa jej prispôsobia. */
export async function riadene<T>(semienko: number, f: (p: Plan) => Promise<T>, ulozisko?: Oneskorenia): Promise<T> {
  const p = new Plan(semienko, ZACIATOK, ulozisko)
  const vrat = p.nasad()
  plan = p
  try {
    return await f(p)
  } finally {
    plan = undefined
    vrat()
  }
}

/** Nechá dobehnúť úložisko a mikroúlohy bez posunu času. Pri riadenom pláne je to `kol` milisekúnd. */
export async function dobehni(kol = 12): Promise<void> {
  if (plan !== undefined) return plan.posun(kol)
  for (let i = 0; i < kol; i++) {
    await new Promise<void>((s) => setImmediate(s))
    await dobehniPracu()
  }
}

/** Posunie čas po malých krokoch a medzi nimi nechá dobehnúť úložisko. */
export async function posun(ms: number, krok = 100): Promise<void> {
  if (skutocny) return pocka(ms)
  if (plan !== undefined) return plan.posun(ms)
  await dobehni()
  let zostava = ms
  while (zostava > 0) {
    const k = Math.min(krok, zostava)
    await vi.advanceTimersByTimeAsync(k)
    await dobehni(6)
    zostava -= k
  }
}

/** Posúva čas, kým podmienka neplatí; po `najviac` ms zlyhá. */
export async function kym(podmienka: () => boolean | Promise<boolean>, co: string | (() => string), najviac = 60_000): Promise<void> {
  const koniec = Date.now() + najviac
  for (let i = 0; i <= najviac && (!skutocny || Date.now() < koniec); i += skutocny ? 20 : 100) {
    if (await podmienka()) return
    await posun(skutocny ? 20 : 100)
  }
  throw new Error(`Nestalo sa do ${najviac / 1000} s: ${typeof co === 'string' ? co : co()}`)
}

/** Čaká na `Promise`, ktorý na svoje splnenie potrebuje aj posun času. */
export async function pockaj<T>(slub: Promise<T>, najviac = 60_000): Promise<T> {
  let stav: { hodnota: T } | { chyba: unknown } | undefined
  slub.then(
    (hodnota) => (stav = { hodnota }),
    (chyba: unknown) => (stav = { chyba }),
  )
  await dobehni()
  for (let i = 0; i <= najviac && stav === undefined; i += 50) await posun(50, 50)
  if (stav === undefined) throw new Error(`Promise sa nesplnil do ${najviac / 1000} s`)
  if ('chyba' in stav) throw stav.chyba
  return stav.hodnota
}
