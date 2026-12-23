// SPDX-License-Identifier: MPL-2.0
//
// Najmenší ZIP na zálohy: zapisuje bez kompresie, číta aj súbory, ktoré medzitým niekto znova
// zbalil iným programom (metóda deflate). Bez šifrovania a bez ZIP64.

import { Chyba } from './chyby'

export interface SuborZip {
  readonly nazov: string
  readonly obsah: Uint8Array<ArrayBuffer>
}

const CRC = (() => {
  const t = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[i] = c >>> 0
  }
  return t
})()

export function crc32(b: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]!) & 255]! ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

const UTF8 = 0x0800
const NAJVIAC_SUBOROV = 65_000
/** Ochrana pred súborom, ktorý sa po rozbalení nafúkne. */
const NAJVACSI_SUBOR = 200_000_000

function casDos(ms: number): { readonly cas: number; readonly datum: number } {
  const d = new Date(ms)
  const rok = Math.max(1980, d.getUTCFullYear())
  return {
    cas: (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5) | (d.getUTCSeconds() >> 1),
    datum: ((rok - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate(),
  }
}

export function zbalZip(subory: readonly SuborZip[], teraz: number): Blob {
  if (subory.length > NAJVIAC_SUBOROV) throw new Chyba('plne', 'priveľa súborov')
  const { cas, datum } = casDos(teraz)
  const casti: Uint8Array<ArrayBuffer>[] = []
  const adresar: Uint8Array<ArrayBuffer>[] = []
  let posun = 0
  for (const s of subory) {
    const nazov = new TextEncoder().encode(s.nazov)
    const crc = crc32(s.obsah)
    const h = new DataView(new ArrayBuffer(30))
    h.setUint32(0, 0x04034b50, true)
    h.setUint16(4, 20, true)
    h.setUint16(6, UTF8, true)
    h.setUint16(10, cas, true)
    h.setUint16(12, datum, true)
    h.setUint32(14, crc, true)
    h.setUint32(18, s.obsah.length, true)
    h.setUint32(22, s.obsah.length, true)
    h.setUint16(26, nazov.length, true)
    const a = new DataView(new ArrayBuffer(46))
    a.setUint32(0, 0x02014b50, true)
    a.setUint16(4, 20, true)
    a.setUint16(6, 20, true)
    a.setUint16(8, UTF8, true)
    a.setUint16(12, cas, true)
    a.setUint16(14, datum, true)
    a.setUint32(16, crc, true)
    a.setUint32(20, s.obsah.length, true)
    a.setUint32(24, s.obsah.length, true)
    a.setUint16(28, nazov.length, true)
    a.setUint32(42, posun, true)
    adresar.push(new Uint8Array(a.buffer), nazov)
    casti.push(new Uint8Array(h.buffer), nazov, s.obsah)
    posun += 30 + nazov.length + s.obsah.length
  }
  const dlzkaAdresara = adresar.reduce((n, x) => n + x.length, 0)
  const k = new DataView(new ArrayBuffer(22))
  k.setUint32(0, 0x06054b50, true)
  k.setUint16(8, subory.length, true)
  k.setUint16(10, subory.length, true)
  k.setUint32(12, dlzkaAdresara, true)
  k.setUint32(16, posun, true)
  return new Blob([...casti, ...adresar, new Uint8Array(k.buffer)], { type: 'application/zip' })
}

export async function rozbalZip(blob: Blob): Promise<SuborZip[]> {
  const b = new Uint8Array(await blob.arrayBuffer())
  const v = new DataView(b.buffer)
  const zle = (): never => {
    throw new Chyba('neplatne', 'Toto nie je súbor ZIP')
  }
  try {
    let k = b.length - 22
    while (k >= 0 && k > b.length - 66_000 && v.getUint32(k, true) !== 0x06054b50) k--
    if (k < 0 || v.getUint32(k, true) !== 0x06054b50) zle()
    const pocet = v.getUint16(k + 10, true)
    let i = v.getUint32(k + 16, true)
    const von: SuborZip[] = []
    for (let n = 0; n < pocet; n++) {
      if (v.getUint32(i, true) !== 0x02014b50) zle()
      const metoda = v.getUint16(i + 10, true)
      const crc = v.getUint32(i + 16, true)
      const zbalene = v.getUint32(i + 20, true)
      const velkost = v.getUint32(i + 24, true)
      const dlzkaNazvu = v.getUint16(i + 28, true)
      const nazov = new TextDecoder().decode(b.subarray(i + 46, i + 46 + dlzkaNazvu))
      const miesto = v.getUint32(i + 42, true)
      i += 46 + dlzkaNazvu + v.getUint16(i + 30, true) + v.getUint16(i + 32, true)
      if (velkost > NAJVACSI_SUBOR || v.getUint32(miesto, true) !== 0x04034b50) zle()
      if (nazov.endsWith('/')) continue
      const od = miesto + 30 + v.getUint16(miesto + 26, true) + v.getUint16(miesto + 28, true)
      const surove = b.slice(od, od + zbalene)
      const obsah = metoda === 0 ? surove : metoda === 8 ? await rozbal(surove, velkost) : zle()
      if (obsah.length !== velkost || crc32(obsah) !== crc) zle()
      von.push({ nazov, obsah })
    }
    return von
  } catch (e) {
    if (e instanceof Chyba) throw e
    return zle()
  }
}

async function rozbal(b: Uint8Array<ArrayBuffer>, velkost: number): Promise<Uint8Array<ArrayBuffer>> {
  const prud = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const von = new Uint8Array(velkost)
  let i = 0
  const citac = prud.getReader()
  for (;;) {
    const { done, value } = await citac.read()
    if (done) break
    if (i + value.length > velkost) throw new Chyba('neplatne')
    von.set(value, i)
    i += value.length
  }
  return von.slice(0, i)
}
