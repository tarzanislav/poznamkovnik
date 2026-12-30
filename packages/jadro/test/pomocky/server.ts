// SPDX-License-Identifier: MPL-2.0
//
// Server v pamäti pre testy jadra: ten istý protokol a pravidlá ako skutočný Worker, plus miesta,
// cez ktoré sa dá správať ako útočník. Skutočný Worker skúša samostatný súbor testov.

import {
  type Bajty,
  balikPlati,
  BUDIKY,
  type CisloOkruhu,
  CASY,
  dekodujBalik,
  dekodujObalku,
  dekodujPrepisZachrany,
  dekodujSpravuKlienta,
  dekodujZablokuj,
  dekodujZaznam,
  dekodujZmazPriestor,
  DLZKA_HLAVICKY,
  type IdHex,
  kodujSpravuServera,
  LIMITY,
  maPravoNaOkruh,
  naHex,
  NULOVA_HLAVA,
  PING,
  PONG,
  type PlnaObalka,
  type PredzvestServera,
  type RolaClena,
  SCHRANKA_RAMEC,
  SCHRANKA_ZATVORENIE,
  STAV_ZALOHY,
  type SpravaKlienta,
  type SpravaServera,
  type SpravaZvoncek,
  textNaBajty,
  textAhoj,
  textBalika,
  textPrijatejObalky,
  textZachranaPrepis,
  textZaloz,
  VERZIA_PROTOKOLU,
  type VysledokObalky,
  ZATVORENIE,
} from '@poznamkovnik/protokol'
import { overKartu, overOsvedcenie } from '../../src/sifrovanie/karta'
import { idClena, idSukromnehoPriestoru, idZariadenia } from '../../src/sifrovanie/kluce'
import { nahodne, overPodpis, sha256 } from '../../src/sifrovanie/primitiva'
import { Retaz } from '../../src/sifrovanie/retaz'
import type { Soket } from '../../src/siet/soket'

export type Smer = 'na_server' | 'od_servera'
export interface Ramec {
  readonly cas: number
  readonly smer: Smer
  readonly url: string
  /** Meno zariadenia, ktorého spojenie to je. */
  readonly kto: string
  readonly data: Bajty | string
}
/** Čo sa s rámcom stane: zoznam (prázdny = zahodiť, viac = zdvojiť alebo podvrhnúť) a oneskorenie v ms. */
export type Filter = (r: Ramec) => { readonly data: readonly (Bajty | string)[]; readonly oneskorenie?: number } | undefined

interface Riadok {
  readonly dok: IdHex
  readonly druh: number
  readonly stopa: string
  bajty: Bajty
}
interface Strana {
  readonly posli: (d: Bajty | string) => void
  readonly zavri: (kod: number) => void
}
type Cakajuce = Omit<PredzvestServera, 'zariadenie' | 'clen'>
interface Prihlasene extends Strana {
  readonly kto: string
  nonce: Bajty
  clen?: IdHex
  identitaPk?: Bajty
  zariadenie?: IdHex
  zarPodpisPk?: Bajty
  rola?: RolaClena
  caka?: Cakajuce[]
}

interface ZoznamBudikov {
  readonly adresa: string
  readonly odtlacok: string
  readonly kluc: Uint8Array
  readonly zruseny: boolean
  dnes: number
  zoznam: { readonly id: string; readonly kedy: number; readonly listok: string; readonly balik: Uint8Array }[]
}

export class PriestorNaServeri {
  generacia: string | null = null
  druh: 'sukromny' | 'rodina' = 'sukromny'
  rady: [Riadok[], Riadok[]] = [[], []]
  epochy: [number | null, number | null] = [null, null]
  retaz: Retaz | undefined
  kluce = new Map<string, Bajty>()
  nahrobky = new Map<string, { zmazatPo: number; hotovo: boolean }>()
  zablokovane = new Map<IdHex, Bajty>()
  zariadenia = new Map<string, { clen: IdHex; naposledy: number }>()
  vyrok: Bajty | undefined
  spojenia = new Set<Prihlasene>()
  /** Upozornenia do zavretej aplikácie (0009): to isté pravidlo ako na skutočnom serveri, len bez opakovania pri chybe. */
  budiky = new Map<IdHex, ZoznamBudikov>()
  zapisovBudikov = 0
  #zvoni: ReturnType<typeof setTimeout> | undefined
  /** Zvončeky zariadení (0019); kedy zvoniť, skúša skutočný server, tu sa len zapíše, čo prišlo. */
  readonly zvonceky = new Map<IdHex, SpravaZvoncek>()
  readonly zazvonene: { readonly kto: IdHex; readonly okruh: CisloOkruhu }[] = []
  readonly videli: IdHex[] = []
  readonly zruseneZvonceky = new Set<IdHex>()
  ohlasZvoncek(p: Prihlasene): void {
    const z = this.zvonceky.get(p.zariadenie!)
    this.posli(p, { typ: 'zvoncek_mam', podpis: z?.podpis ?? null, do: z?.okna.at(-1)?.do ?? 0, zruseny: this.zruseneZvonceky.has(p.zariadenie!) })
  }
  /** To isté pre pridelené pripomienky (0022). */
  readonly zvoncekyPripomienok = new Map<IdHex, SpravaZvoncek>()
  readonly pridelene: { readonly kto: IdHex; readonly komu: readonly IdHex[] }[] = []
  readonly videliPridelene: IdHex[] = []
  ohlasZvoncekPripomienok(p: Prihlasene): void {
    const z = this.zvoncekyPripomienok.get(p.zariadenie!)
    this.posli(p, { typ: 'zvoncek_pripomienky_mam', podpis: z?.podpis ?? null, do: z?.okna.at(-1)?.do ?? 0, zruseny: false })
  }
  /** Predzvesti zariadení, ktoré odišli (0008). */
  zanechane = new Map<string, PredzvestServera>()

  constructor(
    readonly id: IdHex,
    readonly s: ServerVPamati,
  ) {}

  posli(k: Strana, m: SpravaServera): void {
    const upravena = this.s.upravSpravu === undefined ? m : this.s.upravSpravu(m, this, k as Prihlasene)
    if (upravena !== undefined) k.posli(kodujSpravuServera(upravena))
  }
  #rozposli(m: SpravaServera, komu: (p: Prihlasene) => boolean = () => true): void {
    for (const p of [...this.spojenia]) if (p.clen !== undefined && komu(p)) this.posli(p, m)
  }
  zavri(p: Prihlasene, kod: number): void {
    this.odisiel(p)
    p.zavri(kod)
  }
  odisiel(p: Prihlasene): void {
    if (!this.spojenia.delete(p) || p.clen === undefined) return
    this.#ohlasPritomnych()
    if (![...this.spojenia].some((x) => x.zariadenie === p.zariadenie)) {
      for (const c of p.caka ?? []) this.zanechane.set(`${p.zariadenie}|${c.okruh}`, { ...c, kod: c.kod >= 5 ? c.kod : 2, zariadenie: p.zariadenie!, clen: p.clen })
    }
    this.#ohlasPredzvesti()
  }
  /** To isté pravidlo ako na skutočnom serveri. */
  #predzvestiPre(p: Prihlasene): PredzvestServera[] {
    const von = new Map<string, PredzvestServera>()
    const pripojene = [...this.spojenia].filter((x) => x.clen !== undefined)
    for (const x of pripojene) for (const c of x.caka ?? []) von.set(`${x.zariadenie}|${c.okruh}`, { ...c, zariadenie: x.zariadenie!, clen: x.clen! })
    for (const [k, z] of this.zanechane) if (!von.has(k)) von.set(k, z.kod === 2 && pripojene.some((x) => x.zariadenie === z.zariadenie) ? { ...z, kod: 0 } : z)
    return [...von.values()].filter((x) => this.druh === 'sukromny' || maPravoNaOkruh(p.rola!, x.okruh))
  }
  #ohlasPredzvesti(): void {
    for (const p of [...this.spojenia]) {
      if (p.clen === undefined) continue
      const zoznam = this.#predzvestiPre(p)
      const text = JSON.stringify(zoznam)
      if (this.#poslane.get(p) === text) continue
      this.#poslane.set(p, text)
      if (!this.s.bezPredzvesti) this.posli(p, { typ: 'predzvesti', zoznam })
    }
  }
  readonly #poslane = new WeakMap<Prihlasene, string>()
  #nastavPredzvest(p: Prihlasene, okruh: CisloOkruhu, nova: Cakajuce | undefined): void {
    const k = `${p.zariadenie}|${okruh}`
    const od = Math.min(...[this.zanechane.get(k)?.od, nova?.od].filter((x) => x !== undefined))
    p.caka = (p.caka ?? []).filter((c) => c.okruh !== okruh)
    if (nova === undefined) this.zanechane.delete(k)
    else p.caka.push({ ...nova, od })
    this.#ohlasPredzvesti()
  }
  ohlasBudiky(komu = [...this.spojenia]): void {
    const cas = this.s.teraz()
    const zariadenia = [...this.budiky].map(([zariadenie, z]) => ({ zariadenie, odtlacok: z.odtlacok, zruseny: z.zruseny, dnes: z.dnes, budiky: z.zoznam.filter((b) => b.kedy > cas).map((b) => b.id) }))
    for (const p of komu) if (p.clen !== undefined) this.posli(p, { typ: 'budiky_mam', zapisov: this.zapisovBudikov, zariadenia })
  }
  /** Vráti kód chyby, alebo nič. */
  #budiky(m: Extract<SpravaKlienta, { typ: 'budiky' }>): 'bez_prava' | 'plny' | 'nespravne' | 'preplnene' | undefined {
    if (this.druh !== 'sukromny' || !this.s.dorucuje) return 'bez_prava'
    const odmietnute = this.s.odmietniBudiky?.(m)
    if (odmietnute !== undefined) return odmietnute
    if (this.zapisovBudikov >= BUDIKY.zapisovZaDen) return 'preplnene'
    const po = new Map(this.budiky)
    let i = 0
    for (const z of m.zoznamy) {
      if (z.adresa === null) {
        po.delete(z.zariadenie)
        continue
      }
      const odtlacok = naHex(sha256(textNaBajty(z.adresa)).subarray(0, 8))
      const mam = po.get(z.zariadenie)
      const ten = mam?.odtlacok === odtlacok ? mam : undefined
      if (!this.zariadenia.has(z.zariadenie) || this.zablokovane.has(z.zariadenie) || ten?.zruseny === true) {
        i += z.nove.length
        continue
      }
      const zoznam = [...(ten?.zoznam ?? []).filter((b) => z.ostavaju.includes(b.id)), ...z.nove.map((n) => ({ ...n, balik: m.upozornenia[i++]! }))]
      if (new Set(zoznam.map((b) => b.id)).size !== zoznam.length || zoznam.some((b) => b.kedy < this.s.teraz() - 3_600_000 || b.kedy > this.s.teraz() + BUDIKY.dopredu + 3_600_000)) return 'nespravne'
      const dni = zoznam.map((b) => Math.floor(b.kedy / 86_400_000))
      if (zoznam.length > BUDIKY.naZariadenie || dni.some((d) => dni.filter((x) => x === d).length > BUDIKY.zaDen)) return 'plny'
      po.set(z.zariadenie, { adresa: z.adresa, odtlacok, kluc: z.kluc!, zruseny: false, dnes: mam?.dnes ?? 0, zoznam })
    }
    if (po.size > BUDIKY.zariadeni) return 'plny'
    this.budiky = po
    this.zapisovBudikov++
    this.#nastavZvonenie()
    this.ohlasBudiky()
    return undefined
  }
  #nastavZvonenie(): void {
    clearTimeout(this.#zvoni)
    const najblizsi = Math.min(...[...this.budiky.values()].flatMap((z) => z.zoznam.map((b) => b.kedy)))
    if (najblizsi === Infinity) return
    this.#zvoni = setTimeout(() => {
      const cas = this.s.teraz()
      for (const z of this.budiky.values()) {
        const splatne = z.zoznam.filter((b) => b.kedy <= cas)
        z.zoznam = z.zoznam.filter((b) => b.kedy > cas)
        for (const b of splatne) {
          z.dnes++
          this.s.dorucene.push({ adresa: z.adresa, kluc: z.kluc, ...b })
          if (this.s.zruseneAdresy.has(z.adresa)) Object.assign(z, { zruseny: true, adresa: '', zoznam: [] })
        }
      }
      this.#nastavZvonenie()
      this.ohlasBudiky()
    }, Math.min(2_000_000_000, Math.max(0, najblizsi - this.s.teraz())))
  }

  /** Zariadenie, ktorému ostalo aj staré mŕtve spojenie, sa počíta raz. */
  #ohlasPritomnych(): void {
    const zariadenia = new Map([...this.spojenia].flatMap((p) => (p.clen === undefined ? [] : [[p.zariadenie!, p.clen] as const])))
    for (const p of [...this.spojenia]) {
      if (p.clen === undefined) continue
      const ostatne = [...zariadenia].filter(([z]) => z !== p.zariadenie)
      const moje = ostatne.filter(([, clen]) => clen === p.clen).length
      this.posli(p, { typ: 'pritomni', moje, ini: ostatne.length - moje })
    }
  }

  pripoj(p: Prihlasene): void {
    if (this.vyrok !== undefined) {
      this.posli(p, { typ: 'chyba', kod: 'zmazany_priestor', vyrok: this.vyrok })
      p.zavri(ZATVORENIE.zmazanyPriestor)
      return
    }
    this.spojenia.add(p)
    this.posli(p, {
      typ: 'vyzva',
      nonce: p.nonce,
      generacia: this.generacia,
      cas_servera: this.s.teraz(),
      protokol_min: VERZIA_PROTOKOLU,
      protokol_max: VERZIA_PROTOKOLU,
      aplikacia_min: '0.1.0',
    })
  }

  prijmi(p: Prihlasene, ramec: Bajty): void {
    if (!this.spojenia.has(p)) return
    const m = dekodujSpravuKlienta(ramec)
    this.s.spravy.push({ kto: p.kto, priestor: this.id, m })
    if (p.clen === undefined) {
      if (m.typ === 'ahoj') this.#ahoj(p, m)
      else if (m.typ === 'zaloz') this.#zaloz(p, m)
      else this.zavri(p, ZATVORENIE.neprihlasene)
      return
    }
    this.#riad(p, m)
  }

  #ahoj(p: Prihlasene, m: Extract<SpravaKlienta, { typ: 'ahoj' }>): void {
    const o = this.#osvedcenie(p, m.osvedcenie, textAhoj(this.id, p.nonce), m.podpis)
    if (o === undefined) return this.#odmietni(p, { typ: 'chyba', kod: 'neznamy_clen', na: 'ahoj' })
    const clen = idClena(o.identitaPk)
    const rola = this.druh === 'sukromny' ? (idSukromnehoPriestoru(o.identitaPk) === this.id ? 'hlavny' : undefined) : this.retaz!.clen(clen)?.rola
    if (rola === undefined) {
      const n = this.retaz?.zaznamy.findLastIndex((z) => {
        const x = dekodujZaznam(z)
        return x.ukon === 'odober' && x.clen === clen
      })
      if (n !== undefined && n >= 0) this.posli(p, { typ: 'zaznamy', od: 0, zaznamy: this.retaz!.zaznamy.slice(0, n + 1) })
      return this.#odmietni(p, { typ: 'chyba', kod: 'neznamy_clen', na: 'ahoj' })
    }
    this.#prihlas(p, o.identitaPk, o.zarPodpisPk, rola)
  }

  #zaloz(p: Prihlasene, m: Extract<SpravaKlienta, { typ: 'zaloz' }>): void {
    const odmietni = (kod: 'bez_prava' | 'existuje'): void => this.#odmietni(p, { typ: 'chyba', kod, na: 'zaloz' })
    const karta = overKartu(m.karta)
    let hlava: Bajty = NULOVA_HLAVA
    let retaz: Retaz | undefined
    if (m.druh === 'rodina') {
      retaz = new Retaz(this.id, karta.identitaPk)
      for (const z of m.zaznamy) if (retaz.pridaj(z) !== undefined) return odmietni('bez_prava')
      hlava = retaz.hlava
    }
    const o = this.#osvedcenie(p, m.osvedcenie, textZaloz(this.id, p.nonce, m.druh, m.karta, hlava), m.podpis)
    if (o === undefined) return odmietni('bez_prava')
    const rola = retaz === undefined ? (idSukromnehoPriestoru(o.identitaPk) === this.id ? 'hlavny' : undefined) : retaz.clen(idClena(o.identitaPk))?.rola
    if (rola !== 'hlavny' && rola !== 'dospely') return odmietni('bez_prava')
    if (this.generacia !== null) return odmietni('existuje')
    this.generacia = naHex(nahodne(16))
    this.druh = m.druh
    this.retaz = retaz
    const e = m.druh === 'sukromny' || m.zaznamy.length === 1 ? 0 : null
    this.epochy = [e, m.druh === 'rodina' ? e : null]
    this.#prihlas(p, o.identitaPk, o.zarPodpisPk, rola)
  }

  #osvedcenie(_p: Prihlasene, bajty: Uint8Array, text: Uint8Array, podpis: Uint8Array) {
    try {
      // Osvedčenie overuje sám seba svojou identitou; či je to člen, sa zisťuje potom.
      const identita = Uint8Array.from(bajty.subarray(65, 97))
      const o = overOsvedcenie(bajty, identita)
      return overPodpis(o.zarPodpisPk, text, podpis) ? o : undefined
    } catch {
      return undefined
    }
  }

  #odmietni(p: Prihlasene, m: SpravaServera): void {
    this.posli(p, m)
    this.zavri(p, ZATVORENIE.neprihlasene)
  }

  #prihlas(p: Prihlasene, identitaPk: Bajty, zarPodpisPk: Bajty, rola: RolaClena): void {
    const zariadenie = idZariadenia(zarPodpisPk)
    const vyrok = this.zablokovane.get(zariadenie)
    if (vyrok !== undefined) return this.#odmietni(p, { typ: 'chyba', kod: 'zablokovane', na: 'ahoj', vyrok })
    Object.assign(p, { clen: idClena(identitaPk), identitaPk, zarPodpisPk, zariadenie, rola })
    const nove = !this.zariadenia.has(zariadenie)
    this.zariadenia.set(zariadenie, { clen: p.clen!, naposledy: this.s.teraz() })
    if (nove) this.#rozposli({ typ: 'nove_zariadenie', zariadenie }, (x) => x !== p && x.clen === p.clen)
    const okruhy = ([0, 1] as const).filter((o) => (this.druh === 'rodina' ? maPravoNaOkruh(rola, o) : o === 0))
    this.posli(p, {
      typ: 'vitaj',
      generacia: this.generacia!,
      rola,
      clenstvo_n: this.retaz?.n ?? null,
      okruhy: okruhy.map((o) => ({ okruh: o, por_max: this.rady[o].length, epocha: this.epochy[o] })),
      prilohy: false,
      kvoty: { zmeny: this.velkost, zmeny_max: this.s.kvota ?? 5_000_000, prilohy: 0, prilohy_max: 0 },
      zariadenia: [...this.zariadenia].filter(([, z]) => z.clen === p.clen).map(([id, z]) => {
        const v = this.zablokovane.get(id)
        return { zariadenie: id, naposledy: z.naposledy, ...(v === undefined ? {} : { zablokovane: dekodujZablokuj(v).cas }) }
      }),
      ...(this.druh === 'rodina' && rola === 'hlavny' ? { chybaju_kluce: this.#chybajuKluce() } : {}),
    })
    this.#ohlasPritomnych()
    for (const [k, z] of this.zanechane) if (z.od + CASY.predzvest < this.s.teraz()) this.zanechane.delete(k)
    this.#ohlasPredzvesti()
    if (this.druh === 'sukromny' && this.s.dorucuje) this.ohlasBudiky([p])
    if (this.druh === 'rodina' && this.s.dorucuje) this.ohlasZvoncek(p)
    if (this.druh === 'rodina' && this.s.dorucuje && !this.s.bezPridelenych) this.ohlasZvoncekPripomienok(p)
  }

  #chybajuKluce(): { clen: IdHex; okruh: CisloOkruhu }[] {
    const von: { clen: IdHex; okruh: CisloOkruhu }[] = []
    for (const okruh of [0, 1] as const) {
      const e = this.epochy[okruh]
      if (e === null) continue
      for (const [clen, c] of this.retaz!.stav.clenovia) {
        let ma = 0
        for (let i = 0; i <= e; i++) {
          const b = this.kluce.get(`${okruh}|${i}|${clen}`)
          if (b !== undefined && balikPlati(this.retaz!.stav, dekodujBalik(b))) ma++
        }
        if (maPravoNaOkruh(c.rola, okruh) && ma <= e) von.push({ clen, okruh })
      }
    }
    return von
  }

  #riad(p: Prihlasene, m: SpravaKlienta): void {
    const chyba = (kod: Extract<SpravaServera, { typ: 'chyba' }>['kod'], dalsie: object = {}): void =>
      this.posli(p, { typ: 'chyba', na: m.typ, kod, ...dalsie } as SpravaServera)
    const { riadenie } = this.s
    if ((m.typ === 'epocha' || m.typ === 'odovzdaj_okruh') && riadenie !== undefined && riadenie.do > this.s.teraz()) {
      return chyba(riadenie.kod, { okruh: m.okruh, ...(riadenie.kod === 'preplnene' ? { skus_po: riadenie.do } : {}) })
    }
    const smie = (o: CisloOkruhu): boolean => (this.druh === 'rodina' ? maPravoNaOkruh(p.rola!, o) : o === 0)
    switch (m.typ) {
      case 'posli':
        if (!smie(m.okruh)) return chyba('bez_prava', { cislo: m.cislo, okruh: m.okruh })
        return this.#posli(p, m)
      case 'caka': {
        if (!smie(m.okruh)) return chyba('bez_prava', { okruh: m.okruh })
        const { okruh, doky, pocet, vek, este, kod } = m
        const cas = this.s.teraz()
        return this.#nastavPredzvest(p, okruh, pocet === 0 ? undefined : { okruh, doky, pocet, od: cas - vek, do: cas + este, kod })
      }
      case 'budiky': {
        const kod = this.#budiky(m)
        return kod === undefined ? undefined : chyba(kod, kod === 'preplnene' ? { skus_po: (Math.floor(this.s.teraz() / 86_400_000) + 1) * 86_400_000 } : {})
      }
      case 'zvoncek':
        if (this.druh !== 'rodina' || !this.s.dorucuje) return chyba('bez_prava')
        if (m.adresa === null) this.zvonceky.delete(p.zariadenie!)
        else this.zvonceky.set(p.zariadenie!, m)
        this.zruseneZvonceky.delete(p.zariadenie!)
        return this.ohlasZvoncek(p)
      case 'zazvon':
        return void this.zazvonene.push({ kto: p.zariadenie!, okruh: m.okruh })
      case 'videne':
        return void this.videli.push(p.zariadenie!)
      case 'zvoncek_pripomienky':
        if (this.druh !== 'rodina' || !this.s.dorucuje || this.s.bezPridelenych) return chyba('bez_prava')
        if (m.adresa === null) this.zvoncekyPripomienok.delete(p.zariadenie!)
        else this.zvoncekyPripomienok.set(p.zariadenie!, m)
        return this.ohlasZvoncekPripomienok(p)
      case 'pridelene':
        return void this.pridelene.push({ kto: p.zariadenie!, komu: m.komu })
      case 'pridelene_videne':
        return void this.videliPridelene.push(p.zariadenie!)
      case 'daj': {
        if (!smie(m.okruh)) return chyba('bez_prava', { okruh: m.okruh })
        const rad = this.rady[m.okruh]
        const stopa = m.od === 0 ? null : rad[m.od - 1]?.stopa
        if (stopa !== m.stopa) return chyba('generacia', { okruh: m.okruh })
        const obalky: Bajty[] = []
        let bajtov = 0
        for (const r of rad.slice(m.od, m.od + LIMITY.obalokVDavke)) {
          if (obalky.length > 0 && bajtov + r.bajty.length > Math.min(m.najviac ?? LIMITY.davka, LIMITY.davka)) break
          obalky.push(r.bajty)
          bajtov += r.bajty.length
        }
        const po = m.od + obalky.length
        return this.posli(p, { typ: 'zmeny', okruh: m.okruh, od: m.od + 1, do: po, koniec: po >= rad.length, stopa: rad[po - 1]?.stopa ?? null, obalky })
      }
      case 'clenstvo': {
        const r = this.retaz
        if (r === undefined) return chyba('bez_prava')
        if (m.n !== r.n + 1) return chyba('clenstvo', { n: r.n })
        const pred = new Map(r.stav.clenovia)
        const dovod = r.pridaj(m.zaznam)
        if (dovod === 'poradie') return chyba('clenstvo', { n: r.n })
        if (dovod !== undefined) return chyba(dovod === 'plno' ? 'plny' : 'bez_prava')
        const dotknuti = [...pred].filter(([id, c]) => r.clen(id)?.rola !== c.rola).map(([id]) => id)
        for (const id of dotknuti) {
          for (const o of [0, 1] as const) {
            const rola = r.clen(id)?.rola
            if (rola === undefined || !maPravoNaOkruh(rola, o)) for (const k of [...this.kluce.keys()]) if (k.startsWith(`${o}|`) && k.endsWith(`|${id}`)) this.kluce.delete(k)
          }
        }
        this.#rozposli({ typ: 'zaznamy', od: r.n, zaznamy: [m.zaznam] })
        for (const x of [...this.spojenia]) if (x.clen !== undefined && dotknuti.includes(x.clen)) this.zavri(x, ZATVORENIE.zmenaClenstva)
        return
      }
      case 'daj_clenstvo':
        return this.posli(p, { typ: 'zaznamy', od: m.od, zaznamy: this.retaz?.zaznamy.slice(m.od) ?? [] })
      case 'epocha': {
        const r = this.retaz
        if (r === undefined || p.rola !== 'hlavny') return chyba('bez_prava')
        if (m.n !== r.n) return chyba('clenstvo', { n: r.n })
        const aktualna = this.epochy[m.okruh]
        if (aktualna !== null && m.nova !== aktualna + 1) return chyba('epocha', { okruh: m.okruh, aktualna })
        if (!this.#ulozBaliky(p, m.okruh, m.baliky)) return chyba('bez_prava')
        this.epochy[m.okruh] = m.nova
        return this.#rozposli({ typ: 'nova_epocha', okruh: m.okruh, epocha: m.nova }, (x) => maPravoNaOkruh(x.rola!, m.okruh))
      }
      case 'odovzdaj_okruh': {
        const e = this.epochy[m.okruh]
        if (p.rola !== 'hlavny') return chyba('bez_prava')
        if (e === null) return chyba('epocha', { okruh: m.okruh, aktualna: null })
        if (!this.#ulozBaliky(p, m.okruh, m.baliky)) return chyba('bez_prava')
        this.posli(p, { typ: 'hotovo', na: 'odovzdaj_okruh' })
        return this.#rozposli({ typ: 'nova_epocha', okruh: m.okruh, epocha: e }, (x) => x.clen === m.pre)
      }
      case 'daj_kluce': {
        if (this.druh !== 'rodina' || !smie(m.okruh)) return chyba('bez_prava')
        const baliky = [...this.kluce].filter(([k]) => k.startsWith(`${m.okruh}|`) && k.endsWith(`|${p.clen}`)).map(([, b]) => b)
        return this.posli(p, { typ: 'kluce', okruh: m.okruh, epocha: this.epochy[m.okruh], baliky })
      }
      case 'zablokuj': {
        const v = dekodujZablokuj(m.vyrok)
        if (naHex(v.identitaPk) !== naHex(p.identitaPk!) || !overPodpis(v.identitaPk, v.text, v.podpis)) return chyba('bez_prava')
        this.zablokovane.set(v.zariadenie, Uint8Array.from(m.vyrok))
        this.posli(p, { typ: 'hotovo', na: 'zablokuj' })
        if (this.budiky.delete(v.zariadenie)) this.ohlasBudiky()
        for (const x of [...this.spojenia]) {
          if (x.zariadenie !== v.zariadenie) continue
          this.posli(x, { typ: 'chyba', kod: 'zablokovane', vyrok: m.vyrok })
          this.zavri(x, ZATVORENIE.zablokovane)
        }
        return
      }
      case 'zmaz_priestor': {
        const v = dekodujZmazPriestor(m.vyrok)
        const vlastnik = this.druh === 'sukromny' ? idSukromnehoPriestoru(v.identitaPk) === this.id : this.retaz!.stav.clenovia.size === 1 && this.retaz!.clen(idClena(v.identitaPk)) !== undefined
        if (v.priestor !== this.id || !vlastnik || !overPodpis(v.identitaPk, v.text, v.podpis)) return chyba('bez_prava')
        this.vyrok = Uint8Array.from(m.vyrok)
        this.rady = [[], []]
        this.kluce.clear()
        for (const x of [...this.spojenia]) {
          this.posli(x, { typ: 'chyba', kod: 'zmazany_priestor', vyrok: this.vyrok })
          this.zavri(x, ZATVORENIE.zmazanyPriestor)
        }
        return
      }
      default:
        return chyba('nespravne')
    }
  }

  #ulozBaliky(p: Prihlasene, okruh: CisloOkruhu, baliky: readonly Uint8Array[]): boolean {
    const r = this.retaz!
    for (const x of baliky) {
      const b = dekodujBalik(x)
      const c = r.clen(b.prijemca)
      if (b.okruh !== okruh || b.n !== r.n || naHex(b.hlava) !== naHex(r.hlava) || c === undefined || !maPravoNaOkruh(c.rola, okruh)) return false
      if (naHex(b.podpisal) !== naHex(p.identitaPk!) || !overPodpis(b.podpisal, textBalika(this.id, b), b.podpis)) return false
      this.kluce.set(`${okruh}|${b.epocha}|${b.prijemca}`, Uint8Array.from(x))
    }
    return true
  }

  #posli(p: Prihlasene, m: Extract<SpravaKlienta, { typ: 'posli' }>): void {
    const uvod = { cislo: m.cislo, okruh: m.okruh }
    const skusPo = this.s.zaMinutu(`${this.id}|${p.zariadenie}`, m.obalky.length)
    if (skusPo !== undefined) return this.posli(p, { typ: 'chyba', na: 'posli', kod: 'pomalsie', skus_po: skusPo, ...uvod })
    const rad = this.rady[m.okruh]
    const prve = rad.length + 1
    const vysledky: VysledokObalky[] = []
    const prijate: Bajty[] = []
    for (const b of m.obalky) {
      const bajty = Uint8Array.from(b)
      const o = dekodujObalku(bajty)
      const k = `${m.okruh}|${o.dok}`
      const spravna = !o.prazdna && o.okruh === m.okruh && o.zariadenie === p.zariadenie && overPodpis(p.zarPodpisPk!, textPrijatejObalky(this.id, bajty), (o as PlnaObalka).podpis)
      const kod = !spravna
        ? 'nespravne'
        : o.epocha !== this.epochy[m.okruh]
          ? 'epocha'
          : this.nahrobky.get(k)?.hotovo
            ? 'zmazany'
            : o.druh === 1 && this.s.stopDo > this.s.teraz()
              ? 'preplnene'
              : o.druh === 1 && (this.s.plno || (this.s.kvota !== undefined && this.velkost + bajty.length > this.s.kvota))
                ? 'plny'
                : undefined
      if (kod !== undefined) {
        vysledky.push({ dok: o.dok, kod })
        continue
      }
      this.vloz(m.okruh, bajty)
      vysledky.push({ dok: o.dok, por: rad.length })
      prijate.push(bajty)
      if (o.druh === 3) {
        this.nahrobky.set(k, { zmazatPo: this.nahrobky.get(k)?.zmazatPo ?? this.s.teraz() + CASY.trvaleZmazanie, hotovo: o.hned })
        if (o.hned) this.vyprazdni(m.okruh, o.dok)
      }
      if (o.druh === 4) this.nahrobky.delete(k)
    }
    const stopa = prijate.length === 0 ? null : rad.at(-1)!.stopa
    this.posli(p, { typ: 'prijate', ...uvod, vysledky, stopa })
    if (stopa !== null) this.#rozposli({ typ: 'nove', okruh: m.okruh, od: prve, stopa, obalky: prijate }, (x) => x !== p && (this.druh === 'sukromny' || maPravoNaOkruh(x.rola!, m.okruh)))
    if (!m.zostava && prijate.length === vysledky.length) this.#nastavPredzvest(p, m.okruh, undefined)
    const kody = new Set(vysledky.map((v) => ('kod' in v ? v.kod : undefined)))
    if (kody.has('epocha')) this.posli(p, { typ: 'chyba', na: 'posli', kod: 'epocha', aktualna: this.epochy[m.okruh], ...uvod })
    if (kody.has('preplnene')) this.posli(p, { typ: 'chyba', na: 'posli', kod: 'preplnene', skus_po: this.s.stopDo, ...uvod })
  }

  /** Vloží obálku do radu bez akejkoľvek kontroly (útočník na serveri). */
  vloz(okruh: CisloOkruhu, bajty: Bajty): void {
    const o = dekodujSurovo(bajty)
    this.rady[okruh].push({ dok: o.dok, druh: o.druh, stopa: naHex(sha256(bajty).subarray(0, 8)), bajty })
  }

  /** Vloží obálku a rozošle ju, akoby ju niekto práve poslal. */
  podvrhni(okruh: CisloOkruhu, bajty: Bajty): void {
    this.vloz(okruh, bajty)
    const rad = this.rady[okruh]
    this.#rozposli({ typ: 'nove', okruh, od: rad.length, stopa: rad.at(-1)!.stopa, obalky: [bajty] }, (x) => this.druh === 'sukromny' || maPravoNaOkruh(x.rola!, okruh))
  }

  /** Koľko miesta zaberajú obálky; skutočný server k tomu ráta aj stránky databázy. */
  get velkost(): number {
    return this.rady.flat().reduce((n, r) => n + r.bajty.length, 0)
  }

  vyprazdni(okruh: CisloOkruhu, dok: IdHex): void {
    for (const r of this.rady[okruh]) if (r.dok === dok && r.druh === 1) r.bajty = r.bajty.slice(0, DLZKA_HLAVICKY)
  }

  budik(): void {
    for (const [k, n] of this.nahrobky) {
      if (n.hotovo || n.zmazatPo > this.s.teraz()) continue
      n.hotovo = true
      const [okruh, dok] = k.split('|') as [string, string]
      this.vyprazdni(Number(okruh) as CisloOkruhu, dok)
    }
  }
}

const dekodujSurovo = (b: Uint8Array): { dok: IdHex; druh: number } => ({ druh: b[1]!, dok: naHex(b.subarray(2, 18)) })

interface SchrankaNaServeri {
  readonly od: number
  readonly strany: Strana[]
  obaja: boolean
}

export class ServerVPamati {
  priestory = new Map<IdHex, PriestorNaServeri>()
  readonly zalohy = new Map<string, { identita: string; cas: number; data: Bajty }>()
  readonly schranky = new Map<IdHex, SchrankaNaServeri>()
  /** Všetky rámce, ktoré prešli sieťou, tak ako ich videl server. */
  readonly ramce: Ramec[] = []
  readonly spravy: { readonly kto: string; readonly priestor: IdHex; readonly m: SpravaKlienta }[] = []
  readonly #minuta = new Map<string, { od: number; pocet: number }>()
  /** Pred odoslaním môže server správu zmeniť alebo zahodiť. */
  upravSpravu: ((m: SpravaServera, p: PriestorNaServeri, komu: { readonly kto: string }) => SpravaServera | undefined) | undefined
  filter: Filter | undefined
  /** Zariadenia, ktoré nemajú sieť. */
  readonly offline = new Set<string>()
  /** Kvóta zmien každého priestoru v bajtoch; bez nej server prijme všetko. */
  kvota: number | undefined
  /** Zariadenia s pomalou sieťou; ako pomalou, hovorí `rychlost`. */
  readonly pomali = new Set<string>()
  /** Denný limit: do tohto času server neprijíma zmeny. */
  stopDo = 0
  /** Denný limit aj pre nové spojenia. */
  odmietaDo = 0
  plno = false
  /** Správy hlavného účtu (epocha, odovzdanie kľúčov) server do tohto času odmieta daným kódom. */
  riadenie: { readonly kod: 'preplnene' | 'plny' | 'bez_prava'; readonly do: number } | undefined
  limitZaMinutu: number = LIMITY.obalokZaMinutu
  ignorujPlatnostSchranky = false
  posunHodin = 0
  oneskorenie = 5
  /** Server doručuje upozornenia (0009 B6); inak sa správa ako starší. */
  dorucuje = false
  /** Prečo server správu s budíkmi odmietne; bez neho platia bežné pravidlá. */
  odmietniBudiky: ((m: Extract<SpravaKlienta, { typ: 'budiky' }>) => 'bez_prava' | 'plny' | 'nespravne' | undefined) | undefined
  /** Čo server odovzdal službám prehliadačov. */
  readonly dorucene: { readonly adresa: string; readonly kluc: Uint8Array; readonly kedy: number; readonly listok: string; readonly balik: Uint8Array }[] = []
  /** Odbery, ktoré služba už nepozná. */
  readonly zruseneAdresy = new Set<string>()
  /** Starší server, ktorý o predzvestiach nevie. */
  bezPredzvesti = false
  /** Server 0.3.0: zvonček nákupu pozná, zvonček pridelených pripomienok nie (0022). */
  bezPridelenych = false
  /** Priepustnosť spojenia v bajtoch za ms v každom smere; 0 = bez obmedzenia. */
  rychlost = 0
  readonly #otvorene = new Set<{ readonly kto: string; pretrhni(): void }>()
  pocetSpojeni = new Map<string, number>()

  teraz = (): number => Date.now() + this.posunHodin

  priestor(id: IdHex): PriestorNaServeri {
    let p = this.priestory.get(id)
    if (p === undefined) this.priestory.set(id, (p = new PriestorNaServeri(id, this)))
    return p
  }

  zaMinutu(kto: string, pocet: number): number | undefined {
    let o = this.#minuta.get(kto)
    if (o === undefined || o.od + 60_000 <= this.teraz()) o = { od: this.teraz(), pocet: 0 }
    if (o.pocet + pocet > this.limitZaMinutu) return o.od + 60_000
    o.pocet += pocet
    this.#minuta.set(kto, o)
    return undefined
  }

  /** Pretrhne všetky spojenia zariadenia (alebo všetkých). */
  pretrhni(kto?: string): void {
    for (const s of [...this.#otvorene]) if (kto === undefined || s.kto === kto) s.pretrhni()
  }
  jeSiet(kto: string): boolean {
    return !this.offline.has(kto)
  }
  vypni(kto: string): void {
    this.offline.add(kto)
    this.pretrhni(kto)
  }
  zapni(kto: string): void {
    this.offline.delete(kto)
  }

  /** Posunie hodiny servera a nechá zazvoniť budíky. */
  posunDni(dni: number): void {
    this.posunHodin += dni * 86_400_000
    for (const p of this.priestory.values()) p.budik()
  }

  soket(kto: string, url: string): Soket {
    const s: Soket & { otvorene: boolean } = {
      binaryType: 'arraybuffer',
      onopen: null,
      onmessage: null,
      onclose: null,
      onerror: null,
      otvorene: true,
      send: (d) => {
        if (s.otvorene) prenes('na_server', typeof d === 'string' ? d : Uint8Array.from(d))
      },
      close: () => zatvorKlient(1000),
    }
    // Čo klient poslal pred riadnym zatvorením, do schránky ešte dôjde a až potom jeho odchod, ako v skutočnom
    // spojení. Priestor je prísnejší: tam sa rozoslané stratí vždy, lebo klient s tým musí počítať.
    const schranka = new URL(url).pathname.split('/')[1] !== 's'
    let dobieha = false
    let naServeri: ((d: Bajty | string) => void) | undefined
    let odisiel: () => void = () => {}
    const zaznam = { kto, pretrhni: (): void => zatvorOdServera(1006) }
    const zatvorKlient = (kod: number): void => {
      if (!s.otvorene) return
      s.otvorene = false
      this.#otvorene.delete(zaznam)
      if (schranka && kod === 1000) {
        dobieha = true
        setTimeout(() => odisiel(), Math.max(0, poslednyCas - Date.now()) + 1)
      } else odisiel()
      setTimeout(() => s.onclose?.({ code: kod }), 0)
    }
    const zatvorOdServera = (kod: number): void => {
      if (!s.otvorene) return
      // Správy, ktoré už odišli, prídu skôr než koniec spojenia; pri výpadku (1006) sa stratia.
      if (kod === 1006) {
        s.otvorene = false
        this.#otvorene.delete(zaznam)
        odisiel()
        s.onclose?.({ code: kod })
      } else setTimeout(() => zatvorKlient(kod), this.oneskorenie + 1)
    }
    let poslednyCas = 0
    const volneOd: Record<Smer, number> = { na_server: 0, od_servera: 0 }
    const prenes = (smer: Smer, data: Bajty | string): void => {
      const r: Ramec = { smer, url, kto, data, cas: Date.now() }
      this.ramce.push(r)
      const v = this.filter?.(r) ?? { data: [data] }
      // Bez výslovného oneskorenia sa poradie zachová, ako v skutočnom spojení.
      let cas = v.oneskorenie === undefined ? Math.max(poslednyCas, Date.now() + this.oneskorenie) : Date.now() + v.oneskorenie
      if (this.rychlost > 0 && this.pomali.has(kto)) {
        // Smery sa navzájom nebrzdia; v jednom smere ide správa až po predošlej.
        volneOd[smer] = Math.max(volneOd[smer], Date.now()) + data.length / this.rychlost
        cas = volneOd[smer] + this.oneskorenie
      } else if (v.oneskorenie === undefined) poslednyCas = cas
      for (const d of v.data) {
        setTimeout(() => {
          if (smer === 'na_server') {
            if (s.otvorene || dobieha) naServeri?.(d)
          } else if (s.otvorene) {
            s.onmessage?.({ data: typeof d === 'string' ? d : d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) })
          }
        }, cas - Date.now())
      }
    }
    const strana: Strana = { posli: (d) => prenes('od_servera', d), zavri: zatvorOdServera }
    this.#otvorene.add(zaznam)
    this.pocetSpojeni.set(kto, (this.pocetSpojeni.get(kto) ?? 0) + 1)
    setTimeout(() => {
      if (!s.otvorene) return
      if (this.offline.has(kto)) return zatvorKlient(1006)
      s.onopen?.(undefined as never)
      const cesta = new URL(url).pathname.split('/')
      if (cesta[1] === 's') {
        if (this.odmietaDo > this.teraz()) {
          strana.posli(kodujSpravuServera({ typ: 'chyba', kod: 'preplnene', skus_po: this.odmietaDo }))
          strana.zavri(ZATVORENIE.chyba)
          return
        }
        const priestor = this.priestor(cesta[2]!)
        const p: Prihlasene = { ...strana, kto, nonce: nahodne(32) }
        naServeri = (d) => {
          if (d === PING) strana.posli(PONG)
          else if (typeof d !== 'string') priestor.prijmi(p, d)
        }
        odisiel = () => priestor.odisiel(p)
        priestor.pripoj(p)
      } else {
        ;[naServeri, odisiel] = this.#schranka(cesta[2]!, strana)
      }
    }, this.oneskorenie)
    return s
  }

  #schranka(id: IdHex, strana: Strana): [(d: Bajty | string) => void, () => void] {
    let x = this.schranky.get(id)
    if (x !== undefined && !this.ignorujPlatnostSchranky && x.od + CASY.schranka <= this.teraz()) {
      strana.zavri(SCHRANKA_ZATVORENIE.vyprsala)
      return [() => {}, () => {}]
    }
    if (x?.obaja) {
      strana.zavri(SCHRANKA_ZATVORENIE.obsadena)
      return [() => {}, () => {}]
    }
    if (x === undefined) this.schranky.set(id, (x = { od: this.teraz(), strany: [], obaja: false }))
    const schranka = x
    schranka.strany.push(strana)
    if (schranka.strany.length === 2) {
      schranka.obaja = true
      for (const s of schranka.strany) s.posli(SCHRANKA_RAMEC.pripojena)
    }
    const druha = (): Strana | undefined => schranka.strany.find((s) => s !== strana)
    return [
      (d) => {
        if (d === PING) return strana.posli(PONG)
        druha()?.posli(d)
      },
      () => {
        const i = schranka.strany.indexOf(strana)
        if (i >= 0) schranka.strany.splice(i, 1)
        schranka.strany[0]?.posli(SCHRANKA_RAMEC.odisla)
      },
    ]
  }

  fetch = async (kto: string, url: string, m?: { method?: string; body?: Uint8Array<ArrayBuffer> }): Promise<Pick<Response, 'ok' | 'status' | 'arrayBuffer'>> => {
    if (this.offline.has(kto)) throw new TypeError('sieť')
    const odpoved = (status: number, data: Uint8Array<ArrayBuffer> = new Uint8Array()) => ({
      ok: status >= 200 && status < 300,
      status,
      arrayBuffer: async () => data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
    })
    const id = new URL(url).pathname.split('/k/z:')[1]
    if (id === undefined) return odpoved(404)
    const je = this.zalohy.get(id)
    if (m?.method !== 'PUT') return je === undefined ? odpoved(STAV_ZALOHY.chyba) : je.data.length === 0 ? odpoved(STAV_ZALOHY.zrusena) : odpoved(200, je.data)
    this.ramce.push({ smer: 'na_server', url, kto, data: m.body!, cas: Date.now() })
    const p = dekodujPrepisZachrany(m.body!)
    if (!overPodpis(p.identitaPk, textZachranaPrepis(id, sha256(p.zaloha), p.cas), p.podpis)) return odpoved(403)
    if (je !== undefined && je.identita !== naHex(p.identitaPk)) return odpoved(403)
    if (je !== undefined && p.cas <= je.cas) return odpoved(409)
    this.zalohy.set(id, { identita: naHex(p.identitaPk), cas: p.cas, data: p.zaloha })
    return odpoved(204)
  }
}
