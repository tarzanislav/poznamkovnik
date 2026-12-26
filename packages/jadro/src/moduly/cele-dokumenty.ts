// SPDX-License-Identifier: MPL-2.0
//
// Spoločné pre druhy, kde je vecou celý dokument (poznámka, zoznam): zoznam z riadkov v pamäti,
// kôš, náhrobok, presun (0001 §3, §8).

import type { LoroDoc, LoroMap } from 'loro-crdt'
import { Chyba } from '../chyby'
import { cislo, cisloAleboNic, kopirujMapu, nastavPole, objekt, text } from '../dokumenty/polia'
import type { Dok, Kam } from '../dokumenty/spravca'
import type { CielPresunu, Id, Sledovane, Vratitelne, Zaznam } from '../rozhranie'
import { nahodneIdDokumentu } from '../sifrovanie/kluce'
import { Hodnota } from '../sledovane'
import type { RiadokDokumentu } from '../ulozisko/databaza'
import { cisloOkruhu, jeVKosi, type KontextPriestoru, najdiDokument, OKRUHY, overPisanie, vratitelne } from './kontext'

export type Surovy = Readonly<Record<string, unknown>>

/** Viac zmien naraz (príjem zo siete) prepočíta celý zoznam. */
const NAJVIAC_VYMEN = 20
/** Veci v koši vypadnú po 30 dňoch len úplným prepočtom, preto sa občas urobí aj bez iného dôvodu. */
const UPLNY_PO = 3_600_000

export abstract class CeleDokumenty<T extends Zaznam> {
  readonly #vsetky = new Hodnota<readonly T[]>([], false, () => this.#zacni())
  readonly #kos = new Hodnota<readonly T[]>([], false, () => this.#zacni())
  readonly #jednotlive = new Map<Id, Hodnota<T | undefined>>()
  #mapa = new Map<Id, T>()
  #nacitane = false
  #planovane = false

  constructor(
    readonly k: KontextPriestoru,
    readonly druh: string,
  ) {}

  /** Údaje pre rozhranie z projekcie dokumentu. */
  protected abstract zHlavicky(h: Surovy, r: Pick<RiadokDokumentu, 'dok' | 'okruh'>): Omit<T, keyof Zaznam>
  /** Dokumenty, ktoré existujú vždy, aj keď ešte nemajú obsah (predvolený zoznam). */
  protected vzdy(): readonly Kam[] {
    return []
  }

  get hlavickyVsetky(): Sledovane<readonly T[]> {
    return this.#vsetky
  }
  get hlavickyKos(): Sledovane<readonly T[]> {
    return this.#kos
  }

  // Riadky sú v pamäti; predbežná prázdna hodnota trvá len do konca aktuálnej úlohy.
  #zacni(): void {
    queueMicrotask(() => this.#prepocitaj())
  }

  readonly #zmenene = new Set<RiadokDokumentu>()

  zmenaRiadku(r: RiadokDokumentu): void {
    if (r.druh !== this.druh || !this.#nacitane) return
    this.#zmenene.add(r)
    if (this.#planovane) return
    this.#planovane = true
    queueMicrotask(() => {
      this.#planovane = false
      if (!this.#vymen()) this.#prepocitaj()
    })
  }

  /**
   * Pri písaní sa mení jediný záznam; ostatných tisíc netreba prechádzať. Vymení len to, čo v zozname bolo a ostáva
   * na tom istom mieste. Pribudnutie, odchod, kôš a kľúče rieši úplný prepočet (`false`).
   */
  #vymen(): boolean {
    if (this.#zmenene.size > NAJVIAC_VYMEN || this.k.teraz() - this.#uplny > UPLNY_PO) return false
    const vymeny: { readonly stary: T; readonly novy: T }[] = []
    for (const r of this.#zmenene) {
      const stary = this.#mapa.get(r.dok)
      if (stary === undefined || r.druh !== this.druh || r.hlavicka === undefined || r.zmazaneTrvalo || !this.k.vidim(r.okruh)) return false
      const novy = this.#zaznam(r, objekt(r.hlavicka))
      if (stary.zmazane !== undefined || novy.zmazane !== undefined) return false
      if (novy !== stary) vymeny.push({ stary, novy })
    }
    this.#zmenene.clear()
    if (vymeny.length === 0) return true
    const vsetky = [...this.#vsetky.nahliadni()]
    for (const { stary, novy } of vymeny) {
      const kde = vsetky.indexOf(stary)
      if (kde < 0) return false
      vsetky[kde] = novy
      this.#mapa.set(novy.id, novy)
    }
    this.#vsetky.nastav(vsetky)
    for (const { novy } of vymeny) this.#jednotlive.get(novy.id)?.nastav(novy)
    return true
  }

  /** Po zmene kľúčov alebo riadkov, ktoré nejdú cez `zmenaRiadku`. */
  obnovZoznam(): void {
    if (this.#nacitane) this.#prepocitaj()
  }

  #uplny = 0
  #prepocitaj(): void {
    this.#nacitane = true
    this.#zmenene.clear()
    const teraz = this.k.teraz()
    this.#uplny = teraz
    const vsetky: T[] = []
    const kos: T[] = []
    this.#mapa = new Map()
    const videne = new Set<string>()
    const pridaj = (r: Pick<RiadokDokumentu, 'dok' | 'okruh'>, h: Surovy): void => {
      const z = this.#zaznam(r, h)
      this.#mapa.set(z.id, z)
      if (z.zmazane === undefined) vsetky.push(z)
      else if (jeVKosi(z.zmazane, teraz)) kos.push(z)
    }
    for (const r of this.k.spravca.riadky.get(this.k.id)?.values() ?? []) {
      if (r.druh !== this.druh || r.hlavicka === undefined || r.zmazaneTrvalo || !this.k.vidim(r.okruh)) continue
      videne.add(r.dok)
      pridaj(r, objekt(r.hlavicka))
    }
    for (const kam of this.vzdy()) if (!videne.has(kam.dok)) pridaj(kam, {})
    this.#vsetky.nastav(vsetky)
    this.#kos.nastav(kos)
    for (const [id, h] of this.#jednotlive) h.nastav(this.#mapa.get(id))
  }

  /**
   * Záznam sa stavia raz pre každú projekciu dokumentu; tá sa pri zmene vždy vymení za nový objekt.
   * Nezmenené poznámky tak ostávajú tým istým objektom a obrazovka ich nekreslí znova.
   */
  readonly #hotove = new WeakMap<Surovy, T>()

  #zaznam(r: Pick<RiadokDokumentu, 'dok' | 'okruh'>, h: Surovy): T {
    const hotovy = this.#hotove.get(h)
    if (hotovy !== undefined) return hotovy
    const zmazane = cisloAleboNic(h['zmazane'])
    const zaznam = {
      ...this.zHlavicky(h, r),
      id: r.dok,
      vytvorene: cislo(h['vytvorene']),
      upravene: cislo(h['upravene']),
      vytvoril: text(h['vytvoril'], this.k.ja),
      ...(zmazane === undefined ? {} : { zmazane }),
      priestor: this.k.id,
      okruh: OKRUHY[r.okruh]!,
    } as unknown as T
    this.#hotove.set(h, zaznam)
    return zaznam
  }

  jedenZaznam(id: Id): Sledovane<T | undefined> {
    let h = this.#jednotlive.get(id)
    if (h === undefined) {
      h = new Hodnota<T | undefined>(this.#mapa.get(id), this.#nacitane, () => this.#zacni())
      this.#jednotlive.set(id, h)
    }
    return h
  }

  protected kam(id: Id): Kam {
    const vzdy = this.vzdy().find((x) => x.dok === id)
    const r = this.k.spravca.riadok(this.k.id, id)
    if (vzdy !== undefined && (r === undefined || r.druh === '' || r.druh === this.druh) && !r?.zmazaneTrvalo) return vzdy
    return najdiDokument(this.k, id, this.druh)
  }

  /** Zmena existujúceho dokumentu; hlavičke zapíše čas úpravy. */
  protected async zmenDokument<R>(id: Id, ucel: string, f: (doc: LoroDoc, hlavicka: LoroMap) => R): Promise<R> {
    const kam = this.kam(id)
    overPisanie(this.k, kam.okruh)
    return this.k.spravca.pouzi(kam, (d) =>
      this.k.spravca.zmen(d, ucel, (doc) => {
        // Kým zápis čakal, mohlo sa zistiť, že sa vznik dokumentu neuložil.
        this.kam(id)
        const h = doc.getMap('hlavicka')
        this.zalozHlavicku(h)
        const v = f(doc, h)
        h.set('upravene', this.k.teraz())
        return v
      }),
    )
  }

  /** Dokument s odvodeným Id zakladá prvý zápis; aj vtedy má spoločné polia. */
  protected zalozHlavicku(h: LoroMap): void {
    if (h.get('vytvorene') !== undefined) return
    h.set('vytvorene', this.k.teraz())
    h.set('vytvoril', this.k.ja)
  }

  protected zaznamTeraz(d: Dok): T {
    this.k.spravca.prepocitaj(d, true)
    return this.#zaznam(d.riadok, objekt(d.riadok.hlavicka))
  }

  async zmaz(id: Id): Promise<Vratitelne> {
    overPisanie(this.k, this.kam(id).okruh)
    if (!(await this.k.stratenyDoKosa(id))) await this.zmenDokument(id, 'zmaz', (_, h) => h.set('zmazane', this.k.teraz()))
    return vratitelne(this.k, () => this.obnov(id))
  }

  async obnov(id: Id): Promise<void> {
    if (this.k.spravca.riadok(this.k.id, id)?.vKosiOd !== undefined) return this.k.vratZMiestnehoKosa(id)
    await this.zmenDokument(id, 'obnov', (_, h) => nastavPole(h, 'zmazane', undefined))
  }

  /** Skopíruje obsah (bez histórie zmien, tá by prezradila aj zmazaný text). */
  protected abstract kopirujObsah(zdroj: LoroDoc, ciel: LoroDoc, kam: KontextPriestoru): void

  /** Nový dokument s aktuálnym stavom pôvodného. */
  async kopiruj(id: Id, ciel: KontextPriestoru, okruh: 0 | 1, zostane = false): Promise<Id> {
    overPisanie(ciel, okruh)
    const nove: Kam = { priestor: ciel.id, dok: nahodneIdDokumentu(), okruh, druh: this.druh }
    await this.k.spravca.pouzi(this.kam(id), (z) => {
      if (z.neuplny) throw new Chyba('offline', 'časť dokumentu v zariadení chýba, kópia by bola prázdna')
      return ciel.spravca.pouzi(nove, (n) =>
        ciel.spravca.zmen(n, 'presun', (doc) => {
          const h = doc.getMap('hlavicka')
          kopirujMapu(z.doc.getMap('hlavicka'), h, new Set(['zmazane', 'presunute_do']))
          if (z.doc.getMap('hlavicka').get('vytvoril') === this.k.ja) h.set('vytvoril', ciel.ja)
          if (zostane) h.set('upravene', ciel.teraz())
          this.kopirujObsah(z.doc, doc, ciel)
        }),
      )
    })
    await this.k.presunPrilohy(id, ciel.id, nove.dok)
    return nove.dok
  }

  async presun(id: Id, ciel: CielPresunu): Promise<Id> {
    const kam = this.kam(id)
    const okruh = cisloOkruhu(ciel.okruh ?? 'vsetci')
    if (ciel.priestor === this.k.id && okruh === kam.okruh) return id
    const cielovy = this.k.iny(ciel.priestor)?.kontext
    if (cielovy === undefined) throw new Chyba('nenajdene')
    overPisanie(this.k, kam.okruh)
    const nove = await this.kopiruj(id, cielovy, okruh)
    // Odkaz na nové miesto vidia všetci, čo vidia pôvodný dokument; zapíše sa, len ak uvidia aj cieľ (O1).
    const cielVidia = okruh === 0 && (this.k.druh === 'sukromny' || ciel.priestor === this.k.id)
    await this.zmenDokument(id, 'presun', (_, h) => {
      if (cielVidia) h.set('presunute_do', { priestor: ciel.priestor, dok: nove })
      h.set('zmazane', this.k.teraz())
    })
    return nove
  }
}
