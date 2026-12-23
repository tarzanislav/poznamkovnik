// SPDX-License-Identifier: MPL-2.0
// Platforma: prehliadač a webová aplikácia na ploche iPhonu alebo Androidu.

import { uschovaWeb } from '@poznamkovnik/jadro'
import { pripravLoro } from '../lib/loro'
import type { Instalacia, ObalPlatformy, VysledokUkonu } from './rozhranie'

/** Okno Chromu s ponukou inštalácie; v typoch prehliadača chýba. */
interface PonukaInstalacie extends Event {
  prompt(): Promise<void>
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>
}

export function jeIphone(agent = navigator.userAgent, dotyk = navigator.maxTouchPoints): boolean {
  // iPad sa hlási ako Mac, ale má dotykovú obrazovku.
  return /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && dotyk > 1)
}

export function menoProstredia(agent: string, dotyk = 0): string {
  const system = /iPad/.test(agent) || (/Macintosh/.test(agent) && dotyk > 1)
    ? 'iPad'
    : /iPhone/.test(agent)
      ? 'iPhone'
      : /Android/.test(agent)
        ? 'Android'
        : /Windows/.test(agent)
          ? 'Windows'
          : /Macintosh/.test(agent)
            ? 'Mac'
            : /CrOS/.test(agent)
              ? 'Chromebook'
              : /Linux/.test(agent)
                ? 'Linux'
                : 'Web'
  if (system === 'iPhone' || system === 'iPad') return system
  const prehliadac = /Edg\//.test(agent)
    ? 'Edge'
    : /Firefox\//.test(agent)
      ? 'Firefox'
      : /SamsungBrowser\//.test(agent)
        ? 'Samsung Internet'
        : /Chrome\//.test(agent)
          ? 'Chrome'
          : /Safari\//.test(agent)
            ? 'Safari'
            : ''
  return prehliadac ? `${system}, ${prehliadac}` : system
}

function beziAkoAplikacia(): boolean {
  return (
    matchMedia('(display-mode: standalone)').matches ||
    matchMedia('(display-mode: fullscreen)').matches ||
    (navigator as { standalone?: boolean }).standalone === true
  )
}

/**
 * Nová verzia čaká, len ak popri nej ešte beží stará; inak ide o prvú inštaláciu. `navigator.serviceWorker.controller`
 * na to nestačí: WebKit ho pri prvej inštalácii vie nastaviť skôr, než stránke oznámi stav `installed`.
 */
export const cakaNovaVerzia = (r: Pick<ServiceWorkerRegistration, 'waiting' | 'active'>): boolean => r.waiting !== null && r.active !== null

const jeZrusenie = (chyba: unknown) => chyba instanceof DOMException && chyba.name === 'AbortError'

export function webovaPlatforma(): ObalPlatformy {
  let ponuka: PonukaInstalacie | undefined
  const priPonuke = new Set<() => void>()
  addEventListener('beforeinstallprompt', (udalost) => {
    udalost.preventDefault()
    ponuka = udalost as PonukaInstalacie
    priPonuke.forEach((f) => f())
  })
  addEventListener('appinstalled', () => {
    ponuka = undefined
    priPonuke.forEach((f) => f())
  })

  // ── nová verzia ──
  let registracia: ServiceWorkerRegistration | undefined
  let cakaNova = false
  const priNovej = new Set<() => void>()
  const ohlasNovu = () => {
    cakaNova = true
    priNovej.forEach((f) => f())
  }
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    // Pri prvom otvorení má prednosť to, na čo človek čaká; kópia na použitie bez internetu až potom.
    Promise.race([pripravLoro(), new Promise((s) => setTimeout(s, 20_000))])
      .catch(() => {})
      .then(() => navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }))
      .then((r) => {
        registracia = r
        if (cakaNovaVerzia(r)) ohlasNovu()
        r.addEventListener('updatefound', () => {
          const novy = r.installing
          novy?.addEventListener('statechange', () => {
            if (novy.state === 'installed' && cakaNovaVerzia(r)) ohlasNovu()
          })
        })
        // Aplikácia na ploche môže byť otvorená celé dni; pri návrate sa pozrieme po novej verzii.
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') void r.update().catch(() => {})
        })
      })
      .catch(() => {
        // Bez pomocného skriptu aplikácia beží ďalej, len nie bez internetu.
      })
  }

  const platforma: ObalPlatformy = {
    platforma: 'web',
    verzia: __VERZIA__,
    nazovZariadenia: async () => menoProstredia(navigator.userAgent, navigator.maxTouchPoints),
    uschova: uschovaWeb(),

    vieZdielat: typeof navigator.share === 'function',
    async zdielaj({ nazov, text }) {
      if (typeof navigator.share !== 'function') return 'nejde'
      try {
        await navigator.share({ title: nazov, text })
        return 'hotovo'
      } catch (chyba) {
        return jeZrusenie(chyba) ? 'zrusene' : 'nejde'
      }
    },

    async ulozSubor(nazov, obsah) {
      // Aplikácia na ploche iPhonu nevie stiahnuť súbor odkazom; súbor sa tam ukladá cez okno zdieľania.
      if (jeIphone()) {
        const subor = new File([obsah], nazov, { type: obsah.type })
        if (navigator.canShare?.({ files: [subor] })) {
          try {
            await navigator.share({ files: [subor] })
            return 'hotovo'
          } catch (chyba) {
            if (jeZrusenie(chyba)) return 'zrusene'
            // Od ťuknutia prešlo priveľa času (dlhá príprava súboru).
            if ((chyba as Error)?.name === 'NotAllowedError') return 'treba_tuknut'
          }
        }
      }
      const adresa = URL.createObjectURL(obsah)
      const odkaz = document.createElement('a')
      odkaz.href = adresa
      odkaz.download = nazov
      document.body.append(odkaz)
      odkaz.click()
      odkaz.remove()
      setTimeout(() => URL.revokeObjectURL(adresa), 60_000)
      return 'hotovo'
    },

    async vytlac() {
      if (typeof window.print !== 'function') return 'nejde'
      window.print()
      return 'hotovo'
    },

    async skopiruj(text) {
      try {
        await navigator.clipboard.writeText(text)
        return 'hotovo'
      } catch {
        return 'nejde'
      }
    },

    async otvorFotoaparat(video) {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotFoundError')
      const prud = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 1280 } },
      })
      const vypni = () => {
        prud.getTracks().forEach((stopa) => stopa.stop())
        video.srcObject = null
      }
      try {
        video.srcObject = prud
        video.muted = true
        video.playsInline = true
        await video.play()
      } catch (chyba) {
        vypni()
        throw chyba
      }
      return vypni
    },

    async nechajSvietit() {
      let zamok: WakeLockSentinel | undefined
      let koniec = false
      const zamkni = async () => {
        if (koniec || document.visibilityState !== 'visible') return
        try {
          zamok = await navigator.wakeLock?.request('screen')
        } catch {
          // Šetrenie batérie to môže odmietnuť; obrazovka len zhasne ako inokedy.
        }
      }
      // Systém zámok pri odchode do pozadia zruší, po návrate ho treba pýtať znova.
      const navrat = () => void zamkni()
      document.addEventListener('visibilitychange', navrat)
      await zamkni()
      return () => {
        koniec = true
        document.removeEventListener('visibilitychange', navrat)
        void zamok?.release().catch(() => {})
      }
    },

    priPozadi(volaj) {
      const zmena = () => volaj(document.visibilityState !== 'visible')
      const odchod = () => volaj(true)
      document.addEventListener('visibilitychange', zmena)
      addEventListener('pagehide', odchod)
      return () => {
        document.removeEventListener('visibilitychange', zmena)
        removeEventListener('pagehide', odchod)
      }
    },

    instalacia(): Instalacia {
      if (beziAkoAplikacia()) return 'netreba'
      if (jeIphone()) return 'navod_iphone'
      if (ponuka) return 'tlacidlo'
      return /Android/.test(navigator.userAgent) ? 'navod_android' : 'netreba'
    },
    priInstalacii(volaj) {
      priPonuke.add(volaj)
      return () => priPonuke.delete(volaj)
    },
    async nainstaluj(): Promise<VysledokUkonu> {
      if (!ponuka) return 'nejde'
      const okno = ponuka
      ponuka = undefined
      await okno.prompt()
      const { outcome } = await okno.userChoice
      priPonuke.forEach((f) => f())
      return outcome === 'accepted' ? 'hotovo' : 'zrusene'
    },

    async chranUlozisko() {
      try {
        return (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false
      } catch {
        return false
      }
    },

    priNovejVerzii(volaj) {
      priNovej.add(volaj)
      if (cakaNova) volaj()
      return () => priNovej.delete(volaj)
    },
    async prejdiNaNovuVerziu() {
      const cakajuci = registracia?.waiting
      if (!cakajuci) return location.reload()
      // Obnoví sa až vtedy, keď novú verziu naozaj riadi nový skript.
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
      cakajuci.postMessage('prevezmi')
    },
  }
  return platforma
}
