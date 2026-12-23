// SPDX-License-Identifier: MPL-2.0
//
// Fotky (0001 §9, 0004 bod 5). V prvej verzii originál aj náhľad ostávajú len v zariadení, kde
// vznikli; do dokumentu ide len záznam s kľúčom. Originál je uložený už zašifrovaný a jeho Id je
// odtlačok šifrotextu, takže keď server začne prílohy prijímať, formát dát sa nezmení.

import { type IdHex, naB64, spoj, textNaBajty, zB64 } from '@poznamkovnik/protokol'
import type { LoroDoc } from 'loro-crdt'
import { Chyba, esteNieJe } from '../chyby'
import { bezPrazdnych, cislo, cisloAleboNic, objekt, text, textAleboNic } from '../dokumenty/polia'
import type { SpravcaDokumentov } from '../dokumenty/spravca'
import type { IdPrilohy, Priloha, Prilohy, Sledovane, Vlastnik } from '../rozhranie'
import { prvych16 } from '../sifrovanie/kluce'
import { desifruj, DLZKA_NONCE, nahodne, sha256, sifruj } from '../sifrovanie/primitiva'
import { Hodnota } from '../sledovane'
import type { RiadokDokumentu } from '../ulozisko/databaza'
import { type KontextPriestoru, najdiDokument, overPisanie } from './kontext'

const NAJVACSIA = 1_000_000
const NAJVACSI_NAHLAD = 100_000
const AAD = textNaBajty('pn1-priloha-obsah')

export class PrilohyJadra implements Prilohy {
  readonly #tu = new Set<IdPrilohy>()
  readonly #info = new Map<IdPrilohy, Hodnota<Priloha | undefined>>()

  constructor(
    readonly spravca: SpravcaDokumentov,
    readonly kontext: (priestor: IdHex) => KontextPriestoru | undefined,
    readonly mojeZariadenie: IdHex,
  ) {}

  async nacitaj(): Promise<void> {
    for (const id of await this.spravca.db.citaj(['prilohy'], (t) => t.kluce('prilohy'))) this.#tu.add(String(id))
  }

  async uloz(obsah: Blob, nahlad: Blob, vlastnik: Vlastnik, rozmery?: { readonly sirka: number; readonly vyska: number }): Promise<Priloha> {
    if (obsah.size > NAJVACSIA || nahlad.size > NAJVACSI_NAHLAD) throw new Chyba('plne', 'Fotka je priveľká')
    if (vlastnik.druh !== 'poznamka' && vlastnik.druh !== 'zoznam') throw esteNieJe('Fotky mimo poznámok a zoznamov')
    const k = this.kontext(vlastnik.priestor)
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
    await this.spravca.pouzi(kam, (d) =>
      this.spravca.zmen(d, 'priloha', (doc) => {
        const m = doc.getMap('prilohy_info').ensureMergeableMap(id)
        m.set('mime', obsah.type)
        m.set('bajty', obsah.size)
        if (rozmery !== undefined) {
          m.set('sirka', rozmery.sirka)
          m.set('vyska', rozmery.vyska)
        }
        m.set('kluc', naB64(kluc))
        m.set('nahrate', false)
        m.set('zariadenie', this.mojeZariadenie)
        if (vlastnik.druh === 'poznamka') doc.getMap('hlavicka').ensureMergeableMap('prilohy').set(id, true)
      }),
    )
    return this.#najdi(id)!.priloha
  }

  #najdi(id: IdPrilohy): { readonly priloha: Priloha; readonly zaznam: Record<string, unknown>; readonly riadok: RiadokDokumentu } | undefined {
    for (const m of this.spravca.riadky.values()) {
      for (const riadok of m.values()) {
        if (riadok.zmazaneTrvalo) continue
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
          zariadenie: textAleboNic(z['zariadenie']),
        })
        return { priloha, zaznam: z, riadok }
      }
    }
    return undefined
  }

  info(id: IdPrilohy): Sledovane<Priloha | undefined> {
    let h = this.#info.get(id)
    if (h === undefined) {
      h = new Hodnota<Priloha | undefined>(this.#najdi(id)?.priloha, true)
      this.#info.set(id, h)
    }
    return h
  }

  zmenaRiadku(r: RiadokDokumentu): void {
    if (this.#info.size === 0) return
    const maju = objekt(objekt(r.hlavicka)['prilohy_info'])
    for (const [id, h] of this.#info) if (h.nahliadni() !== undefined || Object.hasOwn(maju, id)) h.nastav(this.#najdi(id)?.priloha)
  }

  async nahlad(id: IdPrilohy): Promise<Blob | undefined> {
    const r = await this.spravca.db.citaj(['prilohy'], (t) => t.daj('prilohy', id))
    return r === undefined ? undefined : new Blob([Uint8Array.from(r.nahlad)], { type: r.nahladMime })
  }

  async obsah(id: IdPrilohy): Promise<Blob | undefined> {
    const kluc = textAleboNic(this.#najdi(id)?.zaznam['kluc'])
    const r = await this.spravca.db.citaj(['prilohy'], (t) => t.daj('prilohy', id))
    if (r === undefined || kluc === undefined) return undefined
    const bajty = desifruj(zB64(kluc, 32), r.obsah.subarray(0, DLZKA_NONCE), r.obsah.subarray(DLZKA_NONCE), AAD)
    return new Blob([bajty], { type: r.mime })
  }

  async zmaz(id: IdPrilohy): Promise<void> {
    const n = this.#najdi(id)
    if (n === undefined) return
    const { priestor, dok, okruh, druh } = n.riadok
    const k = this.kontext(priestor)
    if (k === undefined) throw new Chyba('nenajdene')
    overPisanie(k, okruh)
    await this.spravca.pouzi({ priestor, dok, okruh, druh }, (d) =>
      this.spravca.zmen(d, 'priloha', (doc: LoroDoc) => {
        const m = doc.getMap('prilohy_info').ensureMergeableMap(id)
        m.set('zmazane', k.teraz())
        if (m.get('kluc') !== undefined) m.delete('kluc')
        if (druh === 'poznamka') doc.getMap('hlavicka').ensureMergeableMap('prilohy').set(id, false)
      }),
    )
    this.#tu.delete(id)
    await this.spravca.db.zapis(['prilohy'], (t) => t.zmaz('prilohy', id))
    this.#info.get(id)?.nastav(undefined)
  }

  /** Dokument sa skopíroval inam: originály patria kópii, aby ich zmazanie pôvodného nezobralo. */
  async presunDo(priestor: IdHex, dok: IdHex, cielPriestor: IdHex, cielDok: IdHex): Promise<void> {
    await this.spravca.db.zapis(['prilohy'], async (t) => {
      for (const r of await t.prilohyDokumentu(priestor, dok)) t.uloz('prilohy', { ...r, priestor: cielPriestor, dok: cielDok })
    })
  }
}
