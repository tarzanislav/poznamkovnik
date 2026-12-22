// SPDX-License-Identifier: AGPL-3.0-only

/** IPv4 celá, IPv6 predpona /64: jedna domácnosť má celú predponu (0002 §9). */
export function predponaAdresy(ip: string): string {
  if (!ip.includes(':')) return ip
  // Zápis `::ffff:1.2.3.4` je IPv4.
  const v4 = /(\d+\.\d+\.\d+\.\d+)$/.exec(ip)
  if (v4) return v4[1]!
  const [zaciatok = '', koniec] = ip.toLowerCase().split('::')
  const a = zaciatok.split(':').filter(Boolean)
  const b = (koniec ?? '').split(':').filter(Boolean)
  const vsetky = koniec === undefined ? a : [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b]
  return vsetky.slice(0, 4).map((s) => s.replace(/^0+(?=.)/, '')).join(':')
}

/**
 * Približný počet požiadaviek z jednej adresy za minútu. Drží sa len v pamäti a v každom mieste
 * Cloudflare zvlášť; chráni zapísané riadky, nie počet požiadaviek (0004).
 */
export class Tempo {
  private okno = 0
  private readonly pocty = new Map<string, number>()
  private readonly najviac: number
  constructor(najviac: number) {
    this.najviac = najviac
  }
  smie(adresa: string, cas: number): boolean {
    const okno = Math.floor(cas / 60_000)
    if (okno !== this.okno || this.pocty.size > 10_000) {
      this.okno = okno
      this.pocty.clear()
    }
    const pocet = (this.pocty.get(adresa) ?? 0) + 1
    this.pocty.set(adresa, pocet)
    return pocet <= this.najviac
  }
}
