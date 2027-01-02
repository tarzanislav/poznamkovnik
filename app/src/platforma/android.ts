// SPDX-License-Identifier: MPL-2.0
// Platforma: aplikácia pre Android (obal Tauri, src-tauri/).

import { addPluginListener, invoke } from '@tauri-apps/api/core'
import { Aktualizacie, hlasAndroid, naChybu, plochaAndroid, telefonAndroid, ukon, uschovaAndroid, vezmiZdielane, vzhladPozadia, type Volaj, type Zdielane } from './android-most'
import type { ObalPlatformy } from './rozhranie'

/** Zavolá príkaz obalu; rovnako v Androide aj vo Windows. */
export const volaj: Volaj = async (prikaz, argumenty) => {
  try {
    return await invoke(`plugin:obal|${prikaz}`, argumenty)
  } catch (chyba) {
    throw naChybu(chyba)
  }
}

export interface PlatformaAndroid extends ObalPlatformy {
  /** Text a fotky zdieľané z inej aplikácie; aj tie, ktorými sa Poznámkovník práve otvoril. */
  priZdielanomTexte(prijemca: (zdielane: Zdielane) => void): () => void
}

/** Beží stránka v obale pre Android, nie v prehliadači? */
export function jeObalAndroid(): boolean {
  return '__TAURI_INTERNALS__' in window && /Android/.test(navigator.userAgent)
}

const dalsiNavrat = () =>
  new Promise<void>((hotovo) => {
    const zmena = () => {
      if (document.visibilityState !== 'visible') return
      document.removeEventListener('visibilitychange', zmena)
      hotovo()
    }
    document.addEventListener('visibilitychange', zmena)
  })

function doBase64(obsah: Blob): Promise<string> {
  return new Promise((hotovo, zle) => {
    const citac = new FileReader()
    citac.onload = () => hotovo((citac.result as string).replace(/^[^,]*,/, ''))
    citac.onerror = () => zle(citac.error)
    citac.readAsDataURL(obsah)
  })
}

/** Farba, ktorú naozaj vidno pod prvkami položenými na seba; `undefined`, kým nie je nepriehľadná. */
export function farbaPlochy(...prvky: readonly Element[]): ReturnType<typeof vzhladPozadia> | undefined {
  const platno = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!platno) return undefined
  for (const prvok of prvky) {
    platno.fillStyle = getComputedStyle(prvok).backgroundColor
    platno.fillRect(0, 0, 1, 1)
  }
  const [r = 0, g = 0, b = 0, a = 0] = platno.getImageData(0, 0, 1, 1).data
  return a < 255 ? undefined : vzhladPozadia(r, g, b)
}

/** Lišty telefónu a horný pás okna majú farbu pozadia stránky, aj keď si človek v aplikácii vybral iný vzhľad než systém. */
export function sledujVzhlad(): void {
  let posledna = ''
  const zisti = () => {
    const vzhlad = farbaPlochy(document.documentElement, document.body)
    if (!vzhlad || vzhlad.farba === posledna) return
    posledna = vzhlad.farba
    void volaj('vzhlad', vzhlad).catch(() => {})
  }
  // Druhý raz po doznení prípadného prechodu farieb.
  const zmena = () => {
    requestAnimationFrame(zisti)
    setTimeout(zisti, 500)
  }
  const sleduj = () => {
    const pozorovatel = new MutationObserver(zmena)
    pozorovatel.observe(document.documentElement, { attributes: true })
    pozorovatel.observe(document.body, { attributes: true })
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', zmena)
    zmena()
  }
  if (document.readyState === 'complete') sleduj()
  else addEventListener('load', sleduj, { once: true })
}

export function androidPlatforma(): PlatformaAndroid {
  sledujVzhlad()

  const aktualizacie = new Aktualizacie(volaj, {
    teraz: () => Date.now(),
    navrat: dalsiNavrat,
    pamat: localStorage,
    priPostupe(prijemca) {
      const posluchac = addPluginListener<{ stiahnute: number; velkost: number }>('obal', 'postup', (p) => prijemca(p.stiahnute / p.velkost))
      return () => void posluchac.then((p) => p.unregister()).catch(() => {})
    },
  })
  setTimeout(() => void aktualizacie.skontroluj(), 5_000)
  // Aj v stále otvorenej aplikácii; častejšie než raz za niekoľko hodín sa nepýta (android-most.ts).
  setInterval(() => void aktualizacie.skontroluj(), 30 * 60_000)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void aktualizacie.skontroluj()
  })

  const hlas = hlasAndroid(volaj, (prijemca) => addPluginListener<{ cislo: number }>('obal', 'docitane', (d) => prijemca(d.cislo)))
  // Po obnovení stránky by hlas čítal ďalej a nemal by ho kto zastaviť.
  addEventListener('pagehide', () => hlas.zastav())

  let svieti = 0

  return {
    platforma: 'android',
    verzia: __VERZIA__,
    nazovZariadenia: async () => (await volaj<{ zariadenie: string }>('informacie')).zariadenie,
    uschova: uschovaAndroid(volaj),

    vieZdielat: true,
    zdielaj: ({ nazov, text }) => ukon(volaj('zdielaj', { nazov, text })),
    ulozSubor: (nazov, obsah) =>
      ukon(doBase64(obsah).then((bajty) => volaj('uloz_subor', { nazov, typ: obsah.type, bajty }))),
    vytlac: () => ukon(volaj('vytlac')),
    skopiruj: (text) => ukon(volaj('skopiruj', { text })),
    televizor: () => ukon(volaj('televizor')),
    // Webová časť obalu schránku čítať nesmie, preto ju prečíta telefón. Fotka potom príde tak ako pri zdieľaní.
    async zoSchranky() {
      const v = await vezmiZdielane(volaj, 'vezmi_schranku')
      return { text: v?.text ?? '', ...(v?.fotky ? { fotky: v.fotky } : {}) }
    },

    async otvorFotoaparat(video) {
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
      if (++svieti === 1) await volaj('svietit', { zapnute: true })
      let zrusene = false
      return () => {
        if (zrusene) return
        zrusene = true
        if (--svieti === 0) void volaj('svietit', { zapnute: false }).catch(() => {})
      }
    },

    hlas,

    priPozadi(prijemca) {
      const zmena = () => prijemca(document.visibilityState !== 'visible')
      document.addEventListener('visibilitychange', zmena)
      return () => document.removeEventListener('visibilitychange', zmena)
    },

    instalacia: () => 'netreba',
    priInstalacii: () => () => {},
    nainstaluj: async () => 'nejde',

    async chranUlozisko() {
      try {
        return (await navigator.storage.persisted()) || (await navigator.storage.persist())
      } catch {
        return false
      }
    },

    priNovejVerzii: (prijemca) => aktualizacie.priNovej(prijemca),
    skontrolujVerziu: () => aktualizacie.skontrolujHned(),
    pripravNovuVerziu: (postup, zrus) => aktualizacie.priprav(postup, zrus),
    prejdiNaNovuVerziu: () => aktualizacie.prejdi(),

    telefon: telefonAndroid(volaj, (prijemca) => {
      const posluchac = addPluginListener('obal', 'upozornenie', prijemca)
      return () => void posluchac.then((p) => p.unregister()).catch(() => {})
    }),

    plocha: plochaAndroid(volaj, (prijemca) => {
      const posluchac = addPluginListener('obal', 'zobudenie', prijemca)
      return () => void posluchac.then((p) => p.unregister()).catch(() => {})
    }),

    priZdielanomTexte(prijemca) {
      let koniec = false
      // Fotky sa vydávajú po jednej za textom, preto ďalšie zdieľanie počká.
      let rad = Promise.resolve()
      const vezmi = () =>
        (rad = rad.then(async () => {
          const zdielane = koniec ? undefined : await vezmiZdielane(volaj)
          if (zdielane) prijemca(zdielane)
          await zdielane?.fotky
        }).catch(() => {}))
      const posluchac = addPluginListener('obal', 'zdielane', () => void vezmi())
      void posluchac.then(vezmi).catch(() => {})
      return () => {
        koniec = true
        void posluchac.then((p) => p.unregister()).catch(() => {})
      }
    },
  }
}
