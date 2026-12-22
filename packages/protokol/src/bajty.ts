// SPDX-License-Identifier: MPL-2.0
import { poskodene, velke } from './chyba'

/** Bajty nad obyčajným `ArrayBuffer` – taký tvar žiada WebCrypto aj `WebSocket.send`. */
export type Bajty = Uint8Array<ArrayBuffer>

const kodovac = new TextEncoder()
const dekodovac = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })

export const textNaBajty = (text: string): Bajty => kodovac.encode(text) as Bajty

export function bajtyNaText(bajty: Uint8Array): string {
  try {
    return dekodovac.decode(bajty)
  } catch {
    throw poskodene('text nie je UTF-8')
  }
}

export function spoj(...casti: readonly Uint8Array[]): Bajty {
  let dlzka = 0
  for (const c of casti) dlzka += c.length
  const von = new Uint8Array(dlzka)
  let i = 0
  for (const c of casti) {
    von.set(c, i)
    i += c.length
  }
  return von
}

/** Porovnanie verejných hodnôt (odtlačky, Id). Na tajomstvá ho nepoužívaj, nie je v stálom čase. */
export function rovnakeBajty(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}

const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'))

export function naHex(bajty: Uint8Array): string {
  let von = ''
  for (let i = 0; i < bajty.length; i++) von += HEX[bajty[i]!]
  return von
}

/** Prijíma len malé písmená, aby každý údaj mal jediný zápis. */
export function zHex(text: string, dlzka?: number): Bajty {
  if (text.length % 2 !== 0 || !/^[0-9a-f]*$/.test(text)) throw poskodene('nesprávny zápis hex')
  if (dlzka !== undefined && text.length !== dlzka * 2) throw poskodene('nesprávna dĺžka hex')
  const von = new Uint8Array(text.length / 2)
  for (let i = 0; i < von.length; i++) von[i] = Number.parseInt(text.slice(i * 2, i * 2 + 2), 16)
  return von
}

const ABECEDA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
const HODNOTY = new Map([...ABECEDA].map((z, i) => [z, i]))

/** Base64url bez vypchávky. */
export function naB64(bajty: Uint8Array): string {
  let von = ''
  for (let i = 0; i < bajty.length; i += 3) {
    const zvysok = bajty.length - i
    const n = (bajty[i]! << 16) | ((bajty[i + 1] ?? 0) << 8) | (bajty[i + 2] ?? 0)
    von += ABECEDA[n >> 18]! + ABECEDA[(n >> 12) & 63]!
    if (zvysok > 1) von += ABECEDA[(n >> 6) & 63]!
    if (zvysok > 2) von += ABECEDA[n & 63]!
  }
  return von
}

/** Prijíma len jediný možný zápis: bez vypchávky a s nulovými nevyužitými bitmi. */
export function zB64(text: string, dlzka?: number): Bajty {
  if (text.length % 4 === 1) throw poskodene('nesprávna dĺžka base64url')
  const von = new Uint8Array(Math.floor((text.length * 3) / 4))
  if (dlzka !== undefined && von.length !== dlzka) throw poskodene('nesprávna dĺžka base64url')
  let zasobnik = 0
  let bity = 0
  let j = 0
  for (const znak of text) {
    const h = HODNOTY.get(znak)
    if (h === undefined) throw poskodene('nesprávny znak base64url')
    zasobnik = ((zasobnik << 6) | h) & 0xffffff
    bity += 6
    if (bity >= 8) {
      bity -= 8
      von[j++] = (zasobnik >> bity) & 255
    }
  }
  if ((zasobnik & ((1 << bity) - 1)) !== 0) throw poskodene('nenulové zvyšné bity base64url')
  return von
}

/** Skladá binárne údaje; celé čísla sú big-endian. Zlá dĺžka alebo rozsah je chyba programu, nie vstupu. */
export class Zapisovac {
  private readonly casti: Uint8Array[] = []

  ucel(text: string): this {
    this.casti.push(textNaBajty(text))
    return this
  }
  u8(n: number): this {
    if (!Number.isInteger(n) || n < 0 || n > 0xff) throw poskodene('číslo mimo rozsahu u8')
    this.casti.push(Uint8Array.of(n))
    return this
  }
  u32(n: number): this {
    if (!Number.isInteger(n) || n < 0 || n > 0xffffffff) throw poskodene('číslo mimo rozsahu u32')
    this.casti.push(Uint8Array.of(n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255))
    return this
  }
  /** Čas v milisekundách UTC na 8 bajtoch. */
  cas(ms: number): this {
    if (!Number.isSafeInteger(ms) || ms < 0) throw poskodene('čas mimo rozsahu')
    return this.u32(Math.floor(ms / 0x100000000)).u32(ms % 0x100000000)
  }
  /** Pole s pevnou dĺžkou. */
  pevne(bajty: Uint8Array, dlzka: number): this {
    if (bajty.length !== dlzka) throw poskodene(`pole má mať ${dlzka} bajtov`)
    this.casti.push(bajty)
    return this
  }
  id(hex: string): this {
    this.casti.push(zHex(hex, 16))
    return this
  }
  /** Pole so 4-bajtovou dĺžkou pred sebou. */
  premenne(bajty: Uint8Array): this {
    this.u32(bajty.length)
    this.casti.push(bajty)
    return this
  }
  hotovo(): Bajty {
    return spoj(...this.casti)
  }
}

/** Číta binárne údaje a pri akejkoľvek nezrovnalosti vyhodí `ChybaProtokolu`. */
export class Citac {
  private i = 0
  private readonly bajty: Uint8Array

  constructor(bajty: Uint8Array) {
    this.bajty = bajty
  }
  get pozicia(): number {
    return this.i
  }
  get zostava(): number {
    return this.bajty.length - this.i
  }
  /** Kópia, aby výsledok nedržal ani nezdieľal pôvodný zásobník. */
  pevne(dlzka: number): Bajty {
    if (this.zostava < dlzka) throw poskodene('údaj je kratší, než má byť')
    const von = new Uint8Array(dlzka)
    von.set(this.bajty.subarray(this.i, this.i + dlzka))
    this.i += dlzka
    return von
  }
  ucel(text: string): void {
    if (!rovnakeBajty(this.pevne(text.length), textNaBajty(text))) throw poskodene('iný účel')
  }
  u8(): number {
    return this.pevne(1)[0]!
  }
  u32(): number {
    const b = this.pevne(4)
    return b[0]! * 0x1000000 + ((b[1]! << 16) | (b[2]! << 8) | b[3]!)
  }
  cas(): number {
    const ms = this.u32() * 0x100000000 + this.u32()
    if (!Number.isSafeInteger(ms)) throw poskodene('čas mimo rozsahu')
    return ms
  }
  id(): string {
    return naHex(this.pevne(16))
  }
  premenne(najviac: number): Bajty {
    const dlzka = this.u32()
    if (dlzka > najviac) throw velke('pole je priveľké')
    return this.pevne(dlzka)
  }
  koniec(): void {
    if (this.zostava !== 0) throw poskodene('nadbytočné bajty na konci')
  }
}

/** Zoznam bajtových položiek: pred každou je 4-bajtová dĺžka. */
export function kodujZoznam(polozky: readonly Uint8Array[]): Bajty {
  const z = new Zapisovac()
  for (const p of polozky) z.premenne(p)
  return z.hotovo()
}

export function dekodujZoznam(telo: Uint8Array, najviacPoloziek: number, najviacBajtov: number): Bajty[] {
  const c = new Citac(telo)
  const von: Bajty[] = []
  while (c.zostava > 0) {
    if (von.length >= najviacPoloziek) throw velke('priveľa položiek')
    von.push(c.premenne(najviacBajtov))
  }
  return von
}
