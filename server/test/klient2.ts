// SPDX-License-Identifier: AGPL-3.0-only
//
// Doplnok skúšobného klienta o ochranu 2 (0026). Krivky podpisuje WebCrypto z Node ako v `klient.ts`; ML-DSA tam
// ešte nie je, preto ju počíta knižnica, ktorú úradnými vektormi overuje test jadra.
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js'
import { randomBytes } from 'node:crypto'
import {
  type Bajty, type BalikKluca, type CisloOkruhu, kodujBalik, kodujKartu2, kodujOsvedcenie2, kodujZablokuj, kodujZaznam, kodujZmazPriestor, kodujZoznam,
  NULOVA_HLAVA, spoj, type SpravaKlienta, textAhoj, textBalika, textKarty2, textOsvedcenia2, textZablokuj, textZaloz, textZaznamu, textZmazPriestor,
  vstupOdtlackuIdentity, type ZaznamClenstva,
} from '@poznamkovnik/protokol'
import { b, type Kluc, type Rodina, sha, Spojenie, type Ucet, type Zariadenie } from './klient'

export class Kluc2 {
  readonly krivka: Kluc
  readonly pqPk: Bajty
  private readonly tajny: Uint8Array
  constructor(krivka: Kluc) {
    this.krivka = krivka
    const k = ml_dsa65.keygen(randomBytes(32))
    this.pqPk = b(k.publicKey)
    this.tajny = k.secretKey
  }
  podpis(text: Uint8Array): Bajty {
    return spoj(this.krivka.podpis(text), ml_dsa65.sign(text, this.tajny))
  }
}

/** Účet, ktorý už má kľúče 2; `iny` ukradne len krivku. */
export class Ucet2 {
  readonly kluc: Kluc2
  readonly odtlacok: Bajty
  readonly karta: Bajty
  readonly ucet: Ucet
  constructor(ucet: Ucet) {
    this.ucet = ucet
    this.kluc = new Kluc2(ucet.identita)
    const identita = { krivka: ucet.identita.pk, pq: this.kluc.pqPk }
    this.odtlacok = sha(vstupOdtlackuIdentity(identita))
    const k = { identita, ucetKxPk: b(randomBytes(32)), ucetKemPk: b(randomBytes(1184)), vydana: Date.now() }
    this.karta = kodujKartu2(k, this.kluc.podpis(textKarty2(k)))
  }
  zariadenie(z: Zariadenie = this.ucet.zariadenie()): Zariadenie2 {
    return new Zariadenie2(this, z)
  }
  vyrokZablokuj(zariadenie: string): Bajty {
    const v = { identitaPk: this.odtlacok, zariadenie, cas: Date.now(), ochrana: 2 as const }
    return kodujZablokuj(v, this.kluc.podpis(textZablokuj(v)))
  }
  vyrokZmaz(priestor: string): Bajty {
    const v = { priestor, cas: Date.now(), identitaPk: this.odtlacok, ochrana: 2 as const }
    return kodujZmazPriestor(v, this.kluc.podpis(textZmazPriestor(v)))
  }
  zaznam(r: Rodina, z: Pick<ZaznamClenstva, 'ukon' | 'clen' | 'rola' | 'karta'>): Bajty {
    const cely: ZaznamClenstva = {
      priestor: r.id, n: r.retaz.length, pred: r.retaz.length ? sha(r.retaz.at(-1)!) : NULOVA_HLAVA, podpisal: this.odtlacok, ochrana: 2, ...z,
    }
    return kodujZaznam(cely, this.kluc.podpis(textZaznamu(cely)))
  }
  povys(r: Rodina, clenovia: readonly Ucet2[]): Bajty {
    const karty = [...clenovia].sort((x, y) => (x.ucet.clen < y.ucet.clen ? -1 : 1)).map((c) => c.karta)
    return this.zaznam(r, { ukon: 'povys', clen: this.ucet.clen, karta: kodujZoznam(karty) })
  }
  balik(r: Rodina, okruh: CisloOkruhu, epocha: number, prijemca: Ucet2): Bajty {
    const n = r.retaz.length - 1
    const v: BalikKluca = { okruh, epocha, n, hlava: sha(r.retaz[n]!), vznik: n, odtlacokKluca: sha(randomBytes(32)), prijemca: prijemca.ucet.clen, podpisal: this.odtlacok, ochrana: 2 }
    return kodujBalik(v, this.kluc.podpis(textBalika(r.id, v)), b(randomBytes(1300)))
  }
}

export class Zariadenie2 {
  readonly kluc: Kluc2
  readonly osvedcenie: Bajty
  readonly z: Zariadenie
  readonly ucet: Ucet2
  constructor(ucet: Ucet2, z: Zariadenie) {
    this.ucet = ucet
    this.z = z
    this.kluc = new Kluc2(z.kluc)
    const o = {
      zarPodpisPk: z.kluc.pk, zarPodpisPqPk: this.kluc.pqPk, zarKxPk: b(randomBytes(32)), identitaPk: ucet.ucet.identita.pk,
      odtlacokIdentity: ucet.odtlacok, platforma: 'web' as const, vydane: Date.now(),
    }
    this.osvedcenie = kodujOsvedcenie2(o, ucet.kluc.podpis(textOsvedcenia2(o)))
  }
}

type Ahoj = Extract<SpravaKlienta, { typ: 'ahoj' }>
export const ahoj2 = (z: Zariadenie2, priestor: string, nonce: Uint8Array, zmena: Partial<Ahoj> = {}): SpravaKlienta =>
  ({ typ: 'ahoj', protokol: 2, aplikacia: '1.0.0', osvedcenie: z.osvedcenie, podpis: z.kluc.podpis(textAhoj(priestor, nonce, 2)), ...zmena })

export async function prihlas2(url: string, z: Zariadenie2, priestor: string, zmena?: (nonce: Uint8Array) => Partial<Ahoj>) {
  const s = await Spojenie.otvor(url, priestor)
  const vyzva = await s.cakaj('vyzva')
  s.posli(ahoj2(z, priestor, vyzva.nonce, zmena?.(vyzva.nonce)))
  return { s, vyzva, odpoved: await s.jednaZ(['vitaj', 'chyba', 'zaznamy']) }
}

export async function zaloz2(url: string, z: Zariadenie2, priestor: string, retaz: readonly Uint8Array[] = [], karta: Uint8Array = z.ucet.karta) {
  const s = await Spojenie.otvor(url, priestor)
  const vyzva = await s.cakaj('vyzva')
  const druh = retaz.length ? 'rodina' : 'sukromny'
  const podpis = z.kluc.podpis(textZaloz(priestor, vyzva.nonce, druh, karta, retaz.length ? sha(retaz.at(-1)!) : NULOVA_HLAVA, 2))
  s.posli({ typ: 'zaloz', protokol: 2, aplikacia: '1.0.0', druh, karta, osvedcenie: z.osvedcenie, podpis, zaznamy: retaz })
  return { s, vyzva, odpoved: await s.jednaZ(['vitaj', 'chyba']) }
}
