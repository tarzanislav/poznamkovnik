// SPDX-License-Identifier: MPL-2.0
//
// Web Push v prehliadači: povolenie, odber a rozhovor s pomocným skriptom (zostavenie/sw.js). O tom, kedy čo urobiť,
// rozhoduje jadro (pripomienky/dorucovanie.ts); odtiaľto sa na nič samo nepýta ani nič neposiela.

import type { OdberPrehliadaca, UkazaneUpozornenie } from '@poznamkovnik/jadro'
import type { WebPush } from './rozhranie'

const SPRAVA_NAJVIAC = 5_000

const zBajtov = (b: ArrayBuffer | null): Uint8Array => new Uint8Array(b ?? new ArrayBuffer(0))
const zOdberu = (o: PushSubscription): OdberPrehliadaca => ({ adresa: o.endpoint, p256dh: zBajtov(o.getKey('p256dh')), auth: zBajtov(o.getKey('auth')) })

export function webPush(kontajner: ServiceWorkerContainer, okolie: { readonly iphoneBezPlochy: () => boolean; readonly povod: string }): WebPush {
  const vie = 'PushManager' in globalThis && 'Notification' in globalThis
  const odber = async () => (await (await kontajner.getRegistration())?.pushManager.getSubscription()) ?? undefined

  /** Otázka na skript, ktorý práve riadi upozornenia; bez odpovede nič. */
  async function opytajSaSkriptu(co: unknown): Promise<unknown> {
    const skript = (await kontajner.getRegistration())?.active
    if (!skript) return undefined
    const { port1, port2 } = new MessageChannel()
    return new Promise((hotovo) => {
      const casovac = setTimeout(() => hotovo(undefined), SPRAVA_NAJVIAC)
      port1.onmessage = ({ data }) => (clearTimeout(casovac), hotovo(data))
      skript.postMessage(co, [port2])
    })
  }

  return {
    push: {
      povod: okolie.povod,
      povolenie() {
        // Safari na iPhone upozornenia ponúka, až keď aplikácia beží z plochy.
        if (!vie) return okolie.iphoneBezPlochy() ? 'plocha' : 'nevie'
        return { granted: 'povolene', denied: 'odmietnute', default: 'mozno' }[Notification.permission] as 'povolene' | 'odmietnute' | 'mozno'
      },
      opytajSa: async () => void (await Notification.requestPermission()),
      async odber() {
        const o = await odber()
        return o && zOdberu(o)
      },
      async prihlas(kluc) {
        const registracia = await kontajner.ready
        // S iným kľúčom prehliadač nový odber nedovolí, kým starý existuje.
        await (await registracia.pushManager.getSubscription())?.unsubscribe()
        return zOdberu(await registracia.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(kluc) }))
      },
      zrus: async () => void (await (await odber())?.unsubscribe()),
    },

    pocuvaj(volaj) {
      const vyzdvihni = async () => {
        const co = (await opytajSaSkriptu('ukazane')) as readonly UkazaneUpozornenie[] | undefined
        if (Array.isArray(co) && co.length > 0) volaj.ukazane(co)
      }
      const sprava = ({ data }: MessageEvent) => {
        if (data === 'ukazane') void vyzdvihni()
        else if (typeof data?.otvor === 'string') volaj.otvor(data.otvor)
      }
      const navrat = () => document.visibilityState === 'visible' && void vyzdvihni()
      kontajner.addEventListener('message', sprava)
      document.addEventListener('visibilitychange', navrat)
      void vyzdvihni()
      return () => {
        kontajner.removeEventListener('message', sprava)
        document.removeEventListener('visibilitychange', navrat)
      }
    },

    ulozVyzvu: async (vyzva) => void (await kontajner.getRegistration())?.active?.postMessage({ vyzva }),
  }
}
