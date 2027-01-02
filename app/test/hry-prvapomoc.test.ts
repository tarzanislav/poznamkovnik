// SPDX-License-Identifier: MPL-2.0
// Prvá pomoc: rytmus stláčania, vetvenie postupov, kresba ku každému kroku a čísla, ktoré sa v texte nesmú zmeniť bez nového overenia zdroja.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { KRESBY, ZNAKY } from '../src/moduly/hry/prvapomoc/kresby'
import { akNereaguje, cislaVolania, DALEJ, DIELIK, MINUTY, NA_VDYCHY, ODBOCKY, OZIVUJE, rezimPre, type Situacia, SKRYTE, TEMPO, uder, VOLBY } from '../src/moduly/hry/prvapomoc/logika'
import { JAZYKY } from '../src/texty/jazyky'

interface Subor { situacie: Situacia[]; kviz: { id: string; moznosti: string[] }[]; upozornenie: string; zahranicie: string; podla: string; kedy: string[] }
const citaj = (s: string) => JSON.parse(readFileSync(join(import.meta.dirname, `../../obsah/objavy/obj-${s}.json`), 'utf8')) as unknown
const obsah = (j: string) => citaj(`prvapomoc-${j}`) as Subor
const kroky = (j: string) => obsah(j).situacie.flatMap((s) => s.kroky.map((k) => ({ ...k, id: `${s.id}-${k.id}`, vsetko: `${k.pozor ?? ''} ${k.text} ${k.pozn ?? ''}` })))
const najdiKrok = (j: string, id: string) => kroky(j).find((k) => k.id === id)!
const sk = obsah('sk')
const podla = new Map(sk.situacie.map((s) => [s.id, s]))

/** Kam sa z kroku dá ísť, tak ako to robí obrazovka. Vracia `<situácia>-<krok>`. */
function kam(odkial: string, predtym: string): string[] {
  const [sit, k] = odkial.split('-') as [string, string]
  const na = (ciel: string): string[] => {
    if (ciel === 'domov') return []
    const [s, x] = ciel.split(':') as [string, string?]
    const cielova = podla.get(s === '<' ? predtym : s)!
    expect(cielova, ciel).toBeDefined()
    expect(x === undefined || cielova.kroky.some((y) => y.id === x), `${odkial} → ${ciel}`).toBe(true)
    return [`${cielova.id}-${x ?? cielova.kroky[0]!.id}`]
  }
  const zoznam = podla.get(sit)!.kroky
  const i = zoznam.findIndex((x) => x.id === k)
  const dalej = VOLBY[odkial]?.flatMap(na) ?? (DALEJ[odkial] ? na(DALEJ[odkial]) : zoznam[i + 1] ? [`${sit}-${zoznam[i + 1]!.id}`] : [])
  return [...dalej, ...(ODBOCKY[odkial] ? na(ODBOCKY[odkial]) : []), ...(OZIVUJE.includes(sit) ? [] : na(akNereaguje(sit)))]
}
/** Všetko, kam sa dá dostať z kroku. */
function dosah(od: string, bez: (id: string) => boolean = () => false): Set<string> {
  const videne = new Set([od])
  const fronta: [string, string][] = [[od, '']]
  for (let p = fronta.pop(); p; p = fronta.pop()) {
    for (const d of kam(p[0], p[1] || 'dusenie')) if (!videne.has(d) && !bez(d)) (videne.add(d), fronta.push([d, p[0].split('-')[0]!]))
  }
  return videne
}

describe('rytmus stláčania', () => {
  it('drží 100 až 120 stlačení za minútu', () => {
    expect(TEMPO).toBeGreaterThanOrEqual(100)
    expect(TEMPO).toBeLessThanOrEqual(120)
    expect(uder(60_001, 'stale').poradie).toBe(TEMPO)
  })
  it('po tridsiatom stlačení nechá miesto na dva vdychy, najviac 10 sekúnd, a začne odznova', () => {
    expect(NA_VDYCHY).toBeLessThanOrEqual(10_000)
    expect(uder(0, 'vdychy')).toMatchObject({ faza: 'stlac', cislo: 1 })
    expect(uder(29.5 * DIELIK, 'vdychy')).toMatchObject({ faza: 'stlac', cislo: 30 })
    expect(uder(30 * DIELIK + 1, 'vdychy')).toMatchObject({ faza: 'vdych', cislo: 1 })
    expect(uder(30 * DIELIK + NA_VDYCHY * 0.75, 'vdychy')).toMatchObject({ faza: 'vdych', cislo: 2 })
    expect(uder(30 * DIELIK + NA_VDYCHY + 1, 'vdychy')).toMatchObject({ faza: 'stlac', cislo: 1, poradie: 32 })
  })
  it('bez vdychov ráta stále dokola bez prestávky a každé stlačenie zaznie raz', () => {
    for (const rezim of ['vdychy', 'stale'] as const) {
      let pred = -1
      for (let ms = 0; ms < 90_000; ms += 7) {
        const { poradie, podiel, cislo, faza } = uder(ms, rezim)
        expect(poradie - pred === 0 || poradie - pred === 1).toBe(true)
        expect(podiel).toBeGreaterThanOrEqual(0)
        expect(podiel).toBeLessThanOrEqual(1)
        expect(cislo).toBeLessThanOrEqual(30)
        if (rezim === 'stale') expect(faza).toBe('stlac')
        pred = poradie
      }
    }
  })
  it('dospelého sa bez výcviku len stláča, pri deťoch sa začína s vdychmi', () => {
    expect([rezimPre('kpr'), rezimPre('kprdieta'), rezimPre('kprdojca')]).toEqual(['stale', 'vdychy', 'vdychy'])
  })
})

describe('vetvenie postupov', () => {
  const vsetky = kroky('sk').map((k) => k.id)
  it('každá otázka má toľko cieľov, koľko odpovedí, a nič nevedie do prázdna', () => {
    for (const k of kroky('sk')) {
      expect(VOLBY[k.id]?.length, k.id).toBe(k.volby?.length)
      expect(ODBOCKY[k.id] !== undefined, k.id).toBe(k.odbocka !== undefined)
      kam(k.id, 'dusenie')
      kam(k.id, 'dojca')
    }
    for (const k of [...Object.keys(VOLBY), ...Object.keys(ODBOCKY), ...Object.keys(DALEJ)]) expect(vsetky, k).toContain(k)
    for (const s of SKRYTE) expect(podla.has(s), s).toBe(true)
  })
  it('k žiadnemu kroku nie je zavretá cesta a každý postup sa niekde skončí', () => {
    const viditelne = sk.situacie.filter((s) => !SKRYTE.includes(s.id)).map((s) => `${s.id}-${s.kroky[0]!.id}`)
    const vidno = new Set(viditelne.flatMap((v) => [...dosah(v)]))
    expect(vsetky.filter((k) => !vidno.has(k))).toEqual([])
  })
  it('kto nereaguje a nedýcha normálne alebo to človek nevie, oživuje sa, nikdy sa neotáča na bok', () => {
    expect(VOLBY['nereaguje-dych']![0]).toBe('vek')
    for (const c of [...VOLBY['vek-kto']!, ...VOLBY['vekvoda-kto']!]) expect(c).toMatch(/^kpr/)
    for (const zaciatok of ['vek-kto', 'kpr-ruky', 'kprdieta-vdychy', 'kprdojca-vdychy']) {
      for (const k of dosah(zaciatok, (x) => x === 'stabilizovana-uraz')) expect(k, zaciatok).toMatch(/^(vek|kpr|kprdieta|kprdojca|aed)-/)
    }
    // Jediná cesta von je, keď po oživovaní začne normálne dýchať, a aj tá ide cez otázku na úraz.
    expect(kroky('sk').map((k) => k.id).filter((k) => OZIVUJE.slice(1).includes(k.split('-')[0]!) && kam(k, 'dusenie').some((x) => x.startsWith('stabilizovana')))).toEqual(['aed-dokedy'])
    for (const j of JAZYKY) expect(najdiKrok(j, 'aed-dokedy').odbocka).toBe(najdiKrok(j, 'nereaguje-dych').volby![1])
  })
  it('na oživovanie sa dá prejsť z každého kroku každého postupu jedným ťuknutím', () => {
    for (const s of sk.situacie) if (!OZIVUJE.includes(s.id)) expect(['vek', 'kprdojca', 'nereaguje:volaj'], s.id).toContain(akNereaguje(s.id))
    expect(VOLBY['odpadnutie-ako']![0]).toBe('nereaguje:volaj')
    expect(VOLBY['teplo-ako']!.at(-1)).toBe('nereaguje:volaj')
    expect(akNereaguje('dojca')).toBe('kprdojca')
  })
  it('po možnom úraze sa človek neotáča', () => {
    expect(VOLBY['stabilizovana-uraz']).toEqual(['uraz', 'stabilizovana:nohy'])
    for (const k of dosah('uraz-nehyb', (x) => x === 'stabilizovana-uraz')) expect(k).not.toMatch(/^stabilizovana-/)
    // Z každého iného postupu sa k otáčaniu ide len cez otázku na úraz.
    for (const ciel of [...Object.values(VOLBY).flat(), ...Object.values(ODBOCKY), ...Object.values(DALEJ)]) if (ciel.startsWith('stabilizovana') && ciel !== 'stabilizovana:nohy') expect(ciel).toBe('stabilizovana:uraz')
  })
  it('dojča a dieťa začínajú piatimi vdychmi, dospelý stláčaním, po topení aj dospelý vdychmi', () => {
    expect(VOLBY['vek-kto']).toEqual(['kpr:ruky', 'kprdieta', 'kprdojca', 'kpr:topenie'])
    for (const s of ['kprdieta', 'kprdojca']) expect(podla.get(s)!.kroky[0]!.id).toBe('vdychy')
    expect(VOLBY['topenie-dych']![0]).toBe('vekvoda')
    expect(VOLBY['vekvoda-kto']).toEqual(['kpr:topenie', 'kprdieta', 'kprdojca'])
    for (const k of dosah('dojca-kasli', (x) => x.startsWith('vek-') || x.startsWith('nereaguje-') || x.startsWith('kasle-'))) expect(k).not.toBe('dusenie-brucho')
  })
  it('kto neprišiel cez „Nereaguje“, dostane pokyn zavolať; kto tlačí na ranu, neprestáva', () => {
    for (const j of JAZYKY) {
      for (const k of ['vek-kto', 'kprdojca-vdychy', 'hrudrana-nechaj']) expect(`${najdiKrok(j, k).pozor ?? ''}${najdiKrok(j, k).text}`, `${j} ${k}`).toMatch(/112/)
      expect(najdiKrok(j, 'krvacanie-teplo').pozor, j).toBeDefined()
    }
  })
  it('škrtidlo je hneď po neúspešnom tlaku, bez obväzu a bez minútky', () => {
    expect(VOLBY['krvacanie-drz']![1]).toBe('krvacanie:skrtidlo')
    expect(Object.keys(MINUTY).filter((m) => /^(krvacanie|kpr|nereaguje)/.test(m))).toEqual([])
  })
})

describe('obsah prvej pomoci', () => {
  it('každý krok aj kartička má kresbu a žiadna kresba nechýba ani nezvyšuje', () => {
    const id = kroky('sk').map((k) => k.id)
    expect([...id].sort()).toEqual(Object.keys(KRESBY).sort())
    for (const k of id) for (const t of KRESBY[k]!('112')) expect(`${t.d ?? ''}${t.m ?? ''}${t.x ?? ''}`, k).not.toMatch(/NaN|undefined/)
    expect(Object.keys(ZNAKY).sort()).toEqual(sk.situacie.map((s) => s.id).filter((s) => !SKRYTE.includes(s)).sort())
    for (const k of [...Object.keys(MINUTY), ...Object.values(ZNAKY)]) expect(id).toContain(k)
  })
  it('všetky jazyky majú tie isté postupy, kroky, upozornenia a odpovede', () => {
    const stavba = (j: string) => [kroky(j).map((k) => [k.id, !!k.pozor, !!k.pozn, k.volby?.length ?? 0, !!k.odbocka]), obsah(j).kviz.map((q) => [q.id, q.moznosti.length]), obsah(j).kedy.length]
    for (const j of JAZYKY) expect(stavba(j), j).toEqual(stavba('sk'))
  })
  it('overené čísla sú v každom jazyku rovnaké a nič iné tam nie je', () => {
    const cisla = (t: string) => (t.replace(/\b(112|155)\b/g, '').match(/\d+/g) ?? []).sort()
    const vzor = new Map(kroky('sk').map((k) => [k.id, cisla(k.vsetko)]))
    for (const j of JAZYKY) for (const k of kroky(j)) expect(cisla(k.vsetko), `${j} ${k.id}`).toEqual(vzor.get(k.id))
    const CISLA: Record<string, readonly string[]> = {
      'nereaguje-dych': ['10'], 'kpr-topenie': ['5'], 'kpr-stlac': ['5', '6'], 'kpr-rytmus': ['10', '100', '120', '2', '30'], 'kprdieta-vdychy': ['5'], 'kprdieta-stlac': ['6'], 'kprdieta-rytmus': ['100', '120', '2', '30'],
      'kprdojca-vdychy': ['5'], 'kprdojca-rytmus': ['100', '120', '2', '30'], 'aed-aed': ['25', '8'], 'dusenie-chrbat': ['5'], 'dusenie-brucho': ['5'], 'dusenie-striedaj': ['5', '5'], 'dojca-chrbat': ['5'], 'dojca-hrudnik': ['5'], 'dojca-striedaj': ['5', '5'],
      'krvacanie-skrtidlo': ['5', '7'], 'topenie-dych': ['10'], 'popalenina-chlad': ['20'], 'teplo-voda': ['30'], 'nos-stlac': ['10'], 'nos-volaj': ['10', '15'], 'nos-potom': ['24'],
    }
    for (const [id, c] of vzor) expect(c, id).toEqual(CISLA[id] ?? [])
    for (const id of Object.keys(MINUTY)) expect(kroky('sk').find((k) => k.id === id)!.text).toContain(String(MINUTY[id]))
  })
  it('najviac a aspoň sa v preklade nestratili', () => {
    const NAJVIAC = { sk: /najviac/i, cs: /nejvýš/i, en: /no more than|up to/i, de: /höchstens/i, ru: /не (дольше|больше|глубже)/i }
    const ASPON = { sk: /aspoň/i, cs: /alespoň/i, en: /at least/i, de: /mindestens/i, ru: /не меньше/i }
    for (const j of JAZYKY) {
      const k = new Map(kroky(j).map((x) => [x.id, x.vsetko]))
      for (const id of ['nereaguje-dych', 'topenie-dych', 'dusenie-chrbat', 'dusenie-brucho', 'dojca-chrbat', 'dojca-hrudnik', 'kprdieta-stlac', 'kpr-rytmus']) expect(k.get(id), `${j} ${id}`).toMatch(NAJVIAC[j])
      for (const id of ['kprdieta-stlac', 'kprdojca-palce', 'popalenina-chlad']) expect(k.get(id), `${j} ${id}`).toMatch(ASPON[j])
    }
  })
  it('155 sa ukazuje len po slovensky a česky, 112 všade a pri volaní nikdy nechýba', () => {
    for (const j of JAZYKY) {
      const doma = j === 'sk' || j === 'cs'
      expect(cislaVolania(j)).toContain('112')
      expect(cislaVolania(j).includes('155')).toBe(doma)
      const volania = kroky(j).filter((k) => /-(volaj|bolest|nechod|nechaj)$/.test(k.id))
      expect(volania.length).toBeGreaterThanOrEqual(12)
      for (const v of volania) expect(v.vsetko, `${j} ${v.id}`).toContain('112')
      if (doma) for (const v of volania) if (v.id !== 'topenie-nechod') expect(v.vsetko, `${j} ${v.id}`).toContain('155')
      if (!doma) expect(JSON.stringify(obsah(j))).not.toContain('155')
      expect(obsah(j).zahranicie).toContain('112')
      expect(obsah(j).kviz.length).toBeGreaterThanOrEqual(10)
    }
  })
  it('ERC 2025 je medzi zdrojmi s úplnou citáciou a odkazom a nikde sa netvrdí, že aplikáciu schválila', () => {
    const zdroje = (citaj('zdroje') as Record<string, { nazov: string; citacia?: string; hlavny?: true; odkaz: string }[]>)['prvapomoc']!
    const erc = zdroje.filter((z) => z.hlavny && z.nazov.startsWith('European Resuscitation Council Guidelines 2025'))
    expect(erc).toHaveLength(3)
    for (const z of erc) {
      expect(z.odkaz).toMatch(/^https:\/\/doi\.org\/10\.1016\/j\.resuscitation\.2025\.1107\d\d$/)
      expect(z.citacia).toContain(z.nazov)
      expect(z.citacia).toContain(`Resuscitation. 2025;215(Suppl 1):${z.odkaz.slice(-6)}. doi:${z.odkaz.slice('https://doi.org/'.length)}`)
    }
    for (const j of JAZYKY) expect(obsah(j).podla, j).toMatch(/ERC\)[^.]*2025|2025[^.]*ERC\)/)
  })
})
