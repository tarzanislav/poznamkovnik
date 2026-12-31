// SPDX-License-Identifier: MPL-2.0
// Časť Androidu, ktorá nepotrebuje prehliadač: prevod údajov pre doplnok „obal“
// (src-tauri/gen/android/app/…/ObalPlugin.kt), úschova kľúčov a postup aktualizácie. Úschovu a budíky používa aj Windows.

import type { StavTelefonu, UdalostTelefonu, Uschova } from '@poznamkovnik/jadro'
import type { HlasZariadenia, NovaVerzia, OdskrtnuteNaPloche, PlochaTelefonu, Telefon, VysledokKontroly, VysledokUkonu } from './rozhranie'

/** Zavolá príkaz doplnku. */
export type Volaj = <T>(prikaz: string, argumenty?: Record<string, unknown>) => Promise<T>

/** Kód chyby z Kotlinu; nikdy neobsahuje údaje používateľa. */
export class ChybaObalu extends Error {
  constructor(readonly kod: string) {
    super(kod)
    this.name = 'ChybaObalu'
  }
}

/** Tauri odmieta objektom `{ message, code }` alebo textom. */
export function naChybu(chyba: unknown): ChybaObalu {
  if (chyba instanceof ChybaObalu) return chyba
  const kod = typeof chyba === 'object' && chyba !== null ? (chyba as { code?: unknown }).code : undefined
  return new ChybaObalu(typeof kod === 'string' ? kod : 'nejde')
}

export function naBase64(bajty: Uint8Array): string {
  let text = ''
  for (let i = 0; i < bajty.length; i += 0x8000) text += String.fromCharCode(...bajty.subarray(i, i + 0x8000))
  return btoa(text)
}

export function zBase64(text: string): Uint8Array {
  return Uint8Array.from(atob(text), (znak) => znak.charCodeAt(0))
}

/**
 * Kľúče zabalené kľúčom z Android Keystore (0003 §8). Nečitateľná úschova je vždy chyba, nikdy
 * `undefined`: to by jadro pochopilo ako čisté zariadenie a ponúklo nový účet.
 */
export function uschovaAndroid(volaj: Volaj): Uschova {
  return {
    async uloz(nazov, bajty) {
      await volaj('uschova_uloz', { nazov, bajty: naBase64(bajty) })
    },
    async nacitaj(nazov) {
      const { bajty } = await volaj<{ bajty?: string }>('uschova_nacitaj', { nazov })
      return bajty === undefined ? undefined : zBase64(bajty)
    },
    async zmaz(nazov) {
      await volaj('uschova_zmaz', { nazov })
    },
  }
}

/** Úkon systému, ktorý človek môže zrušiť. */
export async function ukon(praca: Promise<unknown>): Promise<VysledokUkonu> {
  try {
    await praca
    return 'hotovo'
  } catch (chyba) {
    return naChybu(chyba).kod === 'zrusene' ? 'zrusene' : 'nejde'
  }
}

/**
 * Budíky pripomienok (…/Budiky.kt). Názvy pripomienok idú len do príkazu `budiky_naplanuj`. `priTuknuti` ohlási, že
 * človek ťukol na upozornenie; na čo, povie až `budiky_zaznelo`, aby sa jadro najprv dozvedelo, čo zaznelo.
 */
export function telefonAndroid(volaj: Volaj, priTuknuti: (prijemca: () => void) => () => void): Telefon {
  let otvor: ((zaznam: string) => void) | undefined
  let caka: string | undefined
  return {
    budiky: {
      stav: () => volaj<StavTelefonu>('budiky_stav'),
      opytajSa: () => volaj('budiky_povolenie'),
      async naplanuj(plan, potvrdene, zhasni) {
        await volaj('budiky_naplanuj', { plan: JSON.stringify(plan), potvrdene, zhasni })
      },
      async zaznelo() {
        const v = await volaj<{ udalosti: UdalostTelefonu[]; ukazane: string[]; otvorit?: string }>('budiky_zaznelo')
        if (v.otvorit !== undefined) {
          if (otvor) otvor(v.otvorit)
          else caka = v.otvorit
        }
        return { udalosti: v.udalosti, ukazane: v.ukazane }
      },
      async zmaz() {
        await volaj('budiky_zmaz')
      },
    },
    pocuvaj(prijemca) {
      otvor = prijemca.otvor
      if (caka !== undefined) otvor(caka)
      caka = undefined
      const zrus = priTuknuti(prijemca.ukazane)
      prijemca.ukazane()
      return () => {
        otvor = undefined
        zrus()
      }
    },
    jeSamsung: async () => (await volaj<{ vyrobca: string }>('budiky_stav')).vyrobca === 'samsung',
    nastavenia: (co) => ukon(volaj('budiky_nastavenia', { aplikacia: co === 'aplikacia' })),
  }
}

/** Nákup na ploche (…/Plocha.kt) a upozornenie po zobudení (…/Budiky.kt). Bez obsahu telefón uložené zmaže. */
export const vystupAndroid = (volaj: Volaj): Pick<PlochaTelefonu, 'ukaz' | 'odskrtnute' | 'ohlas'> => ({
  ukaz: async (obsah, prevzate = []) => void (await volaj('plocha_ukaz', { obsah: obsah ? JSON.stringify(obsah) : '', prevzate })),
  async odskrtnute(hned) {
    for (;;) {
      const v = await volaj<{ readonly pockaj: number } | { readonly veci: readonly OdskrtnuteNaPloche[] }>('plocha_prevezmi', { hned })
      if ('veci' in v) return v.veci
      await new Promise((s) => setTimeout(s, v.pockaj))
    }
  },
  ohlas: async (co) => void (await volaj('budiky_ohlas', { obsah: JSON.stringify(co) })),
})

export function plochaAndroid(volaj: Volaj, priZobudeni: (prijemca: () => void) => () => void): PlochaTelefonu {
  let bezi = 0
  let rad: Promise<unknown> = Promise.resolve()
  return {
    stav: () => volaj('plocha_stav'),
    pridaj: () => ukon(volaj('plocha_pridaj')),
    ...vystupAndroid(volaj),
    // Telefón čaká na odpoveď, aby aplikáciu mohol zase uspať, preto príde aj po chybe. Keď medzitým zobudil znova (človek
    // odškrtol na ploche ďalšiu vec), príde až po poslednom. Práce idú po jednej, aby dve neprevzali to isté.
    priZobudeni: (praca) =>
      priZobudeni(() => {
        bezi++
        rad = rad.then(praca).catch(() => {}).then(() => (--bezi === 0 ? volaj('pozadie_hotovo') : undefined)).catch(() => {})
      }),
  }
}

/** Čo človek poslal z inej aplikácie. */
export interface Zdielane {
  /** Predmet, ak ho druhá aplikácia poslala; inak prázdny. */
  readonly nazov: string
  readonly text: string
  /** Prečítajú sa až po texte, aby bolo hneď vidno, že sa niečo deje. Nikdy nezlyhá. */
  readonly fotky?: Promise<readonly File[]>
}

/** Vezme si, čo čaká na prijatie; telefón to vydá raz. Fotky príkaz vydáva po jednej ďalšími volaniami. */
export async function vezmiZdielane(volaj: Volaj, odkial: 'vezmi_zdielane' | 'vezmi_schranku' = 'vezmi_zdielane'): Promise<Zdielane | undefined> {
  type Odpoved = { readonly zdielane?: { nazov: string; text: string; fotiek?: number }; readonly fotka?: string; readonly typ?: string }
  const vezmi = () => volaj<Odpoved>('vezmi_zdielane')
  let odpoved = await volaj<Odpoved>(odkial)
  // Zvyšok po stránke, ktorá sa obnovila skôr, než si fotky vzala.
  while (odpoved.fotka !== undefined) odpoved = await vezmi()
  if (!odpoved.zdielane) return undefined
  const { nazov, text, fotiek = 0 } = odpoved.zdielane
  const precitaj = async () => {
    const fotky: File[] = []
    while (fotky.length < fotiek) {
      const f = await vezmi().catch((): Odpoved => ({}))
      // Čo sa nedalo prečítať, ostane prázdne a pridanie to povie ako pri každej fotke, ktorá sa neotvorí.
      fotky.push(new File([zBase64(f.fotka ?? '') as Uint8Array<ArrayBuffer>], 'fotka', { type: f.typ ?? 'image/jpeg' }))
    }
    return fotky
  }
  return { nazov, text, ...(fotiek > 0 ? { fotky: precitaj() } : {}) }
}

/**
 * Systémový hlas (…/Hlas.kt). `priDocitani` ohlási číslo čítania, ktoré telefón dokončil; prihlási sa až pri prvom čítaní a
 * splní sa, keď už počúva.
 */
export function hlasAndroid(volaj: Volaj, priDocitani: (prijemca: (cislo: number) => void) => Promise<unknown>): HlasZariadenia {
  let cislo = 0
  let pocuva: Promise<unknown> | undefined
  let docital: (() => void) | undefined
  return {
    async citaj(text, jazyk, koniec) {
      const moje = ++cislo
      docital = koniec
      await (pocuva ??= priDocitani((ktore) => {
        if (ktore !== cislo) return
        docital?.()
        docital = undefined
      }))
      if (moje !== cislo) return true
      try {
        await volaj('hlas_citaj', { cislo: moje, text, jazyk })
        return true
      } catch (chyba) {
        if (moje === cislo) docital = undefined
        if (naChybu(chyba).kod === 'bez_hlasu') return false
        throw chyba
      }
    },
    zastav() {
      cislo++
      if (docital) void volaj('hlas_zastav').catch(() => {})
      docital = undefined
    },
    nastavenia: () => ukon(volaj('hlas_nastavenia')),
  }
}

const MINUTA = 60 * 1000
const HODINA = 60 * MINUTA
/** Ako často sa pýtame na novú verziu, aj v stále otvorenej aplikácii. */
export const KONTROLA = 6 * HODINA
/** Tú istú verziu ponúkneme znova najskôr po tomto čase, nie pri každom otvorení. */
export const PONUKA = 3 * 24 * HODINA
/** Odstup ďalšieho tichého sťahovania po 1., 2., 3. a každej ďalšej chybe za sebou. */
export const ODSTUPY = [15 * MINUTA, HODINA, 4 * HODINA, 24 * HODINA] as const
/** Ako dlho čakáme, kým sa človek vráti z nastavení telefónu. */
export const NAVRAT = 2 * MINUTA
/** Systém svoje okno ukáže do pár sekúnd. Keď sa neozve, aplikácia na neho nečaká. */
const OTVORENIE = 30_000
/** Súbor, ktorý nesedí, ostane zlý, aj keby sa stiahol stokrát; skúsi sa až iný. */
const ZLY_SUBOR = new Set(['nesedi_sucet', 'iny_podpis', 'neplatna_apk'])

export interface Prostredie {
  readonly teraz: () => number
  /** Splní sa, keď sa človek vráti z nastavení systému do aplikácie. */
  readonly navrat: () => Promise<void>
  /** Priebeh sťahovania, 0 až 1. Vracia zrušenie. */
  readonly priPostupe: (volaj: (podiel: number) => void) => () => void
  /** Čo sa má zachovať, aj keď sa aplikácia zatvorí: kedy sme čo ponúkli a čo sa nepodarilo stiahnuť. */
  readonly pamat: Pick<Storage, 'getItem' | 'setItem'>
  /** Stiahnutá verzia sa v pokoji smie použiť sama; systém sa na nič nepýta (Windows). */
  readonly sama?: boolean
}

interface Zistene {
  readonly verzia?: string
  /** Odtlačok súboru; s číslom verzie povie, či je to ten istý súbor ako naposledy. */
  readonly sucet?: string
  readonly velkost: number
  /** Koľko z neho už v telefóne je; ďalší pokus pokračuje odtiaľ. */
  readonly mame?: number
  /** Celý overený súbor už je v telefóne. */
  readonly stiahnute: boolean
  /** Pripojenie, za ktoré sa môže platiť podľa objemu (mobilné dáta). */
  readonly merane: boolean
}

interface Neuspech {
  readonly subor: string
  readonly pokusov: number
  /** Koľko bajtov bolo v telefóne, keď sa neúspešný pokus začal. */
  readonly mame: number
  /** Kedy najskôr to skúsiť znova; `null` = tento súbor už nikdy. */
  readonly dalsi: number | null
}

const KLUC_PONUKY = 'poznamkovnik-ponuka'
const KLUC_NEUSPECHU = 'poznamkovnik-stahovanie'
const KLUC_POKUSU = 'poznamkovnik-pokus'
const pockaj = (ms: number) => new Promise<void>((h) => setTimeout(h, ms))

/**
 * Zistenie, stiahnutie a inštalácia novej verzie. Cez Wi-Fi sa stiahne potichu, cez mobilné dáta až po súhlase.
 * Okno systému otvorí len človek ťuknutím (`prejdi`); kedy mu ponuku ukázať, rozhodne lib/aktualizacia.ts.
 */
export class Aktualizacie {
  private najskor = -Infinity
  private nova: NovaVerzia | undefined
  private verzia: string | undefined
  private pripravuje = false
  /** Neúspech v tomto spustení, keby sa do pamäti zapísať nedal. */
  private neuspech: Neuspech | undefined
  private readonly prijemcovia = new Set<(nova: NovaVerzia) => void>()

  constructor(
    private readonly volaj: Volaj,
    private readonly okolie: Prostredie,
  ) {}

  /** Tichá kontrola. Chyba (bez internetu, vydanie ešte nie je, zlý súbor) počká na ďalší pokus a nič neohlási. */
  async skontroluj(): Promise<void> {
    if (this.pripravuje || this.okolie.teraz() < this.najskor) return
    this.najskor = this.okolie.teraz() + KONTROLA
    try {
      const z = await this.volaj<Zistene>('aktualizacia_zisti')
      if (z.verzia === undefined) return void (this.nova = undefined)
      this.verzia = z.verzia
      const potichu = !z.stiahnute && !z.merane
      if (potichu && !(await this.stiahniPotichu(z))) return
      const hotova = z.stiahnute || potichu
      // Čo sa použije samo, nemá čo čakať na ďalšiu ponuku o tri dni.
      const sama = this.okolie.sama === true && hotova && !this.uzSkusala(z.verzia)
      if (!this.smiePonuknut(z.verzia) && !sama) return
      this.ohlas(sama, hotova ? {} : { stiahnut: zostava(z) })
    } catch (chyba) {
      // Samotné zistenie je pár bajtov, preto sa skúsi hneď pri ďalšej príležitosti.
      if (naChybu(chyba).kod === 'io') this.najskor = -Infinity
    }
  }

  /** Vráti, či je súbor v telefóne. Po chybe čaká stále dlhšie; zlý súbor sa druhý raz nesťahuje. */
  private async stiahniPotichu(z: Zistene): Promise<boolean> {
    const subor = `${z.verzia} ${z.sucet ?? ''}`
    const mame = z.mame ?? 0
    const posledny = this.poslednyNeuspech(subor)
    if (posledny?.dalsi === null) return false
    if (posledny && this.okolie.teraz() < posledny.dalsi) {
      this.najskor = Math.min(this.najskor, posledny.dalsi)
      return false
    }
    try {
      await this.volaj('aktualizacia_stiahni')
      this.zapisNeuspech(undefined)
      return true
    } catch (chyba) {
      const { kod } = naChybu(chyba)
      // Kým z minulého pokusu niečo pribudlo, sieť len vypadáva a oplatí sa skúšať ďalej.
      const pokusov = posledny && mame <= posledny.mame ? posledny.pokusov + 1 : 1
      // Keď sťahovanie zastavil človek, dnes ho už potichu nezačíname.
      const odstup = kod === 'zrusene' ? ODSTUPY[3] : ODSTUPY[Math.min(pokusov, ODSTUPY.length) - 1]!
      const dalsi = ZLY_SUBOR.has(kod) ? null : this.okolie.teraz() + odstup
      this.zapisNeuspech({ subor, pokusov, mame, dalsi })
      if (dalsi !== null) this.najskor = Math.min(this.najskor, dalsi)
      return false
    }
  }

  private poslednyNeuspech(subor: string): Neuspech | undefined {
    let n = this.neuspech
    try {
      n ??= (JSON.parse(this.okolie.pamat.getItem(KLUC_NEUSPECHU) ?? 'null') as Neuspech | null) ?? undefined
    } catch {
      // Bez pamäti platí len to, čo sa stalo v tomto spustení.
    }
    if (n?.subor !== subor) return undefined
    // Hodiny telefónu sa mohli posunúť dozadu; čakať sa má najviac deň.
    return n.dalsi !== null && n.dalsi - this.okolie.teraz() > ODSTUPY[3] ? undefined : n
  }

  private zapisNeuspech(n: Neuspech | undefined): void {
    this.neuspech = n
    try {
      this.okolie.pamat.setItem(KLUC_NEUSPECHU, JSON.stringify(n ?? null))
    } catch {
      // Ostáva v pamäti tohto spustenia.
    }
  }

  /** Človek sa pýta sám: bez ohľadu na odstupy a s pravdivou odpoveďou. */
  async skontrolujHned(): Promise<VysledokKontroly> {
    try {
      const z = await this.volaj<Zistene>('aktualizacia_zisti')
      if (z.verzia === undefined) return { stav: 'najnovsia' }
      this.verzia = z.verzia
      return { stav: 'pripravena', ...(z.stiahnute ? {} : { stiahnut: zostava(z) }) }
    } catch (chyba) {
      const { kod } = naChybu(chyba)
      // Kým nie je žiadne vydanie pre Android, novšia verzia neexistuje.
      return { stav: kod === 'nenajdene' ? 'najnovsia' : kod === 'io' ? 'bez_internetu' : 'nezistene' }
    }
  }

  private smiePonuknut(verzia: string): boolean {
    try {
      const p = JSON.parse(this.okolie.pamat.getItem(KLUC_PONUKY) ?? 'null') as { verzia?: string; cas?: number } | null
      if (p?.verzia === verzia && Math.abs(this.okolie.teraz() - (p.cas ?? 0)) < PONUKA) return false
    } catch {
      return this.nova === undefined
    }
    // Bez pamäti sa ponúkne raz za spustenie.
    return this.zapisPonuku(verzia) || this.nova === undefined
  }

  /** Bez verzie predošlú ponuku zabudne. Vráti, či sa to podarilo zapísať. */
  private zapisPonuku(verzia?: string): boolean {
    try {
      this.okolie.pamat.setItem(KLUC_PONUKY, JSON.stringify(verzia === undefined ? null : { verzia, cas: this.okolie.teraz() }))
      return true
    } catch {
      return false
    }
  }

  /** Túto verziu už inštalovala a stále beží stará. Druhý raz to sama neskúša, inak by sa vypínala dookola. */
  private uzSkusala(verzia: string): boolean {
    try {
      return this.okolie.pamat.getItem(KLUC_POKUSU) === verzia
    } catch {
      return true
    }
  }

  private ohlas(sama: boolean, nova: { stiahnut?: number }): void {
    this.nova = { sama, ...nova }
    for (const f of this.prijemcovia) f(this.nova)
  }

  priNovej(volaj: (nova: NovaVerzia) => void): () => void {
    this.prijemcovia.add(volaj)
    if (this.nova) volaj(this.nova)
    return () => this.prijemcovia.delete(volaj)
  }

  /** Človek chce novú verziu: stiahne ju (hotovú len overí) a vypýta si povolenie, ak chýba. Obrazovka ostáva jeho. */
  async priprav(postup: (podiel: number) => void, zrus: AbortSignal): Promise<void> {
    if (zrus.aborted) throw new ChybaObalu('zrusene')
    const odhlas = this.okolie.priPostupe(postup)
    // Človek vidí zrušenie hneď; sťahovanie v pozadí sa zastaví, len čo to sieť dovolí.
    let prerus!: () => void
    const zrusenie = new Promise<never>((_, zle) => {
      prerus = () => {
        void this.volaj('aktualizacia_zrus').catch(() => {})
        zle(new ChybaObalu('zrusene'))
      }
    })
    zrusenie.catch(() => {})
    zrus.addEventListener('abort', prerus)
    this.pripravuje = true
    try {
      // Po povolení telefón aplikáciu niekedy ukončí. Ponuka má čakať hneď po otvorení, nie až o tri dni.
      this.zapisPonuku()
      const maPovolenie = async () => (await Promise.race([this.volaj<{ povolenie: boolean }>('aktualizacia_stiahni'), zrusenie])).povolenie
      if (!(await maPovolenie())) {
        const nastavenia = Promise.all([this.okolie.navrat(), this.volaj('aktualizacia_povolenie')])
        await Promise.race([nastavenia, pockaj(NAVRAT), zrusenie])
        if (!(await maPovolenie())) throw new ChybaObalu('treba_povolenie')
      }
      this.zapisNeuspech(undefined)
    } catch (chyba) {
      throw naChybu(chyba)
    } finally {
      this.pripravuje = false
      zrus.removeEventListener('abort', prerus)
      odhlas()
    }
  }

  /** Odovzdá hotový súbor systému. Na rozhodnutie človeka v okne systému sa nečaká, to povie `vysledok`. */
  async prejdi(): Promise<{ readonly vysledok: Promise<void> }> {
    try {
      if (this.okolie.sama && this.verzia) this.okolie.pamat.setItem(KLUC_POKUSU, this.verzia)
      await Promise.race([
        this.volaj('aktualizacia_nainstaluj'),
        pockaj(OTVORENIE).then(() => { throw new ChybaObalu('nejde') }),
      ])
    } catch (chyba) {
      throw naChybu(chyba)
    }
    const vysledok = this.volaj('aktualizacia_vysledok').then(
      () => {},
      (e) => {
        const chyba = naChybu(e)
        // Odmietol ju sám, preto sa mu pripomenie až o tri dni ako inokedy.
        if (chyba.kod === 'zrusene') this.zapisPonuku(this.verzia)
        throw chyba
      },
    )
    vysledok.catch(() => {})
    return { vysledok }
  }
}

const zostava = (z: Zistene): number => Math.max(1, z.velkost - (z.mame ?? 0))

/** Rozhodne o svetlých alebo tmavých ikonách v lištách podľa pozadia stránky. */
export function vzhladPozadia(r: number, g: number, b: number): { readonly tmavy: boolean; readonly farba: string } {
  const hex = (n: number) => n.toString(16).padStart(2, '0')
  return { tmavy: 0.299 * r + 0.587 * g + 0.114 * b < 128, farba: `#${hex(r)}${hex(g)}${hex(b)}` }
}
