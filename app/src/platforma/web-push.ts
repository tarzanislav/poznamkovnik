// SPDX-License-Identifier: MPL-2.0
//
// Web Push v prehliadači: povolenie, odber a rozhovor s pomocným skriptom (zostavenie/sw.js). O tom, kedy čo urobiť,
// rozhoduje jadro (pripomienky/dorucovanie.ts); odtiaľto sa na nič samo nepýta ani nič neposiela.

import type { OdberPrehliadaca, UkazaneUpozornenie } from '@poznamkovnik/jadro'
import type { ObalPlatformy } from './rozhranie'

const SPRAVA_NAJVIAC = 5_000

const zBajtov = (b: ArrayBuffer | null): Uint8Array => new Uint8Array(b ?? new ArrayBuffer(0))
const zOdberu = (o: PushSubscription): OdberPrehliadaca => ({ adresa: o.endpoint, p256dh: zBajtov(o.getKey('p256dh')), auth: zBajtov(o.getKey('auth')) })

/** Otázka na skript, ktorý práve riadi stránku a upozornenia; bez odpovede nič. */
export async function opytajSaSkriptu<T>(kontajner: ServiceWorkerContainer, co: string): Promise<T | undefined> {
  const skript = (await kontajner.getRegistration())?.active
  if (!skript) return undefined
  const { port1, port2 } = new MessageChannel()
  return new Promise((hotovo) => {
    const casovac = setTimeout(() => hotovo(undefined), SPRAVA_NAJVIAC)
    port1.onmessage = ({ data }) => (clearTimeout(casovac), hotovo(data as T))
    skript.postMessage(co, [port2])
  })
}

export function webPush(kontajner: ServiceWorkerContainer, okolie: { readonly iphoneBezPlochy: () => boolean; readonly povod: string }): Required<Pick<ObalPlatformy, 'webPush' | 'ukazane'>> {
  const vie = 'PushManager' in globalThis && 'Notification' in globalThis
  const odber = async () => (await (await kontajner.getRegistration())?.pushManager.getSubscription()) ?? undefined


  return {
    webPush: {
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
        const sprava = ({ data }: MessageEvent) => {
          if (data === 'ukazane') volaj.ukazane()
          else if (typeof data?.otvor === 'string') volaj.otvor(data.otvor)
        }
        kontajner.addEventListener('message', sprava)
        return () => kontajner.removeEventListener('message', sprava)
      },

      zhasni: async (tag) => {
        for (const n of (await (await kontajner.getRegistration())?.getNotifications({ tag })) ?? []) n.close()
      },

      ulozVyzvu: async (vyzva) => void (await kontajner.getRegistration())?.active?.postMessage({ vyzva }),
    },

    ukazane: async () => (await opytajSaSkriptu<readonly UkazaneUpozornenie[]>(kontajner, 'ukazane')) ?? [],
  }
}
