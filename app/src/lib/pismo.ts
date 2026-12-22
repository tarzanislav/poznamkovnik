// SPDX-License-Identifier: MPL-2.0
// Písmo azbuky. Pomocný skript ho nesťahuje dopredu všetkým; uloží si ho, až keď ho niekto naozaj používa.

import azbuka from '@fontsource-variable/onest/files/onest-cyrillic-wght-normal.woff2?url'

export async function pripravPismo(): Promise<void> {
  await import('../styl/azbuka.css')
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    void navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ doplnit: azbuka })).catch(() => {})
  }
}
