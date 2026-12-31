// SPDX-License-Identifier: MPL-2.0
//
// Ktorú adresu smie mať odkaz (0024 „Bezpečnosť“). Odkaz mohol poslať aj iný člen rodiny alebo upravená aplikácia, preto sa
// overuje pri zápise aj pri čítaní; obal vo Windows a v Androide si to overí ešte raz sám.

const SCHEMY: readonly string[] = ['https:', 'http:', 'mailto:', 'tel:']
export const NAJDLHSIA_ADRESA = 2000

/** Adresa, ktorú smie odkaz otvoriť, v tvare, v akom sa uloží; inak `undefined`. Čo je bez `https://`, to sa doplní. */
export function adresaOdkazu(vstup: unknown): string | undefined {
  if (typeof vstup !== 'string') return undefined
  const t = vstup.trim()
  if (t === '' || t.length > NAJDLHSIA_ADRESA || /[\s\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/u.test(t)) return undefined
  // „www.skola.sk/a“ aj „skola.sk“; „mailto:“ a iné schémy ostanú, ako sú.
  const sDvojbodkou = /^[a-z][a-z0-9+.-]*:/iu.test(t) && !/^[^/:]+\.[a-z]{2,}:\d+(?:\/|$)/iu.test(t)
  if (!sDvojbodkou && !/^[^/?#@]+\.[\p{L}]{2,}(?::\d+)?(?:[/?#]|$)/u.test(t)) return undefined
  let u: URL
  try {
    u = new URL(sDvojbodkou ? t : `https://${t}`)
  } catch {
    return undefined
  }
  if (!SCHEMY.includes(u.protocol)) return undefined
  // Meno a heslo v adrese slúži skoro vždy na to, aby sa tvárila ako iná stránka: https://banka.sk@podvod.example
  if (u.protocol.startsWith('http') && (u.hostname === '' || u.username !== '' || u.password !== '')) return undefined
  if (!u.protocol.startsWith('http') && u.pathname === '') return undefined
  return u.href.length > NAJDLHSIA_ADRESA ? undefined : u.href
}

/** Čo stojí malým písmom pod názvom, aby odkaz nemohol klamať: doména, e-mail alebo číslo. */
export function kamVedieOdkaz(adresa: string): string {
  try {
    const u = new URL(adresa)
    if (u.protocol.startsWith('http')) return u.host.replace(/^www\./u, '')
    return decodeURIComponent(u.pathname)
  } catch {
    return adresa.slice(0, 80)
  }
}
