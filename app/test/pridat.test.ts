// SPDX-License-Identifier: MPL-2.0
// Veci zvonku (0025): čo z nich je, kam môžu ísť a čítanie kódov zo snímky obrazovky. Je streda 23. 12. 2026, 14:19.
import { encodeQR } from 'qr'
import { decodeQR } from 'qr/decode.js'
import { describe, expect, it } from 'vitest'
import { pasy, qrVObraze } from '../src/kostra/pridat/kod-z-obrazka'
import { type Ciel, cisty, KAM, kamMoze, NA_KARTICKU, vecZKodu, vecZTextu, veciNakupu } from '../src/kostra/pridat/veci'

const okolie = { jazyk: 'sk', teraz: new Date(2026, 11, 23, 14, 19) } as const
const vsade = () => true
const kam = (text: string, smie: (c: Ciel) => boolean = vsade) => kamMoze(vecZTextu(text)!, okolie, smie)

describe('čo prišlo', () => {
  it('odkaz, aj s názvom stránky nad ním alebo pred ním', () => {
    expect(vecZTextu('https://skola.example/jedalen')).toMatchObject({ druh: 'odkaz', odkaz: { adresa: 'https://skola.example/jedalen' } })
    expect(vecZTextu('Jedálny lístok\nhttps://skola.example/jedalen')).toMatchObject({ druh: 'odkaz', odkaz: { nazov: 'Jedálny lístok' } })
    expect(vecZTextu('Pozri toto: https://skola.example/x')).toMatchObject({ druh: 'odkaz', odkaz: { nazov: 'Pozri toto' } })
  })
  it('dlhé rozprávanie s adresou, dva odkazy a zakázané schémy odkaz nie sú', () => {
    expect(vecZTextu(`${'slovo '.repeat(40)} https://skola.example`)?.druh).toBe('text')
    expect(vecZTextu('https://a.example/1 https://b.example/2')?.druh).toBe('text')
    for (const zle of ['javascript:alert(1)', 'intent://x#Intent;end', 'https://banka.sk@podvod.example/', 'file:///etc/passwd', 'Dr.Max', 'faktura.pdf']) expect(vecZTextu(zle)?.druh).toBe('text')
  })
  it('neviditeľné znaky zmiznú, dĺžka má strop a prázdne nie je nič', () => {
    expect(cisty(' a\u202eb\u0000c\u200b\r\nd ')).toBe('abc\nd')
    expect(cisty('x'.repeat(300_000))).toHaveLength(100_000)
    expect(vecZTextu(' \n\u200b ')).toBeUndefined()
  })
  it('kód: adresa je odkaz, ostatné ostáva presne také, aké bolo', () => {
    expect(vecZKodu('https://skola.example/a', 'qr')).toMatchObject({ druh: 'odkaz' })
    expect(vecZKodu('WIFI:S:Doma;T:WPA;P: tajné ;;', 'qr')).toEqual({ druh: 'kod', text: 'WIFI:S:Doma;T:WPA;P: tajné ;;', typ: 'qr' })
    expect(vecZKodu('javascript:alert(1)', 'qr')).toMatchObject({ druh: 'kod' })
    expect(vecZKodu('8594001021499', 'ean13')).toEqual({ druh: 'kod', text: '8594001021499', typ: 'ean13' })
    expect(vecZKodu('x'.repeat(NA_KARTICKU + 1), 'qr')).toBeUndefined()
    expect(vecZKodu('  ', 'qr')).toBeUndefined()
  })
})

describe('kam s tým', () => {
  it.each<[string, readonly Ciel[]]>([
    ['https://skola.example/jedalen', ['spolocna', 'moja', 'poznamka', 'pripomienka', 'recept']],
    ['mlieko\nchlieb\n6 vajec\nprášok do pečiva', ['nakup', 'spolocna', 'moja', 'poznamka', 'pripomienka']],
    ['zajtra 7:00 zobrať kostým', ['pripomienka', 'spolocna', 'moja', 'nakup', 'poznamka']],
  ])('%s', (text, ciele) => expect(kam(text)).toEqual(ciele))
  it('adresa človeka ani úvaha nie sú nákup', () => {
    expect(kam('Ján Novák\nHlavná 5\nBratislava')[0]).toBe('poznamka')
    expect(kam('Včera sme sa rozprávali o tom, že by sme mohli ísť na jar všetci spolu na hory.')[0]).toBe('poznamka')
  })
  it('celý recept ide do Receptov', () => {
    expect(kam('Lievance\nSuroviny\n2 vajcia\n250 ml mlieka\n200 g múky\nPostup\nVšetko spolu vymiešaj na hladké cesto a peč na panvici z oboch strán.')[0]).toBe('recept')
  })
  it('vypnutá časť, chýbajúca rodina ani dlhý text sa neponúknu tam, kam nemôžu', () => {
    expect(kam('https://skola.example', (c) => c !== 'spolocna')[0]).toBe('moja')
    expect(kam('https://skola.example', (c) => c !== 'spolocna' && c !== 'moja')[0]).toBe('poznamka')
    expect(kam('a b '.repeat(1000))).toEqual(['poznamka', 'pripomienka'])
    const fotka = { druh: 'fotka', text: '', fotky: [] } as const
    expect(kamMoze(fotka, okolie, vsade)).toEqual(['spolocna', 'moja', 'poznamka', 'recept'])
    expect(kamMoze(vecZKodu('WIFI:S:x;;', 'qr')!, okolie, vsade)).toEqual(['spolocna', 'moja', 'poznamka'])
    expect(new Set(KAM).size).toBe(KAM.length)
  })
  it('veci na nákup z príliš dlhého textu nevzniknú', () => expect(veciNakupu('mlieko\n'.repeat(400), 'sk')).toEqual([]))
})

/** Snímka 1 080 × 2 400 s kódmi (obsah, x, y, strana jedného štvorčeka). */
function snimka(kody: readonly (readonly [string, number, number, number])[]) {
  const [width, height] = [1080, 2400]
  const data = new Uint8ClampedArray(width * height * 4).fill(250)
  for (const [text, x, y, bod] of kody) {
    const m = encodeQR(text, 'raw', { border: 3 })
    for (const [r, riadok] of m.entries()) for (const [s, tmavy] of riadok.entries()) for (let j = 0; j < bod; j++) data.fill(tmavy ? 0 : 255, ((y + r * bod + j) * width + x + s * bod) * 4, ((y + r * bod + j) * width + x + (s + 1) * bod) * 4)
  }
  return { width, height, data }
}

describe('kód na snímke obrazovky', () => {
  it('prečíta jeden aj viac kódov a každý raz', () => {
    expect(qrVObraze(snimka([['https://skola.example/jedalen', 700, 1200, 7]]), decodeQR).map((k) => k.text)).toEqual(['https://skola.example/jedalen'])
    const traja = qrVObraze(snimka([['prvy', 700, 300, 8], ['druhy', 60, 1100, 9], ['treti', 500, 1900, 8]]), decodeQR)
    expect([...traja].sort((a, b) => a.y - b.y).map((k) => k.text)).toEqual(['prvy', 'druhy', 'treti'])
    expect(qrVObraze(snimka([]), decodeQR)).toEqual([])
    expect(qrVObraze(snimka([['prvy', 700, 300, 8], ['druhy', 60, 1100, 9]]), decodeQR, 1)).toHaveLength(1)
  })
  it('pásy pokryjú celú snímku, prekrývajú sa a nezväčšujú viac, než sa zmestí do pamäte', () => {
    for (const [s, v] of [[1080, 2400], [1440, 3200], [4000, 3000], [300, 300], [1080, 9000]] as const) {
      const p = pasy(s, v)
      expect(p[0]!.y).toBe(0)
      expect(p.at(-1)!.y + p.at(-1)!.vyska).toBe(v)
      expect(p.length).toBeLessThanOrEqual(8)
      expect(Math.max(...p.map((x) => s * x.mierka))).toBeLessThanOrEqual(2160)
    }
    const [a, b] = pasy(1080, 2400)
    expect(a!.vyska - b!.y).toBeGreaterThanOrEqual(250)
  })
})
