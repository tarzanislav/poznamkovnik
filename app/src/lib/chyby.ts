// SPDX-License-Identifier: MPL-2.0
// Posledné chyby na účely „Napíš nám“. Pamätá sa len kód alebo druh chyby a miesto v kóde aplikácie,
// nikdy nie jej text: v ňom by mohol byť kus poznámky.

const NAJVIAC = 5
let posledne: readonly string[] = []

/** `offline`, `ine/QuotaExceededError` alebo `TypeError index-Dx3k.js:1:2045`. */
export function popisChyby(chyba: unknown): string {
  const { kod, name, stack, cause } = (chyba ?? {}) as { kod?: unknown; name?: unknown; stack?: unknown; cause?: { name?: unknown } }
  const slovo = (x: unknown): x is string => typeof x === 'string' && /^[A-Za-z_]{1,40}$/.test(x)
  const druh = [[kod, name].find(slovo) ?? 'ine', cause?.name].filter(slovo).join('/')
  const miesto = typeof stack === 'string' ? /\/assets\/([\w-]{1,60}\.js:\d{1,7}:\d{1,7})/.exec(stack)?.[1] : undefined
  return miesto && kod === undefined ? `${druh} ${miesto}` : druh
}

export function zaznamenajChybu(chyba: unknown): void {
  posledne = [popisChyby(chyba), ...posledne].slice(0, NAJVIAC)
}

/** Najnovšia prvá. */
export const posledneChyby = (): readonly string[] => posledne

export function sledujChyby(): void {
  addEventListener('error', (e) => zaznamenajChybu(e.error))
  addEventListener('unhandledrejection', (e) => zaznamenajChybu(e.reason))
}
