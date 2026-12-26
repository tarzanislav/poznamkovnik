// SPDX-License-Identifier: MPL-2.0
// Čo panely sledujú. Všetko z miestnych dát; volať len pri vzniku komponentu.

import { type Datum, mesiacRozpoctu, najblizsieDni, type Polozka, type Poznamka, prehladMesiaca, sviatky, type Zoznam } from '@poznamkovnik/jadro'
import { jadro } from '../../lib/app.svelte'
import { denSuboru } from '../../lib/cas'
import { sleduj, sledujVsetky } from '../../lib/sleduj.svelte'
import { vzhlad } from '../../lib/vzhlad.svelte'
import { sledujLudi } from '../dni/zdroje.svelte'
import { spojDvojnikov, zoradZoznamy } from '../nakupy/veci'
import { sledujNapady, sledujPrezretie, sledujSpomienku } from '../napady/zdroje.svelte'
import { sledujCas, sledujClenov, sledujUlohy } from '../pripomienky/zdroje.svelte'
import { sledujDen } from '../recepty/zdroje.svelte'
import { sledujRozpocet, sledujZapisy } from '../rozpocet/zdroje.svelte'
import { platiRok, prazdninyTeraz } from '../ucitel/skola'
import { pripravTexty as pripravTextyUcitela } from '../ucitel/texty.svelte'
import { sledujOblast } from '../ucitel/zdroje.svelte'
import { KLUC_OBCE, KLUC_PREDPOVEDE, type Obec, type Predpoved } from './pocasie'
import { DNI_AGENDY, DNI_PANELU, dniAgendy, KLUC_KRAJINY, krajinaPodla, rozdelUlohy } from './logika'

/** Čo o svojom obsahu povie každý panel. */
export interface ZdrojPanelu {
  /** Kým to neplatí pre všetky panely, ukáže sa len „Dnes“; nič potom neposkočí. */
  readonly nacitane: boolean
  /** Prázdny panel sa neukáže. */
  readonly prazdny: boolean
  /** Má tu človek niečo svoje? Kým nie nikde, namiesto prázdnych panelov je jedna karta, čím začať. */
  readonly svoje: boolean
}

/** Zvolená krajina sviatkov a menín; pozri `krajinaPodla`. */
export function sledujKrajinu() {
  const zvolena = sleduj(() => jadro().nastavenia.zariadenie<string | null>(KLUC_KRAJINY, null))
  const krajina = $derived(krajinaPodla(zvolena.hodnota, vzhlad.teraz.jazyk, navigator.languages ?? []))
  return {
    get nacitane() {
      return zvolena.nacitane
    },
    get krajina() {
      return krajina
    },
  }
}

/** Úlohy, čas a krajina: potrebuje ich viac panelov naraz a každá vec má byť na Prehľade len raz. */
export function sledujSpolocne(zapnuty: (panel: string) => boolean, sPripomienkami: boolean, sLudmi: boolean) {
  const ulohy = sledujUlohy()
  const clenovia = sledujClenov()
  const cas = sledujCas()
  const krajina = sledujKrajinu()
  const ludia = sledujLudi(sLudmi)
  const dnes = $derived<Datum>(denSuboru(new Date(cas.teraz)))
  const rozdelene = $derived(rozdelUlohy(sPripomienkami ? ulohy.pripomienky : [], sPripomienkami ? ulohy.terminy : [], cas.teraz, (p) => jadro().ja(p), zapnuty))
  const vTyzdni = $derived(najblizsieDni(ludia.dni, dnes, DNI_AGENDY))
  /** Panel s ľuďmi vypnutý: dnešok a zajtrajšok sú v agende, aby sa nestratili. */
  const vPaneli = zapnuty('dni') ? DNI_PANELU : 0
  const dni = $derived(dniAgendy(rozdelene.tyzden, krajina.krajina ? sviatky(krajina.krajina, dnes, DNI_AGENDY) : [], vTyzdni.filter((v) => v.o >= vPaneli)))
  return {
    ulohy,
    clenovia,
    cas,
    krajina,
    ludia,
    get blizkeDni() {
      return vTyzdni.filter((v) => v.o < DNI_PANELU)
    },
    /** Mení sa až o polnoci, na rozdiel od `cas.teraz`. */
    get dnes() {
      return dnes
    },
    get rozdelene() {
      return rozdelene
    },
    get dni() {
      return dni
    },
  }
}
export type Spolocne = ReturnType<typeof sledujSpolocne>

/** Zvolená obec a posledná stiahnutá predpoveď; bez obce je počasie vypnuté. */
export function sledujPocasie() {
  const obec = sleduj(() => jadro().nastavenia.zariadenie<Obec | null>(KLUC_OBCE, null))
  const predpoved = sleduj(() => jadro().nastavenia.zariadenie<Predpoved | null>(KLUC_PREDPOVEDE, null))
  return {
    get obec() {
      return obec.hodnota ?? undefined
    },
    get predpoved() {
      return predpoved.hodnota ?? undefined
    },
    get nacitane() {
      return obec.nacitane && predpoved.nacitane
    },
    get prazdny() {
      return !obec.hodnota
    },
    svoje: false,
  }
}

/** Nákupné zoznamy, na ktorých ešte niečo je, a veci z prvého z nich. */
export function sledujNakupy() {
  const priestory = sleduj(() => jadro().priestory)
  const rodina = sleduj(() => jadro().rodina.priestor)
  const hlavicky = sledujVsetky<Zoznam>(() => (priestory.hodnota ?? []).map((p) => p.zoznamy.hlavicky.vsetky))
  const zoznamy = $derived(zoradZoznamy(hlavicky.hodnota, priestory.hodnota ?? [], rodina.hodnota))
  /** Zoznam, z ktorého človek práve odškrtol poslednú vec, chvíľu ostane, aby bolo vidno fajku. */
  let drzany = $state<string>()
  const plne = $derived(zoznamy.filter((z) => z.id === drzany || z.pocetPoloziek > z.pocetOdskrtnutych))
  const idPrveho = $derived(plne[0]?.id)
  const priestor = $derived((priestory.hodnota ?? []).find((p) => p.info.hodnota().id === plne[0]?.priestor))
  const polozky = sleduj<readonly Polozka[]>(() => (idPrveho ? priestor?.zoznamy.polozky(idPrveho) : undefined))
  const spojene = $derived(spojDvojnikov(polozky.hodnota ?? []))
  return {
    get rodina() {
      return rodina.hodnota
    },
    get zoznamy() {
      return plne
    },
    get priestor() {
      return priestor
    },
    /** Veci prvého zoznamu; dvaja, čo pridali to isté, vidia jeden riadok. */
    get spojene() {
      return spojene
    },
    drz(zoznam: string | undefined) {
      drzany = zoznam
    },
    get nacitane() {
      return priestory.nacitane && rodina.nacitane && hlavicky.nacitane && polozky.nacitane
    },
    get prazdny() {
      return plne.length === 0
    },
    get svoje() {
      return plne.length > 0
    },
  }
}

/** Čo je na dnes v spoločnom aj v mojom jedálničku. */
export function sledujVarime(spolocne: Spolocne) {
  const den = sledujDen(() => spolocne.dnes)
  return {
    get jedla() {
      return den.jedla
    },
    get nacitane() {
      return den.nacitane
    },
    get prazdny() {
      return den.jedla.length === 0
    },
    get svoje() {
      return den.jedla.length > 0
    },
  }
}

/** Tento mesiac v rozpočte, ktorý mal človek otvorený naposledy. */
export function sledujPeniaze(spolocne: Spolocne) {
  const zdroj = sledujRozpocet()
  const mesiac = $derived(mesiacRozpoctu(spolocne.dnes, zdroj.hlavicka?.zaciatok_mesiaca ?? 1))
  const zapisy = sledujZapisy(() => zdroj.otvoreny, () => mesiac.od, () => mesiac.po)
  const prehlad = $derived(prehladMesiaca(zapisy.hodnota ?? [], zdroj.kategorie, mesiac, zdroj.mena))
  return {
    get prehlad() {
      return prehlad
    },
    get mena() {
      return zdroj.mena
    },
    get nacitane() {
      return zdroj.nacitane && zapisy.nacitane
    },
    prazdny: false,
    get svoje() {
      return (zapisy.hodnota ?? []).length > 0
    },
  }
}

/** Nové nápady na týždenné prezretie a starší nápad, ktorý sa dnes pripomína. */
export function sledujNapadyDna(spolocne: Spolocne) {
  const napady = sledujNapady()
  const prezretie = sledujPrezretie(napady, () => spolocne.cas.teraz)
  const spomienka = sledujSpomienku(napady, () => spolocne.cas.teraz)
  return {
    get cakaju() {
      return prezretie.cakaju.length
    },
    get napad() {
      return spomienka.napad
    },
    get dnes() {
      return spomienka.dnes
    },
    get nacitane() {
      return napady.nacitane && prezretie.nacitane && spomienka.nacitane
    },
    get prazdny() {
      return prezretie.cakaju.length === 0 && !spomienka.napad
    },
    get svoje() {
      return napady.vsetky.length > 0
    },
  }
}

/** Školské prázdniny; texty sa načítajú, len keď panel naozaj je. Keď sa to nepodarí, Prehľad naň nečaká. */
export function sledujSkolu(spolocne: Spolocne) {
  const zdroj = sledujOblast()
  let texty = $state<'nacitava' | 'su' | 'nie_su'>('nacitava')
  void pripravTextyUcitela().then(() => (texty = 'su'), () => (texty = 'nie_su'))
  const teraz = $derived(prazdninyTeraz(spolocne.dnes, zdroj.krajina, zdroj.oblast?.oblast))
  return {
    get teraz() {
      return teraz
    },
    get vybrana() {
      return zdroj.oblast !== undefined
    },
    get nacitane() {
      return zdroj.nacitane && texty !== 'nacitava'
    },
    /** Po skončení školského roka sa staré údaje neukazujú. */
    get prazdny() {
      return texty !== 'su' || !platiRok(spolocne.dnes)
    },
    svoje: false,
  }
}

/** Pripnuté poznámky od naposledy upravenej. */
export function sledujPripnute() {
  const priestory = sleduj(() => jadro().priestory)
  const poznamky = sledujVsetky<Poznamka>(() => (priestory.hodnota ?? []).map((p) => p.poznamky.hlavicky))
  const pripnute = $derived(poznamky.hodnota.filter((p) => p.pripnuta && !p.archivovana).sort((a, b) => b.upravene - a.upravene || (a.id < b.id ? 1 : -1)))
  return {
    get poznamky() {
      return pripnute
    },
    get nacitane() {
      return priestory.nacitane && poznamky.nacitane
    },
    get prazdny() {
      return pripnute.length === 0
    },
    get svoje() {
      return pripnute.length > 0
    },
  }
}
