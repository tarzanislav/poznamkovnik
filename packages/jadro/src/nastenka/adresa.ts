// SPDX-License-Identifier: MPL-2.0
//
// Ktorú adresu smie mať odkaz (0024 „Bezpečnosť“). Odkaz mohol poslať aj iný člen rodiny alebo upravená aplikácia, preto sa
// overuje pri zápise aj pri čítaní; obal vo Windows a v Androide si schému overí ešte raz sám.

const SCHEMY: readonly string[] = ['https:', 'http:', 'mailto:', 'tel:']
export const NAJDLHSIA_ADRESA = 2000

const cista = (s: string): string => {
  try {
    return decodeURIComponent(s)
  } catch {
    return ''
  }
}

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
  // Číslo alebo adresa a nič viac: „**21*…#“ by presmerovalo hovory a „?bcc=…&body=…“ by v e-maile pripravilo, čo na dlaždici nevidno.
  if (!u.protocol.startsWith('http')) {
    const cislo = /^\+?[\d(][\d ()./-]{1,30}$/u.test(cista(u.pathname)) && u.host === '' && u.search === '' && u.hash === ''
    if (u.protocol === 'tel:') return cislo ? `tel:${cista(u.pathname).replace(/[^\d+]/gu, '')}` : undefined
    return /^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/iu.test(u.pathname) ? `mailto:${u.pathname}` : undefined
  }
  return u.href.length > NAJDLHSIA_ADRESA ? undefined : u.href
}

/** Čo stojí malým písmom pod názvom, aby odkaz nemohol klamať: doména, e-mail alebo číslo. Z dlhej domény sa vynechá začiatok; komu patrí, je na konci. */
export function kamVedieOdkaz(adresa: string): string {
  try {
    const u = new URL(adresa)
    if (u.protocol.startsWith('http')) {
      const kam = u.host.replace(/^www\./u, '')
      return kam.length > 40 ? `…${kam.slice(-39)}` : kam
    }
    return decodeURIComponent(u.pathname)
  } catch {
    return adresa.slice(0, 80)
  }
}
