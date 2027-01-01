// SPDX-License-Identifier: MPL-2.0
//
// Príjem obálok jedného priestoru (0002 §4.3): overenie, rozdelenie na použité a odložené
// a zápis všetkého spolu s kurzorom v jednej transakcii.
//
// Pravidlá, ktoré tu nesmú prestať platiť:
//  - Obsah a kurzor sa ukladajú naraz; po páde je v úložisku buď všetko, alebo nič (B7).
//  - Čo sa nedá použiť, ide do `odlozene` a rad sa nezastaví (P8).
//  - Po obálke novšej epochy sa staršia epocha nepoužije, okrem opakovania toho, čo už mám (P1).
//  - Nič z hlavičky, čo sa neoverilo kľúčom, nemení dokumenty; vyprázdnený riadok je len značka
//    a bez platného náhrobku nič nemaže (B3, B11).

import { CASY, ChybaProtokolu, dekodujObalku, type IdHex, naHex, type Obalka, type PlnaObalka, textNaBajty } from '@poznamkovnik/protokol'
import { Chyba } from '../chyby'
import type { Dok, SpravcaDokumentov, StavImportu } from '../dokumenty/spravca'
import { jeFotka } from '../dokumenty/fotky'
import { casyZmazani, jeCelyDokument, platneZmazania, zmazaneOd } from '../dokumenty/projekcie'
import { nahrobokNesedi } from '../dokumenty/spravca'
import { pokryva, rozsahZmeny, vPotvrdenejVerzii } from '../dokumenty/verzie'
import type { Id, Sledovane } from '../rozhranie'
import { idPokracovania } from '../sifrovanie/kluce'
import { dekodujNahrobok, otvor } from '../sifrovanie/obalky'
import { sha256 } from '../sifrovanie/primitiva'
import { Hodnota } from '../sledovane'
import type { DovodOdlozenia, RiadokDokumentu, RiadokOdlozeny, RiadokPriestoru, StavNahrobku, StavOkruhuMiestny, ZaciatokEpochy } from '../ulozisko/databaza'
import { Rad } from '../zamok'

export interface OkoliePrijimaca {
  readonly priestor: IdHex
  readonly spravca: SpravcaDokumentov
  /** Riadok priestoru; prijímač mení len `okruhy`. */
  readonly riadok: RiadokPriestoru
  teraz(): number
  kluc(okruh: 0 | 1, epocha: number): Uint8Array | undefined
  presunPrilohy(dok: IdHex, novy: IdHex): Promise<void>
  /** Najvyššia epocha, ktorá v okruhu podľa reťaze členstva mohla vzniknúť. */
  moznaEpocha(okruh: 0 | 1): number
  /** Dokument je natrvalo zmazaný, ale mám k nemu neodoslané zmeny: uloží ich ako nový dokument. */
  zachranKopiu(r: RiadokDokumentu): Promise<Id | undefined>
  poZachrane(novaKopia: Id): void
  /** Vyprázdnené riadky bez náhrobku a podobné nezrovnalosti. */
  podozrenie(dovod: string): void
  zmenaOdlozenych(): void
}

/** Lehota v koši podľa hodín zariadenia; deň rezervy je na rozdiel hodín medzi zariadeniami. */
const NAJSKOR_NATRVALO = CASY.trvaleZmazanie - 86_400_000
/** Server, ktorý sa so zmazaním ponáhľa o viac než toto, budí podozrenie. */
const PRISKORO = 2 * 86_400_000

/** Ako dlho po poslednom stlačení klávesu čakajú cudzie zmeny. */
const PRESTAVKA_V_PISANI = 3000

interface Prijata {
  readonly por: number
  readonly bajty: Uint8Array
  readonly text: Uint8Array
  /** Obálka staršej epochy, než už v rade bola. */
  readonly stara: boolean
}

interface NovyKurzor {
  readonly kurzor: number
  readonly stopa: string | null
}

export class Prijimac {
  readonly #odlozene = new Map<string, RiadokOdlozeny>()
  readonly #pocty = new Map<IdHex, Hodnota<number>>()
  /** Všetky zmeny úložiska z radu idú po jednej. */
  readonly rad = new Rad()

  constructor(readonly o: OkoliePrijimaca) {}

  nacitajOdlozene(riadky: readonly RiadokOdlozeny[]): void {
    for (const r of riadky) this.#odlozene.set(`${r.okruh}|${r.por}`, r)
  }

  stavOkruhu(okruh: 0 | 1): StavOkruhuMiestny {
    return (this.o.riadok.okruhy[okruh] ??= { kurzor: 0, stopa: null, epochy: [] })
  }

  /** Na kľúč epochy, ktorá podľa reťaze nevznikla, sa nečaká, preto sa taká obálka do `kluc` neráta. */
  odlozenych(dovod: DovodOdlozenia, okruh?: 0 | 1): number {
    let n = 0
    for (const r of this.#odlozene.values()) {
      if (r.dovod !== dovod || (okruh !== undefined && r.okruh !== okruh)) continue
      if (dovod !== 'kluc' || epochaHlavicky(r.obalka) <= this.o.moznaEpocha(r.okruh)) n++
    }
    return n
  }

  // ───────── Obálky z radu ─────────

  /** Spracuje obálky od poradia `od`. `kurzor` chýba, keď pred nimi v rade niečo chýba. */
  prijmi(okruh: 0 | 1, od: number, obalky: readonly Uint8Array[], kurzor?: NovyKurzor): Promise<void> {
    return this.rad.spusti(() => this.#prijmi(okruh, obalky.map((bajty, i) => ({ por: od + i, bajty })), kurzor, new Set()))
  }

  async #prijmi(
    okruh: 0 | 1,
    vstup: readonly { readonly por: number; readonly bajty: Uint8Array }[],
    kurzor: NovyKurzor | undefined,
    /** Odložené obálky, ktoré sa skúšajú znova; po úspechu sa z `odlozene` zmažú. */
    znova: ReadonlySet<string>,
  ): Promise<void> {
    const { priestor, spravca } = this.o
    const st = this.stavOkruhu(okruh)
    let epochy = st.epochy
    const odloz: RiadokOdlozeny[] = []
    const zmeny = new Map<IdHex, Prijata[]>()
    const zmeneneRiadky = new Set<RiadokDokumentu>()
    const hned: RiadokDokumentu[] = []

    const riadokPre = (dok: IdHex): RiadokDokumentu => {
      const r = spravca.zalozRiadok({ priestor, dok, okruh, druh: '' })
      zmeneneRiadky.add(r)
      return r
    }
    // Obálky novšej epochy, ku ktorej ešte nemám kľúč. Čo je v rade za nimi so staršou epochou, počká
    // s nimi: ak sa potvrdia, je to podvrh bývalého člena; ak nie, použije sa.
    // Na epochu, ktorá podľa reťaze ani nemohla vzniknúť, sa nečaká: hlavička nič nedokazuje a server by ňou
    // zastavil čítanie všetkého ďalšieho.
    const mozna = this.o.moznaEpocha(okruh)
    let nemozna = false
    let cakajuceEpochy: Epochy = []
    const cakajNa = (epocha: number, por: number): void => {
      if (epocha <= mozna) cakajuceEpochy = pridajEpochu(cakajuceEpochy, { epocha, od: por, znacka: '' })
    }
    for (const r of this.#odlozene.values()) {
      if (r.dovod === 'kluc' && r.okruh === okruh && !znova.has(`${okruh}|${r.por}`)) cakajNa(epochaHlavicky(r.obalka), r.por)
    }

    for (const { por, bajty } of vstup) {
      const zapis = (dovod: DovodOdlozenia, dok?: IdHex): void => {
        odloz.push({ priestor, okruh, por, dovod, obalka: bajty, ...(dok === undefined ? {} : { dok }) })
      }
      let o: Obalka
      try {
        o = dekodujObalku(bajty)
      } catch (e) {
        zapis(e instanceof ChybaProtokolu && e.dovod === 'verzia' ? 'verzia' : 'poskodena')
        continue
      }
      if (o.okruh !== okruh) {
        zapis('poskodena')
        continue
      }
      const znamy = spravca.riadok(priestor, o.dok)
      // Okruh dokumentu je pevný od jeho vzniku (O1); natrvalo zmazaný dokument sa neobnovuje.
      if (znamy !== undefined && (znamy.okruh !== okruh || znamy.zmazaneTrvalo)) continue
      if (o.prazdna) {
        riadokPre(o.dok).vyprazdnene = true
        continue
      }
      const kluc = this.o.kluc(okruh, o.epocha)
      if (kluc === undefined || epochaPred(cakajuceEpochy, por) > o.epocha) {
        cakajNa(o.epocha, por)
        if (o.epocha > mozna) nemozna = true
        zapis('kluc', o.dok)
        continue
      }
      let text: Uint8Array
      try {
        text = otvor(priestor, o as PlnaObalka, kluc)
      } catch {
        zapis('poskodena', o.dok)
        continue
      }
      const stara = o.epocha < epochaPred(epochy, por)
      epochy = pridajEpochu(epochy, { epocha: o.epocha, od: por, znacka: znackaKluca(kluc) })
      if (o.druh !== 3 && znamy !== undefined) this.#vyberZMiestnehoKosa(znamy)
      if (o.druh === 1) {
        const z = zmeny.get(o.dok)
        if (z === undefined) zmeny.set(o.dok, [{ por, bajty, text, stara }])
        else z.push({ por, bajty, text, stara })
        continue
      }
      let zmazane: number | undefined
      if (o.druh === 3) {
        try {
          zmazane = dekodujNahrobok(text).zmazane
        } catch {
          zapis('poskodena', o.dok)
          continue
        }
      }
      if (stara) {
        // Opakovanie náhrobku, ktorý už mám, je v poriadku; nový náhrobok starou epochou nie.
        if (znamy?.nahrobok?.druh !== o.druh) zapis('poskodena', o.dok)
        continue
      }
      const r = riadokPre(o.dok)
      if (r.nahrobok === undefined || por > r.nahrobok.por) r.nahrobok = { ...novyNahrobok(r.nahrobok, o.druh, por, this.o.teraz(), zmazane), ...(o.hned ? { hned: true } : {}) }
      if (o.hned) hned.push(r)
    }

    if (nemozna && znova.size === 0) this.o.podozrenie('obálka epochy, ktorá podľa reťaze členstva nevznikla')

    // Import do dokumentov v pamäti; ukladá sa nižšie naraz.
    const ulozit: { readonly d: Dok; readonly texty: readonly Uint8Array[] }[] = []
    const otvorene: Dok[] = []
    try {
      for (const dok of zmeny.keys()) otvorene.push(await spravca.otvor({ priestor, dok, okruh, druh: riadokPre(dok).druh }))
      // Kým sa otvárali ďalšie dokumenty, mohol zlyhať miestny zápis a dokument sa načítava znova. Nič sa
      // nepotvrdí a rad sa prečíta ešte raz.
      if (otvorene.some((d) => d.pokazeny)) throw new Chyba('ine', 'dokument sa medzitým načítal znova')

      // Odtiaľto až po založenie transakcie nesmie byť žiadne `await`. Človek by inak stihol upraviť to, čo práve
      // prišlo, jeho zápis by predbehol zápis prijatého a po páde by v úložisku ostala zmena bez základu.
      for (const d of otvorene) {
        const { dok } = d.kam
        const polozky = zmeny.get(dok)!
        const kDispozicii: Prijata[] = []
        for (const p of polozky) {
          if (p.stara && !this.#lenZname(d, p.text)) odloz.push({ priestor, okruh, por: p.por, dovod: 'poskodena', obalka: p.bajty, dok })
          else kDispozicii.push(p)
        }
        if (this.#pise(d)) {
          for (const p of kDispozicii) odloz.push({ priestor, okruh, por: p.por, dovod: 'pisanie', obalka: p.bajty, dok })
          continue
        }
        const { stavy } = spravca.importuj(d, kDispozicii.map((p) => p.text), true)
        const texty: Uint8Array[] = []
        kDispozicii.forEach((p, i) => {
          const s: StavImportu = stavy[i]!
          if (s === 'prijata') texty.push(p.text)
          else odloz.push({ priestor, okruh, por: p.por, dovod: s, obalka: p.bajty, dok })
        })
        ulozit.push({ d, texty })
        // Zmena, na ktorú čakala iná odložená zmena toho istého dokumentu.
        texty.push(...this.#dobehnuteZavislosti(d, okruh, odloz, znova))
      }

      // Bez `kurzor` sa mení len zoznam epoch; kurzor mohlo medzitým posunúť potvrdenie odoslaných obálok.
      const zmenaStavu: Partial<StavOkruhuMiestny> = { epochy, ...(kurzor ?? {}) }
      const hotoveOdlozene = [...znova, ...this.#dobehnute].filter((k) => !odloz.some((r) => `${r.okruh}|${r.por}` === k))
      await spravca.db.zapis(['zmeny', 'odlozene', 'dokumenty', 'priestory'], (t) => {
        for (const { d, texty } of ulozit) for (const data of texty) t.pridajZmenu({ priestor, dok: d.kam.dok, data })
        for (const k of hotoveOdlozene) t.zmaz('odlozene', klucOdlozenej(priestor, k))
        for (const r of odloz) t.uloz('odlozene', r)
        for (const r of zmeneneRiadky) t.uloz('dokumenty', r)
        t.uloz('priestory', { ...this.o.riadok, okruhy: { ...this.o.riadok.okruhy, [okruh]: { ...st, ...zmenaStavu } } })
      })
      // Až teraz platí nový kurzor aj v pamäti.
      Object.assign(st, zmenaStavu)
      for (const k of hotoveOdlozene) this.#odlozene.delete(k)
      for (const r of odloz) this.#odlozene.set(`${r.okruh}|${r.por}`, r)
      for (const { d, texty } of ulozit) spravca.pribudloRiadkov(d, texty.length)
    } catch (e) {
      // Pamäť je pred úložiskom; dokumenty sa načítajú znova a rad sa prečíta od starého kurzora.
      for (const d of otvorene) if (!d.editor) spravca.pokaz(d)
      throw e
    } finally {
      this.#dobehnute.clear()
      for (const d of otvorene) spravca.pusti(d)
    }
    this.#oznamPocty()
    for (const r of hned) await this.#natrvalo(r)
  }

  readonly #dobehnute = new Set<string>()

  /** Odložené `zavislost`, ktoré už Loro po tomto importe obsahuje. */
  #dobehnuteZavislosti(d: Dok, okruh: 0 | 1, odloz: readonly RiadokOdlozeny[], znova: ReadonlySet<string>): Uint8Array[] {
    const cakaju: { readonly k: string; readonly text: Uint8Array }[] = []
    for (const [k, r] of this.#odlozene) {
      if (r.dovod !== 'zavislost' || r.dok !== d.kam.dok || r.okruh !== okruh || znova.has(k) || odloz.includes(r)) continue
      const text = this.#text(r)
      if (text !== undefined) cakaju.push({ k, text })
    }
    if (cakaju.length === 0) return []
    // Po reštarte ich Loro v pamäti nemá, preto sa importujú znova; opakovanie nič nepokazí.
    const { stavy } = this.o.spravca.importuj(d, cakaju.map((c) => c.text), true)
    const hotove = cakaju.filter((_, i) => stavy[i] === 'prijata')
    for (const c of hotove) this.#dobehnute.add(c.k)
    return hotove.map((c) => c.text)
  }

  #text(r: RiadokOdlozeny): Uint8Array | undefined {
    try {
      const o = dekodujObalku(r.obalka)
      const kluc = o.prazdna ? undefined : this.o.kluc(r.okruh, o.epocha)
      return kluc === undefined ? undefined : otvor(this.o.priestor, o as PlnaObalka, kluc)
    } catch {
      return undefined
    }
  }

  #lenZname(d: Dok, text: Uint8Array): boolean {
    try {
      return pokryva(d.verzia(), rozsahZmeny(text).po)
    } catch {
      return false
    }
  }

  #pise(d: Dok): boolean {
    return d.editor && d.pise > 0 && this.o.teraz() - d.pise < PRESTAVKA_V_PISANI
  }

  /**
   * Rad sa bude čítať od začiatku (0002 §11). Epochy, ktoré som už videl, platia ďalej: starší kľúč
   * smie po novom priniesť len to, čo už mám.
   */
  novaGeneracia(): Promise<void> {
    return this.skusOdlozene('pisanie').then(() =>
      this.rad.spusti(async () => {
        const { okruhy } = this.o.riadok
        for (const okruh of [0, 1] as const) {
          const st = okruhy[okruh]
          if (st === undefined) continue
          okruhy[okruh] = { kurzor: 0, stopa: null, epochy: st.epochy.map((x) => ({ ...x, od: 0 })) }
        }
        // Poradia v novom rade znamenajú iné obálky; čo z odložených treba, príde znova.
        const stare = [...this.#odlozene.keys()]
        await this.o.spravca.db.zapis(['odlozene', 'priestory'], (t) => {
          for (const k of stare) t.zmaz('odlozene', klucOdlozenej(this.o.priestor, k))
          t.uloz('priestory', this.o.riadok)
        })
        this.#odlozene.clear()
        this.#oznamPocty()
      }),
    )
  }

  /**
   * V zariadení chýba obsah, ktorý tu už bol: rad okruhu sa prečíta od začiatku. Je to ten istý rad, preto poradia, epochy
   * aj odložené obálky platia ďalej.
   */
  odZaciatku(okruh: 0 | 1): Promise<void> {
    return this.rad.spusti(async () => {
      Object.assign(this.stavOkruhu(okruh), { kurzor: 0, stopa: null })
      await this.o.spravca.db.zapis(['priestory'], (t) => t.uloz('priestory', this.o.riadok))
    })
  }

  /**
   * Epocha `epocha` platí pre všetko za poradím `od`, hoci v rade ešte žiadnu jej obálku nevidno:
   * server ju ohlásil, keď som mal rad prečítaný po `od`, a jej kľúč som medzitým overil.
   */
  zacniEpochu(okruh: 0 | 1, epocha: number, od: number): Promise<void> {
    return this.rad.spusti(async () => {
      const st = this.stavOkruhu(okruh)
      const kluc = this.o.kluc(okruh, epocha)
      if (kluc === undefined) return
      const epochy = pridajEpochu(st.epochy, { epocha, od, znacka: znackaKluca(kluc) })
      if (epochy === st.epochy) return
      await this.#ulozEpochy(okruh, epochy, [])
    })
  }

  #ulozEpochy(okruh: 0 | 1, epochy: Epochy, odlozene: readonly RiadokOdlozeny[]): Promise<void> {
    const st = this.stavOkruhu(okruh)
    return this.o.spravca.db
      .zapis(['odlozene', 'priestory'], (t) => {
        for (const r of odlozene) t.uloz('odlozene', r)
        t.uloz('priestory', { ...this.o.riadok, okruhy: { ...this.o.riadok.okruhy, [okruh]: { ...st, epochy } } })
      })
      .then(() => {
        st.epochy = epochy
        for (const r of odlozene) this.#odlozene.set(`${r.okruh}|${r.por}`, r)
      })
  }

  /**
   * Kľúč niektorej epochy sa zmenil alebo ho mám už len ako podstrčený. Čo sa zistilo jeho pomocou, neplatí:
   * začiatky epoch sa zabudnú a obálky, ktoré sa preto alebo jeho pričinením neotvorili, sa odteraz tvária,
   * akoby na kľúč čakali. Volá sa skôr, než sa nové kľúče uložia, a znova po štarte, takže pád nič nepokazí.
   * `nahradene`: okruhy, v ktorých sa kľúč určite zmenil, aj keď sa ním žiadna epocha nezačala.
   */
  zosuladEpochy(nahradene: readonly (0 | 1)[] = []): Promise<void> {
    return this.rad.spusti(async () => {
      for (const okruh of [0, 1] as const) {
        const st = this.o.riadok.okruhy[okruh]
        if (st === undefined) continue
        const epochy = st.epochy.filter((x) => {
          const kluc = this.o.kluc(okruh, x.epocha)
          return kluc !== undefined && znackaKluca(kluc) === x.znacka
        })
        const zmena = epochy.length < st.epochy.length
        const znova = zmena || nahradene.includes(okruh) ? [...this.#odlozene.values()].filter((r) => r.okruh === okruh && r.dovod === 'poskodena') : []
        if (!zmena && znova.length === 0) continue
        await this.#ulozEpochy(okruh, epochy, znova.map((r) => ({ ...r, dovod: 'kluc' as const })))
      }
    })
  }

  // ───────── Odložené obálky ─────────

  /** Skúsi znova odložené obálky s daným dôvodom (po príchode kľúča, po aktualizácii, po prestávke). */
  skusOdlozene(dovod: 'kluc' | 'verzia' | 'pisanie', len?: { readonly okruh?: 0 | 1; readonly dok?: IdHex }): Promise<void> {
    return this.rad.spusti(async () => {
      for (const okruh of [0, 1] as const) {
        if (len?.okruh !== undefined && len.okruh !== okruh) continue
        const vyber = [...this.#odlozene.values()]
          .filter((r) => r.dovod === dovod && r.okruh === okruh && (len?.dok === undefined || r.dok === len.dok))
          .sort((a, b) => a.por - b.por)
        if (vyber.length === 0) continue
        await this.#prijmi(okruh, vyber.map((r) => ({ por: r.por, bajty: r.obalka })), undefined, new Set(vyber.map((r) => `${okruh}|${r.por}`)))
      }
    })
  }

  /** Koľko cudzích zmien čaká, kým používateľ prestane písať. */
  cakajuce(dok: IdHex): Sledovane<number> {
    let h = this.#pocty.get(dok)
    if (h === undefined) {
      h = new Hodnota(this.#pocetPisania(dok), true)
      this.#pocty.set(dok, h)
    }
    return h
  }

  #pocetPisania(dok: IdHex): number {
    let n = 0
    for (const r of this.#odlozene.values()) if (r.dovod === 'pisanie' && r.dok === dok) n++
    return n
  }

  #oznamPocty(): void {
    for (const [dok, h] of this.#pocty) h.nastav(this.#pocetPisania(dok))
    this.o.zmenaOdlozenych()
  }

  // ───────── Trvalé zmazanie ─────────

  /**
   * Rad okruhu je dočítaný: dokumenty s vyprázdnenými obálkami A platným náhrobkom sú zmazané
   * natrvalo; pri ostatných sa zistí, či treba poslať náhrobok alebo jeho zrušenie (0001 §8).
   */
  poDocitani(okruh: 0 | 1): Promise<void> {
    return this.rad.spusti(async () => {
      const riadky = [...(this.o.spravca.riadky.get(this.o.priestor)?.values() ?? [])].filter((r) => r.okruh === okruh && !r.zmazaneTrvalo)
      for (const r of riadky) {
        if (r.vKosiOd !== undefined) {
          if (this.o.teraz() - r.vKosiOd >= CASY.trvaleZmazanie) await this.#natrvalo(r)
        } else if (r.vyprazdnene === true) {
          // Vyprázdniť dokument, ktorého zmazanie je zrušené, poctivý server nemôže; bez náhrobku tiež nie.
          if (r.nahrobok === undefined) await this.#ohlas(r, 'vyprázdnené obálky bez náhrobku')
          else if (r.nahrobok.druh !== 3 || (await this.#podlaNahrobku(r)) === 'neplati') await this.#vratObsah(r)
        } else if (nahrobokNesedi(r)) r.overNahrobok = true
      }
    })
  }

  /**
   * Server tvrdí, že dokument má trvalý náhrobok. `caka`: možno áno, ale zatiaľ sa podľa toho nedá konať;
   * `bez_dokazu`: žiadny náhrobok, ktorý by to dokladal, nemám.
   */
  serverHovoriZmazany(dok: IdHex): Promise<'vybavene' | 'caka' | 'bez_dokazu'> {
    return this.rad.spusti(async () => {
      const r = this.o.spravca.riadok(this.o.priestor, dok)
      if (r === undefined || r.zmazaneTrvalo) return 'vybavene'
      if (r.nahrobok?.druh !== 3) return 'bez_dokazu'
      const v = await this.#podlaNahrobku(r)
      if (v !== 'neplati') return v
      // Dokument žije a server ho už nikdy neprijme: pokračuje pod novým Id, aby neostal len tu.
      if (!jeCelyDokument(r.druh) || this.o.spravca.otvoreny(this.o.priestor, dok)?.editor) return 'caka'
      await this.#ohlas(r, 'server odmieta obnovený dokument')
      this.o.poZachrane(await this.#prestahuj(r))
      return 'vybavene'
    })
  }

  /** Každú nezrovnalosť dokumentu človek uvidí raz, nie pri každom spojení. */
  async #ohlas(r: RiadokDokumentu, dovod: string): Promise<void> {
    if (r.ohlasene) return
    r.ohlasene = true
    await this.o.spravca.db.zapis(['dokumenty'], (t) => t.uloz('dokumenty', r))
    this.o.podozrenie(dovod)
  }
  ohlas(dok: IdHex, dovod: string): Promise<void> {
    return this.rad.spusti(async () => {
      const r = this.o.spravca.riadok(this.o.priestor, dok)
      if (r !== undefined) await this.#ohlas(r, dovod)
    })
  }

  /** Urobí s dokumentom to, čo mu podľa posledného náhrobku patrí. */
  async #podlaNahrobku(r: RiadokDokumentu): Promise<'vybavene' | 'caka' | 'neplati'> {
    const posudok = await this.#posud(r)
    if (posudok === 'neplati') return posudok
    if (posudok === 'zmaz') return (await this.#natrvalo(r)) ? 'vybavene' : 'caka'
    if (posudok === 'kos') {
      await this.#doMiestnehoKosa(r)
      return 'vybavene'
    }
    if (posudok.zostava > PRISKORO) await this.#ohlas(r, 'server maže z koša skôr než po 30 dňoch')
    return 'caka'
  }

  /**
   * Je posledný náhrobok dôkazom, že dokument má zmiznúť? Vyrobiť ho vie len člen, ale server ho môže
   * zaradiť znova aj po tom, čo ho niekto zrušil, a môže sa ponáhľať. Rozhoduje preto dokument sám a hodiny
   * zariadenia, nie server:
   *  - hovorí, že je zmazaný: platí, keď uplynula lehota od času v dokumente alebo od chvíle, keď to zmazanie
   *    toto zariadenie uvidelo na vlastných hodinách; druhé je pre rozdielne hodiny dvoch zariadení. Čas
   *    z náhrobku sa berie, len keď je to jedno zo súbežných zmazaní. Náhrobok zmazania, ktoré niekto zrušil,
   *    môže byť aj rok starý a server ho vie zopakovať hneď po novom zmazaní;
   *  - je živý, hoci to zmazanie v histórii má: niekto ho obnovil a server o tom vie. Neplatí;
   *  - je živý a o zmazaní nikdy nevedel: zariadenie bolo offline a opis zmazania už nemá odkiaľ dostať.
   *    Od nečestného servera sa to nedá rozoznať, preto ide na 30 dní do miestneho koša, kde ho človek vidí.
   *    Ak má neodoslané zmeny, ostanú v kópii (`zmaz`).
   */
  async #posud(r: RiadokDokumentu): Promise<'zmaz' | 'kos' | 'neplati' | { readonly zostava: number }> {
    const { zmazane: podlaNahrobku, cas, hned } = r.nahrobok!
    const teraz = this.o.teraz()
    if (hned) return 'zmaz'
    if (r.vKosiOd !== undefined) return { zostava: 0 }
    const zostavaOd = (od: number): number => od + NAJSKOR_NATRVALO - teraz
    const kam = { priestor: this.o.priestor, dok: r.dok, okruh: r.okruh, druh: r.druh }
    const podlaDokumentu = zmazaneOd(r.hlavicka)
    if (podlaDokumentu !== undefined) {
      let od = Math.min(podlaDokumentu, r.videneZmazanie?.od ?? teraz)
      if (podlaNahrobku !== undefined && podlaNahrobku < od && (await this.o.spravca.pouzi(kam, (d) => platneZmazania(d.doc).has(podlaNahrobku)))) od = podlaNahrobku
      return zostavaOd(od) <= 0 ? 'zmaz' : { zostava: zostavaOd(od) }
    }
    const zostava = zostavaOd(Math.min(podlaNahrobku ?? teraz, cas ?? teraz))
    if (r.hlavicka === undefined) return zostava <= 0 ? 'zmaz' : { zostava }
    const obnoveny = await this.o.spravca.pouzi(kam, (d) => {
      // Obnovenie, ktoré server ešte nepotvrdil, mohlo prísť po lehote; vtedy je zmazanie poctivé a obsah
      // prejde do kópie. Posudzuje sa preto stav, o ktorom server vie.
      const potvrdeny = r.spinavy && r.odoslane !== undefined ? vPotvrdenejVerzii(d.doc, r.odoslane) : d.doc
      if (zmazaneOd(potvrdeny.getMap('hlavicka').toJSON()) !== undefined) return false
      const casy = casyZmazani(potvrdeny)
      return podlaNahrobku === undefined ? casy.size > 0 : casy.has(podlaNahrobku)
    })
    if (obnoveny) return 'neplati'
    if (r.spinavy) return 'zmaz'
    return zostava <= 0 ? 'kos' : { zostava }
  }

  /** Obnovený dokument ostáva: náhrobok sa znova zruší a obsah, ktorý server vyprázdnil, sa mu vráti. */
  async #vratObsah(r: RiadokDokumentu): Promise<void> {
    if (nahrobokNesedi(r)) r.overNahrobok = true
    delete r.vyprazdnene
    delete r.odoslane
    r.spinavy = true
    await this.o.spravca.db.zapis(['dokumenty'], (t) => t.uloz('dokumenty', r))
    await this.#ohlas(r, 'server vyprázdnil dokument, ktorý nie je zmazaný')
  }

  async #doMiestnehoKosa(r: RiadokDokumentu, dalsie: { readonly spinavy?: false } = {}): Promise<void> {
    const vKosiOd = this.o.teraz()
    const zmena = { ...dalsie, vKosiOd, hlavicka: { ...(r.hlavicka as object), zmazane: vKosiOd } }
    await this.o.spravca.db.zapis(['dokumenty'], (t) => t.uloz('dokumenty', { ...r, ...zmena }))
    Object.assign(r, zmena)
    this.o.spravca.odberatel.riadok(r)
  }

  /**
   * Človek maže dokument, ktorého obsah sa v zariadení stratil a nemá ho ani server (rad sa prečítal znova celý).
   * Ide do miestneho koša a **nič sa neodosiela**: iné zariadenie môže mať text, ktorý ešte neposlalo, a náhrobok by ho
   * zmazal aj tam. Keď text niekedy príde, dokument sa z koša vráti sám. Vráti `false`, keď o stratený dokument nejde.
   */
  stratenyDoKosa(dok: IdHex): Promise<boolean> {
    return this.rad.spusti(async () => {
      const r = this.o.spravca.riadok(this.o.priestor, dok)
      if (r === undefined || r.zmazaneTrvalo || r.vKosiOd !== undefined || r.hlavicka === undefined) return false
      const ostalo = await this.#coOstalo(r)
      if (ostalo === 'vsetko') return false
      // Kde nie je nič, nie je ani čo poslať; zmena, ktorá čaká na chýbajúci základ, sa ráta ďalej.
      await this.#doMiestnehoKosa(r, ostalo === 'nic' ? { spinavy: false } : {})
      return true
    })
  }

  /**
   * Zahodí odstránenú fotku, ktorá zo zariadenia nikdy neodišla. Tú istú mohlo medzitým doplniť iné zariadenie, preto po nej
   * neostane ani riadok, ktorý by ju odmietol, a preto sa rozhoduje v rade: popri príjme by sa zahodilo aj to, čo práve prišlo.
   */
  async zahodNeposlanuFotku(r: RiadokDokumentu): Promise<void> {
    const neodisla = (): boolean =>
      jeFotka(r) && r.spinavy && r.odoslane === undefined && r.vyslane !== true && r.nahrobok === undefined && zmazaneOd(r.hlavicka) !== undefined &&
      this.o.spravca.riadok(r.priestor, r.dok) === r
    if (!neodisla()) return
    const { spravca } = this.o
    await this.rad.spusti(async () => {
      // Odstránenie, ktoré sa ešte ukladá alebo sa neuložilo, neplatí: fotka by sa stratila, hoci v zariadení stále je.
      const d = spravca.otvoreny(r.priestor, r.dok)
      if (d !== undefined && (d.pokazeny || d.zapisujeSa > 0)) return
      if (neodisla() && ![...this.#odlozene.values()].some((x) => x.dok === r.dok)) await spravca.zabudniUplne(r)
    })
  }

  /** `cast`: v zariadení je len zmena, ktorej chýba základ. */
  #coOstalo(r: RiadokDokumentu): Promise<'vsetko' | 'cast' | 'nic'> {
    return this.o.spravca.pouzi({ priestor: this.o.priestor, dok: r.dok, okruh: r.okruh, druh: r.druh }, (d) => (d.bezObsahu ? 'nic' : d.neuplny ? 'cast' : 'vsetko'))
  }

  /** Prišla nová zmena alebo zrušenie náhrobku: dokument teda inde žije a do miestneho koša nepatrí. */
  #vyberZMiestnehoKosa(r: RiadokDokumentu): void {
    if (r.vKosiOd === undefined) return
    delete r.vKosiOd
    const { zmazane: _, ...hlavicka } = r.hlavicka as { readonly zmazane?: number }
    r.hlavicka = hlavicka
    this.o.spravca.odberatel.riadok(r)
  }

  /** Človek vrátil dokument z miestneho koša. */
  vratZMiestnehoKosa(dok: IdHex): Promise<IdHex> {
    return this.rad.spusti(async () => {
      const r = this.o.spravca.riadok(this.o.priestor, dok)
      if (r?.vKosiOd === undefined || r.zmazaneTrvalo) throw new Chyba('nenajdene')
      const ostalo = await this.#coOstalo(r)
      this.#vyberZMiestnehoKosa(r)
      if (ostalo === 'vsetko') return this.#prestahuj(r)
      // Bez obsahu niet čo preniesť, vznikol by prázdny dokument. Ostane, čím bol: názvom, ku ktorému text chýba.
      await this.o.spravca.db.zapis(['dokumenty'], (t) => t.uloz('dokumenty', r))
      // Od posledného čítania mohol text poslať niekto iný; kým sa to nezistí, zmazať sa znova nedá.
      this.o.spravca.odberatel.chybaObsah(r)
      return dok
    })
  }

  /**
   * Dokument pokračuje pod novým Id aj s históriou. Id aj operácie sú na každom zariadení rovnaké, takže keď
   * to urobia viaceré, zmeny sa spoja do jedného dokumentu. Po páde uprostred sa to celé zopakuje.
   */
  async #prestahuj(r: RiadokDokumentu): Promise<IdHex> {
    const { spravca, priestor } = this.o
    let dok = idPokracovania(r.dok)
    while (spravca.riadok(priestor, dok)?.zmazaneTrvalo) dok = idPokracovania(dok)
    const kam = { priestor, okruh: r.okruh, druh: r.druh }
    await spravca.vyprazdni()
    const data = await spravca.pouzi({ ...kam, dok: r.dok }, (d) => d.doc.export({ mode: 'update' }))
    await spravca.pouzi({ ...kam, dok }, async (d) => {
      spravca.importuj(d, [data], false)
      d.riadok.spinavy = true
      try {
        await spravca.db.zapis(['zmeny', 'dokumenty'], (t) => {
          t.pridajZmenu({ priestor, dok, data })
          t.uloz('dokumenty', d.riadok)
        })
      } catch (e) {
        if (!d.editor) spravca.pokaz(d)
        throw e
      }
      spravca.pribudloRiadkov(d, 1)
    })
    await this.o.presunPrilohy(r.dok, dok)
    await this.zmazMiestne(r)
    return dok
  }

  /** Vráti `false`, keď sa zatiaľ zmazať nedá. */
  async #natrvalo(r: RiadokDokumentu): Promise<boolean> {
    const { spravca, priestor } = this.o
    const d = spravca.otvoreny(priestor, r.dok)
    // Kým má poznámku otvorenú editor, nezmazeme mu ju pod rukami; skúsi sa po zatvorení.
    if (d?.editor && r.nahrobok?.hned !== true) return false
    await spravca.vyprazdni()
    if ((r.spinavy || r.vKosiOd !== undefined) && r.hlavicka !== undefined && r.nahrobok?.hned !== true && jeCelyDokument(r.druh)) {
      // Čo sa nedá ani prečítať, sa radšej nemaže; ostatné dokumenty na to nečakajú.
      const ostalo = await this.#coOstalo(r).catch(() => undefined)
      if (ostalo === undefined) return false
      const zmazaliInde = r.nahrobok?.druh === 3
      // Zmenu bez základu ukázať ani skopírovať nejde a možno je jediná; radšej ostane v úložisku.
      if (ostalo === 'cast' && (r.spinavy || !zmazaliInde)) return false
      if (ostalo === 'nic' && !zmazaliInde) {
        // Nikto iný o tomto zmazaní nevie. Riadok „zmazané natrvalo“ by odmietol text, ktorý iné zariadenie pošle neskôr.
        if ([...this.#odlozene.values()].some((x) => x.dok === r.dok)) return false
        await spravca.zabudniUplne(r)
        return true
      }
      if (ostalo === 'nic') r.spinavy = false
    }
    if (r.spinavy && r.hlavicka !== undefined && r.nahrobok?.hned !== true) {
      const kopia = await this.o.zachranKopiu(r)
      if (kopia !== undefined) this.o.poZachrane(kopia)
    }
    await this.zmazMiestne(r)
    return true
  }

  /** Zmaže obsah a nechá riadok, aby sa dokument neobnovil z oneskorenej obálky. */
  async zmazMiestne(r: RiadokDokumentu, hnedCaka = false): Promise<void> {
    const { spravca, priestor } = this.o
    spravca.zabudni(priestor, r.dok)
    delete r.hlavicka
    delete r.pridelene
    delete r.odoslane
    delete r.overNahrobok
    delete r.vKosiOd
    delete r.videneZmazanie
    r.spinavy = false
    r.zmazaneTrvalo = true
    if (hnedCaka) r.hned_caka = true
    await spravca.db.zapis(['snimky', 'zmeny', 'odlozene', 'prilohy', 'dokumenty', 'miestne'], async (t) => {
      await t.zmazObsah(priestor, r.dok)
      t.uloz('dokumenty', r)
    })
    for (const [k, x] of this.#odlozene) if (x.dok === r.dok) this.#odlozene.delete(k)
    spravca.odberatel.riadok(r)
    this.#oznamPocty()
  }
}

/** Opakovaný náhrobok nechá čas prvého: podľa neho sa pozná, že lehota v koši uplynula. */
export const novyNahrobok = (stary: StavNahrobku | undefined, druh: 3 | 4, por: number, cas: number, zmazane?: number): StavNahrobku => ({
  druh,
  por,
  cas: stary?.druh === druh ? (stary.cas ?? cas) : cas,
  ...(zmazane === undefined ? {} : { zmazane }),
})

const klucOdlozenej = (priestor: IdHex, k: string): IDBValidKey => {
  const [okruh, por] = k.split('|')
  return [priestor, Number(okruh), Number(por)]
}

type Epochy = StavOkruhuMiestny['epochy']

/** Najvyššia epocha, ktorá sa v rade začala pred poradím `por`; −1, ak žiadna. */
function epochaPred(epochy: Epochy, por: number): number {
  let v = -1
  for (const x of epochy) if (x.od < por && x.epocha > v) v = x.epocha
  return v
}

/**
 * Každá epocha má vlastný začiatok, aj keď ho vyššia prekrýva: keby sa vyššia ukázala ako podstrčená, nižšie
 * musia platiť ďalej.
 */
function pridajEpochu(epochy: Epochy, nova: ZaciatokEpochy): Epochy {
  const je = epochy.find((x) => x.epocha === nova.epocha)
  if (je !== undefined && je.znacka === nova.znacka && je.od <= nova.od) return epochy
  return [...epochy.filter((x) => x !== je), nova].sort((a, b) => a.epocha - b.epocha)
}

/** Odtlačok kľúča, z ktorého sa kľúč zistiť nedá; ostáva len v tomto zariadení. */
const znackaKluca = (kluc: Uint8Array): string => naHex(sha256(textNaBajty('pn1-znacka-kluca'), kluc).subarray(0, 8))

/** Epocha z hlavičky, ktorú ešte neviem overiť; používa sa len na odloženie, nikdy na zahodenie. */
function epochaHlavicky(obalka: Uint8Array): number {
  try {
    return dekodujObalku(obalka).epocha
  } catch {
    return -1
  }
}
