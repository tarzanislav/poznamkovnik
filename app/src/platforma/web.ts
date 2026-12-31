// SPDX-License-Identifier: MPL-2.0
// Platforma: prehliadač a webová aplikácia na ploche iPhonu alebo Androidu.

import { uschovaWeb } from '@poznamkovnik/jadro'
import { loroPripravene } from '../lib/loro'
import type { Instalacia, ObalPlatformy, VysledokUkonu } from './rozhranie'
import { hlasWeb } from './web-hlas'
import { opytajSaSkriptu, webPush } from './web-push'
import { PRAVIDELNE, PRI_NAVRATE, WebVerzia } from './web-verzia'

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

const REZIMY_OKNA = ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].map((r) => `(display-mode: ${r})`)

function beziAkoAplikacia(): boolean {
  return REZIMY_OKNA.some((r) => matchMedia(r).matches) || (navigator as { standalone?: boolean }).standalone === true
}

/** Ako sa v tomto prehliadači pridáva na plochu, keď sám okno neponúkne. */
export function navodNaPlochu(agent: string, dotyk = 0): Instalacia {
  const iphone = jeIphone(agent, dotyk)
  // Okno vnútri Messengera, Instagramu a podobne. Na iPhone sa pozná podľa toho, že sa nehlási ako Safari.
  if (/; wv\)|FBA[NV]|FB_IAB|Instagram/.test(agent) || (iphone && !/Safari\//.test(agent))) return 'iny_prehliadac'
  if (iphone) return 'navod_iphone'
  if (/Android/.test(agent)) return /SamsungBrowser\//.test(agent) ? 'navod_samsung' : 'navod_android'
  if (/Chrome\//.test(agent)) return 'navod_pocitac'
  return /Macintosh/.test(agent) && /Safari\//.test(agent) ? 'navod_mac' : 'iny_prehliadac'
}

const jeZrusenie = (chyba: unknown) => chyba instanceof DOMException && chyba.name === 'AbortError'

/** Obal pre Windows si z nej berie, čo prehliadač robí rovnako; pomocný skript ani web push v ňom nie sú. */
export function webovaPlatforma(vObale = false): ObalPlatformy {
  let ponuka: PonukaInstalacie | undefined
  let pridana = false
  const priPonuke = new Set<() => void>()
  addEventListener('beforeinstallprompt', (udalost) => {
    udalost.preventDefault()
    ponuka = udalost as PonukaInstalacie
    priPonuke.forEach((f) => f())
  })
  addEventListener('appinstalled', () => {
    ponuka = undefined
    pridana = true
    priPonuke.forEach((f) => f())
  })
  // V počítači sa táto karta po pridaní sama zmení na okno aplikácie.
  for (const r of REZIMY_OKNA) matchMedia(r).addEventListener('change', () => priPonuke.forEach((f) => f()))

  // ── nová verzia ──
  const verzia =
    import.meta.env.PROD && !vObale && 'serviceWorker' in navigator
      ? new WebVerzia(navigator.serviceWorker, {
          obnov: () => location.reload(),
          teraz: () => Date.now(),
          dostupny: () => fetch('/verzia.json', { cache: 'no-store' }).then((o) => o.ok, () => false),
        })
      : undefined
  if (verzia) {
    // Pri prvom otvorení má prednosť to, na čo človek čaká; kópia na použitie bez internetu až potom.
    Promise.race([loroPripravene, new Promise((s) => setTimeout(s, 60_000))])
      .then(() => verzia.spusti())
      .catch(() => {
        // Bez pomocného skriptu aplikácia beží ďalej, len nie bez internetu.
      })
    // Aplikácia na ploche môže byť otvorená celé dni; pozrieme sa pri návrate aj po čase.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void verzia.pozriSa(PRI_NAVRATE)
    })
    addEventListener('online', () => void verzia.pozriSa(PRI_NAVRATE))
    setInterval(() => void verzia.pozriSa(PRAVIDELNE - 60_000), PRI_NAVRATE)
  }

  const platforma: ObalPlatformy = {
    platforma: 'web',
    verzia: __VERZIA__,
    nazovZariadenia: async () => menoProstredia(navigator.userAgent, navigator.maxTouchPoints),
    uschova: uschovaWeb(),

    ...(verzia
      ? {
          // Otvoril ju pomocný skript, keď prevzal text z inej aplikácie (zostavenie/sw.js).
          priZdielanomTexte(prijemca) {
            const prislo = location.search === '?zdielane'
            if (prislo) history.replaceState(history.state, '', `/${location.hash}`)
            // Aj bez toho sa opýta: text, ktorý si nikto nevyzdvihol, tým skript zahodí.
            void opytajSaSkriptu<string>(navigator.serviceWorker, 'zdielane').then((z) => {
              if (!prislo) return
              const { nazov, text, fotiek } = JSON.parse(z || '{}') as { nazov?: string; text?: string; fotiek?: number }
              const fotky = fotiek ? opytajSaSkriptu<readonly File[]>(navigator.serviceWorker, 'zdielane-fotky').then((f) => f ?? []) : undefined
              if (nazov || text || fotky) prijemca({ nazov: text?.includes(nazov ?? '') ? '' : (nazov ?? ''), text: text ?? '', ...(fotky ? { fotky } : {}) })
            })
            return () => {}
          },
        }
      : {}),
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

    async zoSchranky() {
      const veci = await navigator.clipboard.read()
      const daj = async (druh: RegExp) => {
        for (const v of veci) for (const typ of v.types) if (druh.test(typ)) return v.getType(typ)
        return undefined
      }
      // Text z tabuľky má v schránke aj svoj obrázok; vtedy chce človek text.
      const text = (await (await daj(/^text\/plain$/))?.text()) || (await (await daj(/^text\/uri-list$/))?.text()) || ''
      const obrazok = text.trim() ? undefined : await daj(/^image\/(?!svg)/)
      return { text, ...(obrazok ? { fotky: [new File([obrazok], 'schranka', { type: obrazok.type })] } : {}) }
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

    hlas: hlasWeb(),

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
      if (pridana) return 'pridana'
      return ponuka ? 'tlacidlo' : navodNaPlochu(navigator.userAgent, navigator.maxTouchPoints)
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
      pridana ||= outcome === 'accepted'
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

    odznak(pocet) {
      // Kde to systém nevie alebo aplikácia nie je na ploche, nič sa nestane.
      const n = navigator as { setAppBadge?(n: number): Promise<void>; clearAppBadge?(): Promise<void> }
      void (pocet > 0 ? n.setAppBadge?.(pocet) : n.clearAppBadge?.())?.catch(() => {})
    },

    // Bez pomocného skriptu (vývojový server) niet kto by upozornenie ukázal.
    ...(verzia ? webPush(navigator.serviceWorker, { iphoneBezPlochy: () => jeIphone() && !beziAkoAplikacia(), povod: location.origin }) : {}),

    priNovejVerzii: (volaj) => verzia?.priNovej(() => volaj({ sama: true })) ?? (() => {}),
    skontrolujVerziu: async () => ({ stav: (await verzia?.skontroluj()) ?? 'nezistene' }),
    async prejdiNaNovuVerziu() {
      if (verzia) await verzia.prejdi()
      else location.reload()
    },
    dokonciPriStarte: async (smie) => verzia?.dokonciPriStarte(smie),
    predosla: {
      je: async () => (await verzia?.stav())?.predosla ?? false,
      vrat: async () => verzia?.vratPredoslu() ?? false,
    },
  }
  return platforma
}
