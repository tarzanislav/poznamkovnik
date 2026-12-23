// SPDX-License-Identifier: MPL-2.0
// Čo potrebuje len niekto (písmo azbuky, obrázky počasia), pomocný skript nesťahuje dopredu všetkým; uloží si to, až keď
// to niekto naozaj používa. Potom to má aj bez internetu.

import azbuka from '@fontsource-variable/onest/files/onest-cyrillic-wght-normal.woff2?url'

export async function pripravPismo(): Promise<void> {
  await import('../styl/azbuka.css')
  ulozNaNeskor(azbuka)
}

/** `subor` musí byť v zozname NA_VYZIADANIE (zostavenie/zasuvka.ts), iné pomocný skript nechá tak. */
export function ulozNaNeskor(subor: string): void {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    void navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ doplnit: subor })).catch(() => {})
  }
}
