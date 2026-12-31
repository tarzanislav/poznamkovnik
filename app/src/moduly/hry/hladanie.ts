// SPDX-License-Identifier: MPL-2.0
// Premýšľanie počítača po kúskoch: hľadanie je generátor, ktorý sa často vzdá slova, takže obrazovka medzitým kreslí a
// počúva. Netreba pomocné vlákno ani jeho súbor navyše.

/** Generátor cestou dáva najlepší doterajší ťah, na konci konečný. */
export type Hladanie<T> = Generator<T | undefined, T, void>

/** Dopočíta, najviac však do `limit` ms; potom platí posledný známy ťah. `undefined` = zrušené. */
export async function premysli<T>(h: Hladanie<T>, limit: number, zrusene: () => boolean): Promise<T | undefined> {
  const zaciatok = performance.now()
  let najlepsi: T | undefined
  for (;;) {
    const kus = performance.now()
    do {
      const k = h.next()
      if (k.done) return zrusene() ? undefined : k.value
      najlepsi = k.value ?? najlepsi
    } while (performance.now() - kus < 9)
    if (najlepsi !== undefined && performance.now() - zaciatok > limit) return zrusene() ? undefined : najlepsi
    await new Promise((s) => setTimeout(s))
    if (zrusene()) return undefined
  }
}

/** Naraz, pre skúšky; `krokov` nahrádza čas, aby výsledok nezávisel od stroja. */
export function hned<T>(h: Hladanie<T>, krokov = Infinity): T {
  let najlepsi: T | undefined
  for (let i = 0; ; i++) {
    const k = h.next()
    if (k.done) return k.value
    najlepsi = k.value ?? najlepsi
    if (i >= krokov && najlepsi !== undefined) return najlepsi
  }
}
