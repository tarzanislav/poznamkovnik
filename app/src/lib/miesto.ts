// SPDX-License-Identifier: MPL-2.0
// Kde človek práve je: po aktualizácii má byť na tej istej obrazovke a na tom istom mieste zoznamu.
// Drží sa len v tomto okne (sessionStorage), len do najbližšieho načítania a bez textov, iba Id a vzdialenosti.

const KLUC = 'poznamkovnik-miesto'

interface Miesto {
  readonly adresa: string
  readonly posuny: readonly (readonly [string, number])[]
  readonly stavy: Readonly<Record<string, unknown>>
}

const zdroje = new Map<string, () => unknown>()

function precitaj(): Miesto | undefined {
  try {
    const text = sessionStorage.getItem(KLUC)
    sessionStorage.removeItem(KLUC)
    const m = JSON.parse(text ?? 'null') as Miesto | null
    return m?.adresa === location.hash ? m : undefined
  } catch {
    return undefined
  }
}
const predtym = precitaj()
const stavy = new Map(Object.entries(predtym?.stavy ?? {}))

/** Obrazovka povie, čo okrem adresy treba zachovať (napr. vybraný zošit). Vráti to, čo si odložila pred aktualizáciou. */
export function pamatajMiesto<T>(kluc: string, ziskaj: () => T): { readonly predtym: T | undefined; readonly zabudni: () => void } {
  zdroje.set(kluc, ziskaj)
  const v = stavy.get(kluc) as T | undefined
  stavy.delete(kluc)
  return { predtym: v, zabudni: () => zdroje.delete(kluc) }
}

/** Cesta k prvku podľa poradia detí; po obnovení je na tej istej obrazovke rovnaká. */
function cestaPrvku(prvok: Element): string {
  const casti: string[] = []
  for (let p: Element | null = prvok; p && p !== document.body; p = p.parentElement) casti.unshift(`${p.localName}:nth-child(${[...p.parentElement!.children].indexOf(p) + 1})`)
  return ['body', ...casti].join('>')
}

export function ulozMiesto(): void {
  try {
    const posuny = [...document.querySelectorAll('#app *')].filter((p) => p.scrollTop > 0).map((p) => [cestaPrvku(p), p.scrollTop] as const)
    const m: Miesto = { adresa: location.hash, posuny, stavy: Object.fromEntries([...zdroje].map(([k, f]) => [k, f()])) }
    sessionStorage.setItem(KLUC, JSON.stringify(m))
  } catch {
    // Bez úložiska okna sa zoznam len otvorí od začiatku.
  }
}

/** Prechod sa nepodaril; pri inom načítaní by staré miesto len mýlilo. */
export function zahodMiesto(): void {
  try {
    sessionStorage.removeItem(KLUC)
  } catch {
    // nebolo kam uložiť
  }
}

/** Zoznam, ktorý takto dlho nenarástol, už nenarastie. */
const USTALENY = 700

/** Posunie zoznamy na pôvodné miesto, len čo sú dosť dlhé. Keď človek začne posúvať sám, prestane. */
export function obnovPosuny(): void {
  let ostava = (predtym?.posuny ?? []).map(([cesta, kam]) => ({ cesta, kam, vyska: -1, od: 0 }))
  if (ostava.length === 0) return
  const koniec = performance.now() + 5_000
  const zrus = () => (ostava = [])
  const UDALOSTI = ['pointerdown', 'wheel', 'touchstart', 'keydown']
  for (const u of UDALOSTI) addEventListener(u, zrus, { capture: true, passive: true, once: true })
  const krok = () => {
    const teraz = performance.now()
    ostava = ostava.filter((o) => {
      const p = document.querySelector(o.cesta)
      if (!p) return true
      const najviac = p.scrollHeight - p.clientHeight
      if (najviac < o.kam - 1) {
        // Zoznam môže byť kratší než predtým: oznam o novej verzii mu dole pridával miesto. Vtedy patrí človek na koniec, nie na začiatok.
        if (p.scrollHeight !== o.vyska) [o.vyska, o.od] = [p.scrollHeight, teraz]
        if (najviac <= 0 || teraz - o.od < USTALENY) return true
        p.scrollTop = najviac
        return false
      }
      p.scrollTop = o.kam
      return Math.abs(p.scrollTop - o.kam) > 1
    })
    if (ostava.length > 0 && teraz < koniec) requestAnimationFrame(krok)
    else for (const u of UDALOSTI) removeEventListener(u, zrus, { capture: true })
  }
  krok()
}
