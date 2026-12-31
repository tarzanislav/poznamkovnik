// SPDX-License-Identifier: MPL-2.0
//
// Fotky v poznámkach (0017, 0001 §9) a receptoch (0021). V poznámke aj v recepte je len záznam o fotke. Čitateľná zmenšená fotka je vlastný malý dokument druhu
// `fotka` v tom istom priestore a okruhu, preto ju dostanú všetci, čo vidia poznámku, text na ňu nečaká a po jej
// odstránení sa miesto na serveri uvoľní. Originál ostáva zašifrovaný v zariadení, kde vznikol; jeho Id je odtlačok
// šifrotextu, takže keď server začne prijímať aj originály, formát dát sa nezmení.

import { type IdHex, naB64, spoj, textNaBajty, zB64 } from '@poznamkovnik/protokol'
import type { LoroDoc } from 'loro-crdt'
import { Chyba, esteNieJe } from '../chyby'
import { jeFotka, PODIEL_FOTIEK, REZIA_FOTKY, velkostFotky, volneNaServeri } from '../dokumenty/fotky'
import { DOKUMENT_FOTKY, zmazaneOd } from '../dokumenty/projekcie'
import { bezPrazdnych, cislo, cisloAleboNic, nastavPole, objekt, text, textAleboNic } from '../dokumenty/polia'
import type { SpravcaDokumentov } from '../dokumenty/spravca'
import type { Id, IdPrilohy, MiestoNaFotky, Priloha, Prilohy, Sledovane, Vlastnik } from '../rozhranie'
import { idDokumentu, prvych16 } from '../sifrovanie/kluce'
import { desifruj, DLZKA_NONCE, nahodne, sha256, sifruj } from '../sifrovanie/primitiva'
import { Hodnota } from '../sledovane'
import type { KvotaPriestoru, RiadokDokumentu } from '../ulozisko/databaza'
import { type KontextPriestoru, najdiDokument, overPisanie } from './kontext'

const NAJVACSIA = 1_000_000
const NAJVACSI_NAHLAD = 100_000
const AAD = textNaBajty('pn1-priloha-obsah')
const DEN = 86_400_000
/** Kým server kvótu nepovedal. */
const ZAKLADNA_KVOTA = 5_000_000

/** Vlastník, ktorému sa chýbajúca fotka doplní. Kde sa nižšie píše o poznámke, platí to rovnako o recepte. */
const maFotky = (druh: string): boolean => druh === 'poznamka' || druh === 'recept'

/** Typ rozhoduje, ako sa fotka otvorí alebo uloží; od iného člena sa neberie nič iné než obrázok. */
const typFotky = (h: unknown): string => (h === 'image/jpeg' ? h : 'image/webp')

interface Najdena {
  readonly priloha: Priloha
  readonly zaznam: Record<string, unknown>
  readonly riadok: RiadokDokumentu
}

export interface OkoliePriloh {
  readonly spravca: SpravcaDokumentov
  /** Aj priestor účtu, na ktorý sa práve prechádza. */
  kontext(priestor: IdHex): KontextPriestoru | undefined
  readonly mojeZariadenie: IdHex
  /** Kvóta podľa servera a čo z nej je obsadené; chýba, kým sa zariadenie nepripojilo. */
  kvota(priestor: IdHex): KvotaPriestoru | undefined
  /** Čaká dokument na miesto na serveri? Ostatní ho vtedy ešte nemajú. */
  bezMiesta(priestor: IdHex, dok: IdHex): boolean
  /** Prišli do dokumentu zmeny, ktoré ešte čakajú, napríklad kým človek dopíše? */
  cakaju(priestor: IdHex, dok: IdHex): boolean
}

export class PrilohyJadra implements Prilohy {
  readonly #tu = new Set<IdPrilohy>()
  readonly #info = new Map<string, { readonly id: IdPrilohy; readonly kde: Id | undefined; readonly h: Hodnota<Priloha | undefined> }>()
  /** Živé dokumenty s fotkami podľa poznámky a Id fotky. */
  readonly #fotky = new Map<string, RiadokDokumentu>()
  readonly #kluce = new Map<RiadokDokumentu, string>()
  /** Priestory, v ktorých sa mohlo stať niečo, po čom ostala fotka bez poznámky alebo poznámka bez fotky. */
  readonly #trebaZosuladit = new Set<IdHex>()
  /** Priestory, ktoré toto zariadenie od spustenia už raz zosúladilo celé. */
  readonly #zosuladene = new Set<IdHex>()
  /** Ku ktorej poznámke patrí originál; kým sa to od spustenia nezistilo, chýba. */
  readonly #patri = new Map<IdPrilohy, IdHex>()

  constructor(readonly o: OkoliePriloh) {}

  get spravca(): SpravcaDokumentov {
    return this.o.spravca
  }

  async nacitaj(): Promise<void> {
    for (const id of await this.spravca.db.citaj(['prilohy'], (t) => t.kluce('prilohy'))) this.#tu.add(String(id))
    for (const [priestor, m] of this.spravca.riadky) {
      this.#trebaZosuladit.add(priestor)
      for (const r of m.values()) if (jeFotka(r)) this.#zarad(r)
    }
  }

  async uloz(obsah: Blob, nahlad: Blob, vlastnik: Vlastnik, rozmery?: { readonly sirka: number; readonly vyska: number }): Promise<Priloha> {
    if (obsah.size > NAJVACSIA || nahlad.size > NAJVACSI_NAHLAD) throw new Chyba('plne', 'Fotka je priveľká')
    if (!maFotky(vlastnik.druh) && vlastnik.druh !== 'zoznam') throw esteNieJe('Fotky mimo poznámok, receptov a zoznamov')
    const k = this.o.kontext(vlastnik.priestor)
    if (k === undefined) throw new Chyba('nenajdene')
    const kam = najdiDokument(k, vlastnik.id, vlastnik.druh)
    overPisanie(k, kam.okruh)
    const kluc = nahodne(32)
    const nonce = nahodne(DLZKA_NONCE)
    const sifra = spoj(nonce, sifruj(kluc, nonce, new Uint8Array(await obsah.arrayBuffer()), AAD))
    const id = prvych16(sha256(sifra))
    const riadok = {
      id,
      priestor: k.id,
      dok: kam.dok,
      mime: obsah.type,
      obsah: sifra,
      nahlad: new Uint8Array(await nahlad.arrayBuffer()),
      nahladMime: nahlad.type,
    }
    // Najprv obsah, potom odkaz naň: po páde medzi nimi ostane nanajvýš nepoužitý riadok.
    await this.spravca.db.zapis(['prilohy'], (t) => t.uloz('prilohy', riadok))
    this.#tu.add(id)
    const zapis = this.spravca.pouzi(kam, (d) =>
      this.spravca.zmen(d, 'priloha', (doc) => {
        const posledna = Math.max(0, ...Object.values(objekt(doc.getMap('prilohy_info').toJSON())).map((z) => cislo(objekt(z)['pridane'])))
        const m = doc.getMap('prilohy_info').ensureMergeableMap(id)
        m.set('mime', obsah.type)
        m.set('bajty', obsah.size)
        if (rozmery !== undefined) {
          m.set('sirka', rozmery.sirka)
          m.set('vyska', rozmery.vyska)
        }
        m.set('kluc', naB64(kluc))
        m.set('nahrate', false)
        m.set('zariadenie', this.o.mojeZariadenie)
        // Za ostatnými, aj keď zariadenie, ktoré pridávalo pred ním, má hodiny popredu.
        m.set('pridane', Math.max(k.teraz(), posledna + 1))
        if (nahlad.size > 0) m.set('pre_vsetkych', true)
        if (vlastnik.druh === 'poznamka') doc.getMap('hlavicka').ensureMergeableMap('prilohy').set(id, true)
      }),
    )
    // Pri plnom zariadení by po každom pokuse ostala fotka, o ktorej nikto nevie.
    await zapis.catch(async (e: unknown) => {
      await this.#zabudniOriginal(id).catch(() => {})
      throw e
    })
    // Fotka v poznámke už je. Keď na ňu nie je miesto, ostane v tomto zariadení a po uvoľnení miesta odíde sama (`zosulad`).
    if (nahlad.size > 0 && this.miesto(k.id).volne >= nahlad.size) {
      await this.#vytvorFotku(k, kam, id, riadok.nahlad, nahlad.type).catch((e: unknown) => {
        if (!(e instanceof Chyba && e.kod === 'plne')) throw e
      })
    }
    // Medzitým ju mohol niekto z poznámky odstrániť.
    return this.#najdi(id, kam.dok)?.priloha ?? { id, mime: obsah.type, bajty: obsah.size, nahrate: false, originalTu: false, zdielana: false, preVsetkych: false }
  }

  async zdielaj(id: IdPrilohy, nahlad: Blob, kde?: Id): Promise<void> {
    if (nahlad.size > NAJVACSI_NAHLAD || nahlad.size === 0) throw new Chyba('neplatne', 'Fotka je priveľká')
    const { riadok } = this.#musiByt(id, kde)
    const k = this.o.kontext(riadok.priestor)
    if (k === undefined) throw new Chyba('nenajdene')
    overPisanie(k, riadok.okruh)
    if (this.#fotky.has(klucFotky(riadok, id))) return
    if (this.miesto(k.id).volne < nahlad.size) throw new Chyba('plne', 'Miesto na fotky je plné')
    const data = new Uint8Array(await nahlad.arrayBuffer())
    await this.spravca.db.zapis(['prilohy'], async (t) => {
      const r = await t.daj('prilohy', id)
      if (r !== undefined) t.uloz('prilohy', { ...r, nahlad: data, nahladMime: nahlad.type })
    })
    await this.#zmenZaznam(riadok, (doc) => doc.getMap('prilohy_info').ensureMergeableMap(id).set('pre_vsetkych', true))
    await this.#vytvorFotku(k, riadok, id, data, nahlad.type)
  }

  miesto(priestor: IdHex): MiestoNaFotky {
    const kvota = this.o.kvota(priestor)
    const najviac = (kvota?.zmeny_max ?? ZAKLADNA_KVOTA) * PODIEL_FOTIEK
    let [pocet, pouzite, neposlane] = [0, 0, 0]
    for (const r of this.spravca.riadky.get(priestor)?.values() ?? []) {
      // Aj odstránená fotka zaberá miesto, kým ju server po 30 dňoch nezmaže.
      if (!jeFotka(r) || r.zmazaneTrvalo || r.hlavicka === undefined || (r.odoslane === undefined && zmazaneOd(r.hlavicka) !== undefined)) continue
      pouzite += velkostFotky(r)
      if (r.odoslane === undefined) neposlane += velkostFotky(r)
      if (zmazaneOd(r.hlavicka) === undefined) pocet++
    }
    const podlaServera = kvota === undefined ? Infinity : volneNaServeri(kvota) - neposlane
    return { pocet, pouzite, najviac, volne: Math.max(0, Math.min(najviac - pouzite, podlaServera) - REZIA_FOTKY) }
  }

  // ───────── Dokumenty s fotkami ─────────

  /**
   * Id je odvodené z poznámky a fotky, takže dve zariadenia, ktoré ju doplnia naraz, založia ten istý dokument. Keď je
   * dokument s tým Id odstránený, použije sa ďalšie vydanie (0001 §3 zásada 6).
   */
  async #vytvorFotku(k: KontextPriestoru, kam: Pick<RiadokDokumentu, 'dok' | 'okruh'>, id: IdPrilohy, data: Uint8Array, mime: string): Promise<void> {
    if (this.#fotky.has(`${k.id}|${kam.dok}|${id}`)) return
    const semienko = k.semienko(kam.okruh)
    if (semienko === undefined) throw new Chyba('bez_prava')
    let dok = ''
    for (let vydanie = 0; ; vydanie++) {
      dok = idDokumentu(semienko, DOKUMENT_FOTKY, `${kam.dok}|${id}`, vydanie)
      const r = this.spravca.riadok(k.id, dok)
      if (r === undefined || (!r.zmazaneTrvalo && r.nahrobok?.druh !== 3 && zmazaneOd(r.hlavicka) === undefined)) break
    }
    await this.spravca.pouzi({ priestor: k.id, dok, okruh: kam.okruh, druh: DOKUMENT_FOTKY }, (d) =>
      this.spravca.zmen(d, 'fotka', (doc) => {
        const h = doc.getMap('hlavicka')
        if (h.get('priloha') !== undefined) return
        h.set('poznamka', kam.dok)
        h.set('priloha', id)
        h.set('mime', typFotky(mime))
        h.set('bajty', data.length)
        h.set('vytvorene', k.teraz())
        h.set('vytvoril', k.ja)
        h.set('zariadenie', this.o.mojeZariadenie)
        doc.getMap('obrazok').set('data', data)
      }),
    )
  }

  #jeUOstatnych(r: RiadokDokumentu | undefined): boolean {
    return r !== undefined && !this.o.bezMiesta(r.priestor, r.dok)
  }

  /** Zmenilo sa, ktoré fotky na serveri nemajú miesto. */
  obnovVsetky(): void {
    for (const id of new Set([...this.#info.values()].map((i) => i.id))) this.#obnovInfo(id)
  }

  async #obrazok(r: RiadokDokumentu): Promise<{ readonly data: Uint8Array; readonly mime: string } | undefined> {
    if (r.zmazaneTrvalo) return undefined
    const data = await this.spravca.pouzi({ priestor: r.priestor, dok: r.dok, okruh: r.okruh, druh: r.druh }, (d) => d.doc.getMap('obrazok').get('data'))
    return data instanceof Uint8Array && data.length > 0 ? { data, mime: typFotky(objekt(r.hlavicka)['mime']) } : undefined
  }

  /**
   * Obrázok do poznámky, ktorej fotka chýba: z inej poznámky s tou istou fotkou (aj z fotky v koši, kým ju server
   * nezmaže), alebo z toho, čo si odložilo zariadenie, kde vznikla. Len pre fotku, ktorá má ísť aj ostatným.
   */
  async #najdiObrazok(id: IdPrilohy): Promise<{ readonly data: Uint8Array; readonly mime: string } | undefined> {
    const rovnake = [...this.spravca.riadky.values()].flatMap((m) => [...m.values()].filter((r) => jeFotka(r) && !r.zmazaneTrvalo && objekt(r.hlavicka)['priloha'] === id))
    for (const r of rovnake) {
      const o = await this.#obrazok(r).catch(() => undefined)
      if (o !== undefined) return o
    }
    if (!this.#tu.has(id)) return undefined
    const r = await this.spravca.db.citaj(['prilohy'], (t) => t.daj('prilohy', id))
    return r === undefined || r.nahlad.length === 0 ? undefined : { data: r.nahlad, mime: typFotky(r.nahladMime) }
  }

  async #zahodFotku(r: RiadokDokumentu): Promise<void> {
    await this.spravca.pouzi({ priestor: r.priestor, dok: r.dok, okruh: r.okruh, druh: r.druh }, (d) =>
      this.spravca.zmen(d, 'fotka', (doc) => doc.getMap('hlavicka').set('zmazane', this.spravca.teraz())),
    )
  }

  #zarad(r: RiadokDokumentu): void {
    const bol = this.#kluce.get(r)
    const { poznamka, priloha } = objekt(r.hlavicka)
    const zije = !r.zmazaneTrvalo && r.hlavicka !== undefined && zmazaneOd(r.hlavicka) === undefined
    const ma = zije && typeof poznamka === 'string' && typeof priloha === 'string' ? `${r.priestor}|${poznamka}|${priloha}` : undefined
    if (bol === ma) return
    this.#kluce.delete(r)
    if (bol !== undefined && this.#fotky.get(bol) === r) {
      // Dve zariadenia mohli tú istú fotku doplniť pod rôznymi vydaniami; platí tá, ktorá ostala.
      const ina = [...this.#kluce].find(([, k]) => k === bol)?.[0]
      if (ina === undefined) this.#fotky.delete(bol)
      else this.#fotky.set(bol, ina)
    }
    if (ma !== undefined) {
      this.#kluce.set(r, ma)
      if (!this.#fotky.has(ma)) this.#fotky.set(ma, r)
    }
    this.#obnovInfo((bol ?? ma)!.split('|')[2]!)
  }

  /** Dokument fotky pre poznámku, inak ten istý obrázok pri inej (presunutej) poznámke. */
  #fotka(id: IdPrilohy, n: Najdena | undefined): RiadokDokumentu | undefined {
    const presne = n === undefined ? undefined : this.#fotky.get(klucFotky(n.riadok, id))
    if (presne !== undefined) return presne
    for (const [kluc, r] of this.#fotky) if (kluc.endsWith(`|${id}`)) return r
    return undefined
  }

  // ───────── Zosúladenie ─────────

  /**
   * Volá sa, keď je rad priestoru dočítaný. Fotka, ktorú z poznámky odstránila staršia verzia aplikácie, alebo jej
   * poznámku server zmazal natrvalo, ide do koša, inak by zaberala miesto navždy. A naopak: poznámke, ktorá sa
   * skopírovala bez fotky (staršou verziou, alebo skôr, než fotka prišla), sa doplní.
   *
   * Aby to neurobili všetky zariadenia rodiny naraz, hneď koná len to, kde fotka vznikla; ostatné až po ďalšom
   * spustení. Keď sa predsa stretnú, vznikne ten istý dokument. Fotka poznámky v koši sa nemaže: poznámku môže
   * obnoviť aj staršia verzia, ktorá o fotkách nevie.
   *
   * Originály sú len v tomto zariadení, preto sa oň stará samo (`#uprac`).
   */
  async zosulad(priestor: IdHex): Promise<void> {
    const k = this.o.kontext(priestor)
    if (k === undefined || !this.#trebaZosuladit.delete(priestor)) return
    const vsetko = k.druh === 'sukromny' || !this.#zosuladene.has(priestor)
    this.#zosuladene.add(priestor)
    const konam = (zariadenie: unknown): boolean => vsetko || zariadenie === this.o.mojeZariadenie
    await this.#uprac(priestor)
    await this.#odstranZKopii(k, konam)
    for (const [kluc, r] of [...this.#fotky]) {
      const [kde, poznamka, id] = kluc.split('|') as [IdHex, IdHex, IdPrilohy]
      const { zariadenie, vytvorene } = objekt(r.hlavicka)
      if (kde !== priestor || !k.smiemPisat(r.okruh) || !konam(zariadenie)) continue
      const vlastnik = this.spravca.riadok(priestor, poznamka)
      if (vlastnik !== undefined && !vlastnik.zmazaneTrvalo && vlastnik.hlavicka === undefined) continue
      const zaznam = objekt(objekt(vlastnik?.hlavicka)['prilohy_info'])[id]
      // Poznámka o fotke nevie: zariadenie skončilo skôr, než ju do nej zapísalo. Hneď to vie len ono, inde môže byť
      // zápis ešte na ceste. Keby predsa prišiel, fotka sa z koša doplní nižšie.
      // Kým človek do poznámky píše, zápis môže čakať aj v tomto zariadení.
      const osirela = zaznam === undefined && !this.o.cakaju(priestor, poznamka) && (zariadenie === this.o.mojeZariadenie || k.teraz() - cislo(vytvorene) > DEN)
      if (vlastnik?.zmazaneTrvalo || objekt(zaznam)['zmazane'] !== undefined || osirela) await this.#zahodFotku(r).catch(() => {})
    }
    for (const r of [...(this.spravca.riadky.get(priestor)?.values() ?? [])]) {
      if (!maFotky(r.druh) || r.zmazaneTrvalo || !k.smiemPisat(r.okruh)) continue
      for (const [id, z] of Object.entries(objekt(objekt(r.hlavicka)['prilohy_info']))) {
        if (objekt(z)['zmazane'] !== undefined || !konam(objekt(z)['zariadenie']) || this.#fotky.has(klucFotky(r, id))) continue
        // Fotka spred 0.2.0 sa sama nepošle nikdy, ani keď je pri inej poznámke, ktorú vidia iní ľudia. Poznámke v koši
        // sa však doplní: niekto si ju mohol presunúť k sebe skôr, než fotka prišla, a inde by ju nenašiel.
        if (objekt(z)['pre_vsetkych'] !== true) continue
        const o = await this.#najdiObrazok(id).catch(() => undefined)
        if (o !== undefined && this.miesto(priestor).volne >= o.data.length) await this.#vytvorFotku(k, r, id, o.data, o.mime).catch(() => {})
      }
    }
  }

  /** Záznamy o fotkách v dokumentoch, ktoré vyhovujú; aj o odstránených. */
  *#zaznamy(priestor: IdHex, ktory: (r: RiadokDokumentu) => boolean): Generator<readonly [RiadokDokumentu, IdPrilohy, Record<string, unknown>]> {
    for (const r of [...(this.spravca.riadky.get(priestor)?.values() ?? [])]) {
      if (r.zmazaneTrvalo || jeFotka(r) || !ktory(r)) continue
      for (const [id, z] of Object.entries(objekt(objekt(r.hlavicka)['prilohy_info']))) yield [r, id, objekt(z)]
    }
  }

  /**
   * Originál odstránenej fotky zo zariadenia zmizne, aj keď ju odstránil niekto iný. A keď poznámku presunulo iné
   * zariadenie, patrí originál živej kópii, inak tej, ktorá ostane v koši najdlhšie: s pôvodnou by sa po 30 dňoch
   * zmazal natrvalo.
   */
  async #uprac(priestor: IdHex): Promise<void> {
    for (const [r, id, z] of this.#zaznamy(priestor, () => this.#tu.size > 0)) {
      if (!this.#tu.has(id) || (z['zmazane'] === undefined && zmazaneOd(r.hlavicka) === undefined)) continue
      const maju = this.#vsetky(id).map((n) => n.riadok)
      if (maju.length === 0) await this.#zabudniOriginal(id).catch(() => {})
      else {
        const doKedy = (x: RiadokDokumentu): number => zmazaneOd(x.hlavicka) ?? Infinity
        const komu = maju.reduce((a, b) => (doKedy(b) > doKedy(a) ? b : a))
        if (this.#patri.get(id) !== komu.dok) await this.#prepis(id, komu).catch(() => {})
      }
    }
  }

  /** Jeden fotku odstránil, druhý poznámku skôr, než sa to dozvedel, presunul: fotka má zmiznúť aj z jeho kópie. */
  async #odstranZKopii(k: KontextPriestoru, konam: (zariadenie: unknown) => boolean): Promise<void> {
    for (const [r, id, z] of this.#zaznamy(k.id, (x) => zmazaneOd(x.hlavicka) !== undefined)) {
      const kam = textAleboNic(objekt(objekt(r.hlavicka)['presunute_do'])['dok'])
      if (kam === undefined || z['zmazane'] === undefined || !konam(z['zariadenie'])) continue
      const kopia = this.#najdi(id, kam)?.riadok
      if (kopia !== undefined && this.o.kontext(kopia.priestor)?.smiemPisat(kopia.okruh) === true) await this.zmaz(id, kam).catch(() => {})
    }
  }

  async #zabudniOriginal(id: IdPrilohy): Promise<void> {
    await this.spravca.db.zapis(['prilohy'], (t) => t.zmaz('prilohy', id))
    this.#tu.delete(id)
    this.#patri.delete(id)
  }

  // ───────── Čítanie ─────────

  /** Len v poznámke `kde`; bez nej má prednosť poznámka, ktorá nie je v koši: po presune je tá istá fotka pri oboch. */
  #vsetky(id: IdPrilohy, kde?: Id): Najdena[] {
    const von: Najdena[] = []
    for (const m of this.spravca.riadky.values()) {
      for (const riadok of m.values()) {
        if (riadok.zmazaneTrvalo || jeFotka(riadok) || (kde !== undefined && riadok.dok !== kde)) continue
        const info = objekt(objekt(riadok.hlavicka)['prilohy_info'])
        if (!Object.hasOwn(info, id)) continue
        const z = objekt(info[id])
        if (z['zmazane'] !== undefined) continue
        const priloha: Priloha = bezPrazdnych({
          id,
          mime: text(z['mime'], 'image/webp'),
          sirka: cisloAleboNic(z['sirka']),
          vyska: cisloAleboNic(z['vyska']),
          bajty: cislo(z['bajty']),
          nahrate: z['nahrate'] === true,
          originalTu: this.#tu.has(id),
          zdielana: this.#jeUOstatnych(this.#fotky.get(klucFotky(riadok, id))),
          preVsetkych: z['pre_vsetkych'] === true,
          otocenie: otocenie(z['otocenie']) || undefined,
          zariadenie: textAleboNic(z['zariadenie']),
        })
        von.push({ priloha, zaznam: z, riadok })
      }
    }
    const poradie = (n: Najdena): number => (zmazaneOd(n.riadok.hlavicka) === undefined ? 0 : 1)
    return von.length < 2 ? von : von.sort((a, b) => poradie(a) - poradie(b))
  }
  #najdi(id: IdPrilohy, kde?: Id): Najdena | undefined {
    return this.#vsetky(id, kde)[0]
  }
  #musiByt(id: IdPrilohy, kde?: Id): Najdena {
    const n = this.#najdi(id, kde)
    if (n === undefined) throw new Chyba('nenajdene')
    return n
  }

  info(id: IdPrilohy, kde?: Id): Sledovane<Priloha | undefined> {
    const kluc = `${id}|${kde ?? ''}`
    let i = this.#info.get(kluc)
    if (i === undefined) {
      i = { id, kde, h: new Hodnota<Priloha | undefined>(this.#najdi(id, kde)?.priloha, true) }
      this.#info.set(kluc, i)
    }
    return i.h
  }

  #obnovInfo(id: IdPrilohy): void {
    for (const i of this.#info.values()) {
      if (i.id !== id) continue
      const nova = this.#najdi(id, i.kde)?.priloha
      if (JSON.stringify(nova) !== JSON.stringify(i.h.nahliadni())) i.h.nastav(nova)
    }
  }

  zmenaRiadku(r: RiadokDokumentu): void {
    const maju = objekt(objekt(r.hlavicka)['prilohy_info'])
    // Poznámka, ktorej fotka chýba, aj pôvodná k presunutej kópii môžu byť v inom priestore než táto.
    if (jeFotka(r) || r.zmazaneTrvalo || Object.keys(maju).length > 0) for (const priestor of this.spravca.riadky.keys()) this.#trebaZosuladit.add(priestor)
    if (jeFotka(r)) return this.#zarad(r)
    if (this.#info.size === 0) return
    for (const id of new Set([...this.#info.values()].map((i) => i.id))) if (Object.hasOwn(maju, id) || r.zmazaneTrvalo) this.#obnovInfo(id)
  }

  /** Priestor zo zariadenia zmizol aj s dokumentmi. */
  zabudniPriestor(priestor: IdHex): void {
    this.#trebaZosuladit.delete(priestor)
    for (const [r] of [...this.#kluce]) if (r.priestor === priestor) this.#kluce.delete(r)
    for (const kluc of [...this.#fotky.keys()]) if (kluc.startsWith(`${priestor}|`)) this.#fotky.delete(kluc)
  }

  async nahlad(id: IdPrilohy, kde?: Id): Promise<Blob | undefined> {
    const f = this.#fotka(id, this.#najdi(id, kde))
    const o = f === undefined ? undefined : await this.#obrazok(f).catch(() => undefined)
    if (o !== undefined) return new Blob([Uint8Array.from(o.data)], { type: o.mime })
    const r = await this.spravca.db.citaj(['prilohy'], (t) => t.daj('prilohy', id))
    return r === undefined || r.nahlad.length === 0 ? undefined : new Blob([Uint8Array.from(r.nahlad)], { type: r.nahladMime })
  }

  async obsah(id: IdPrilohy): Promise<Blob | undefined> {
    const kluc = textAleboNic(this.#najdi(id)?.zaznam['kluc'])
    const r = await this.spravca.db.citaj(['prilohy'], (t) => t.daj('prilohy', id))
    if (r === undefined || kluc === undefined) return undefined
    const bajty = desifruj(zB64(kluc, 32), r.obsah.subarray(0, DLZKA_NONCE), r.obsah.subarray(DLZKA_NONCE), AAD)
    return new Blob([bajty], { type: r.mime })
  }

  // ───────── Zmeny ─────────

  async otoc(id: IdPrilohy, kde?: Id): Promise<void> {
    await this.#zmenZaznam(this.#musiByt(id, kde).riadok, (doc) => {
      const m = doc.getMap('prilohy_info').ensureMergeableMap(id)
      nastavPole(m, 'otocenie', (otocenie(m.get('otocenie')) + 90) % 360 || undefined)
    })
  }

  async #zmenZaznam({ priestor, dok, okruh, druh }: RiadokDokumentu, f: (doc: LoroDoc) => void): Promise<void> {
    const k = this.o.kontext(priestor)
    if (k === undefined) throw new Chyba('nenajdene')
    overPisanie(k, okruh)
    await this.spravca.pouzi({ priestor, dok, okruh, druh }, (d) => this.spravca.zmen(d, 'priloha', f))
  }

  async zmaz(id: IdPrilohy, kde?: Id): Promise<void> {
    const n = this.#najdi(id, kde)
    if (n === undefined) return
    const fotka = this.#fotky.get(klucFotky(n.riadok, id))
    await this.#zmenZaznam(n.riadok, (doc) => {
      const m = doc.getMap('prilohy_info').ensureMergeableMap(id)
      m.set('zmazane', this.spravca.teraz())
      if (m.get('kluc') !== undefined) m.delete('kluc')
      if (n.riadok.druh === 'poznamka') doc.getMap('hlavicka').ensureMergeableMap('prilohy').set(id, false)
    })
    if (fotka !== undefined) await this.#zahodFotku(fotka)
    // Tú istú fotku môže mať ešte pôvodná poznámka v koši; originál potom patrí jej.
    const [ina] = this.#vsetky(id)
    if (ina !== undefined) await this.#prepis(id, ina.riadok)
    else await this.#zabudniOriginal(id)
    this.#obnovInfo(id)
  }

  async #prepis(id: IdPrilohy, { priestor, dok }: RiadokDokumentu): Promise<void> {
    await this.spravca.db.zapis(['prilohy'], async (t) => {
      const r = await t.daj('prilohy', id)
      if (r !== undefined && (r.priestor !== priestor || r.dok !== dok)) t.uloz('prilohy', { ...r, priestor, dok })
    })
    this.#patri.set(id, dok)
  }

  /** Dokument sa skopíroval inam: originály patria kópii, aby ich zmazanie pôvodného nezobralo, a fotky idú s ňou. */
  async presunDo(priestor: IdHex, dok: IdHex, cielPriestor: IdHex, cielDok: IdHex): Promise<void> {
    await this.spravca.db.zapis(['prilohy'], async (t) => {
      for (const r of await t.prilohyDokumentu(priestor, dok)) {
        t.uloz('prilohy', { ...r, priestor: cielPriestor, dok: cielDok })
        this.#patri.delete(r.id)
      }
    })
    const ciel = this.spravca.riadok(cielPriestor, cielDok)
    const k = this.o.kontext(cielPriestor)
    if (ciel === undefined || k === undefined) return
    // Miesto sa tu neráta: kto poznámku presunul, nesmie o fotku prísť. Čo sa na server nezmestí, počká v zariadení.
    for (const [kluc, r] of [...this.#fotky]) {
      if (!kluc.startsWith(`${priestor}|${dok}|`)) continue
      const id = kluc.split('|')[2]!
      const zaznam = objekt(objekt(ciel.hlavicka)['prilohy_info'])[id]
      // Fotka, ktorá do pôvodnej poznámky pribudla až po skopírovaní, by v kópii nemala komu patriť.
      if (zaznam === undefined || objekt(zaznam)['zmazane'] !== undefined) continue
      const o = await this.#obrazok(r)
      if (o !== undefined) await this.#vytvorFotku(k, ciel, id, o.data, o.mime)
    }
  }
}

const klucFotky = (r: Pick<RiadokDokumentu, 'priestor' | 'dok'>, id: IdPrilohy): string => `${r.priestor}|${r.dok}|${id}`
const otocenie = (h: unknown): 0 | 90 | 180 | 270 => (h === 90 || h === 180 || h === 270 ? h : 0)
