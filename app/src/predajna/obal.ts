// SPDX-License-Identifier: MPL-2.0
// Čo samostatnej stránke dá obal pre Android (predajna-android, MainActivity.kt). V obyčajnom prehliadači obal nie je
// a to isté urobí prehliadač sám.

interface Kanal {
  postMessage(sprava: string): void
  onmessage: ((e: MessageEvent<string>) => void) | null
}
const kanal = (): Kanal | undefined => (globalThis as { obal?: Kanal }).obal

export const vObale = (): boolean => kanal() !== undefined

type Prikaz =
  | { readonly co: 'uloz'; readonly nazov: string; readonly typ: string; readonly bajty: string }
  | { readonly co: 'tlac' }
  | { readonly co: 'svietit'; readonly ano: boolean }

const cakaju = new Map<number, (ano: boolean) => void>()
let cislo = 0

function povedz(prikaz: Prikaz): Promise<boolean> {
  const k = kanal()
  if (!k) return Promise.resolve(false)
  k.onmessage ??= (e) => {
    const o = JSON.parse(e.data) as { cislo: number; vysledok: string }
    cakaju.get(o.cislo)?.(o.vysledok === 'hotovo')
    cakaju.delete(o.cislo)
  }
  return new Promise((hotovo) => {
    cakaju.set(++cislo, hotovo)
    k.postMessage(JSON.stringify({ ...prikaz, cislo }))
  })
}

async function naBase64(b: Blob): Promise<string> {
  const bajty = new Uint8Array(await b.arrayBuffer())
  let text = ''
  for (let i = 0; i < bajty.length; i += 0x8000) text += String.fromCharCode(...bajty.subarray(i, i + 0x8000))
  return btoa(text)
}

/** Uloží súbor tam, kam človek povie. `false`: rozmyslel si to alebo sa to nepodarilo. */
export async function ulozSubor(obsah: Blob, nazov: string): Promise<boolean> {
  if (vObale()) return povedz({ co: 'uloz', nazov, typ: obsah.type || 'application/octet-stream', bajty: await naBase64(obsah) })
  const adresa = URL.createObjectURL(obsah)
  const a = Object.assign(document.createElement('a'), { href: adresa, download: nazov })
  a.click()
  setTimeout(() => URL.revokeObjectURL(adresa), 60_000)
  return true
}

/** Vytlačí, čo je na stránke určené na tlač (`@media print`). */
export const vytlac = (): void => void (vObale() ? povedz({ co: 'tlac' }) : print())

/** Na tabuli a pri dlhej úlohe obrazovka nemá zhasnúť. Vráti, ako to skončiť. */
export async function nechajSvietit(): Promise<() => void> {
  if (vObale()) {
    await povedz({ co: 'svietit', ano: true })
    return () => void povedz({ co: 'svietit', ano: false })
  }
  let zamok: WakeLockSentinel | undefined
  // Systém zámok pri odchode do pozadia zruší, po návrate ho treba pýtať znova.
  const zamkni = async (): Promise<void> => {
    if (document.visibilityState === 'visible') zamok = await navigator.wakeLock?.request('screen').catch(() => undefined)
  }
  document.addEventListener('visibilitychange', zamkni)
  await zamkni()
  return () => {
    document.removeEventListener('visibilitychange', zamkni)
    void zamok?.release().catch(() => {})
  }
}
