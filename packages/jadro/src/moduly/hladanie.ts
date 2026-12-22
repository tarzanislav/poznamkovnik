// SPDX-License-Identifier: MPL-2.0
//
// Hľadanie v poznámkach, zoznamoch a položkách. Index je len v pamäti: text dokumentu sa načíta
// pri prvom hľadaní a po zmene dokumentu sa zahodí. Nič z neho neopúšťa zariadenie.

import type { IdHex } from '@poznamkovnik/protokol'
import { objekt, text, zoznamTextov } from '../dokumenty/polia'
import type { SpravcaDokumentov } from '../dokumenty/spravca'
import type { DruhVysledku, FilterHladania, Hladanie, Id, Poznamka, VysledokHladania } from '../rozhranie'
import { blokyTela, textBlokov } from '../telo'
import type { RiadokDokumentu } from '../ulozisko/databaza'
import { polozkyDokumentu } from './zoznamy'

interface ObsahDokumentu {
  readonly text: string
  readonly polozky: readonly { readonly id: Id; readonly nazov: string }[]
}

const slova = (t: string): string[] => normalizuj(t).text.split(/[^\p{L}\p{N}]+/u).filter((x) => x !== '')

/** Koreň slova na hrubé porovnanie tvarov: „žiarovka“ aj „žiarovky“ → „ziarovk“. */
const koren = (slovo: string): string => (slovo.length < 5 ? slovo : slovo.replace(/[aeiouy]{1,2}$/u, ''))

/** Bez diakritiky a malými písmenami; `kde[i]` je pozícia i-teho znaku v pôvodnom texte. */
function normalizuj(t: string): { readonly text: string; readonly kde: readonly number[] } {
  let von = ''
  const kde: number[] = []
  let i = 0
  for (const znak of t) {
    const n = znak.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    for (let j = 0; j < n.length; j++) kde.push(i)
    von += n
    i += znak.length
  }
  kde.push(i)
  return { text: von, kde }
}

/** Začiatok a dĺžka prvej zhody slova v normalizovanom texte. */
function najdi(t: string, slovo: string): readonly [number, number] | undefined {
  const presne = t.indexOf(slovo)
  if (presne >= 0) return [presne, slovo.length]
  const k = koren(slovo)
  if (k === slovo) return undefined
  for (let i = t.indexOf(k); i >= 0; i = t.indexOf(k, i + 1)) {
    if (i === 0 || !/[\p{L}\p{N}]/u.test(t[i - 1]!)) return [i, k.length]
  }
  return undefined
}

export class HladanieJadra implements Hladanie {
  readonly #obsah = new Map<string, Promise<ObsahDokumentu>>()

  constructor(
    readonly spravca: SpravcaDokumentov,
    readonly poznamka: (priestor: IdHex, id: Id) => Poznamka | undefined,
  ) {}

  zmena(priestor: IdHex, dok: IdHex): void {
    this.#obsah.delete(`${priestor}|${dok}`)
  }

  #daj(r: RiadokDokumentu): Promise<ObsahDokumentu> {
    const k = `${r.priestor}|${r.dok}`
    let o = this.#obsah.get(k)
    if (o === undefined) {
      o = this.spravca.pouzi({ priestor: r.priestor, dok: r.dok, okruh: r.okruh, druh: r.druh }, (d) =>
        r.druh === 'poznamka'
          ? { text: textBlokov(blokyTela(d.doc)), polozky: [] }
          : { text: '', polozky: polozkyDokumentu(d.doc).map((p) => ({ id: p.id, nazov: p.poznamka === undefined ? p.nazov : `${p.nazov}\n${p.poznamka}` })) },
      )
      this.#obsah.set(k, o)
      o.catch(() => this.#obsah.delete(k))
    }
    return o
  }

  *#zive(priestor?: IdHex): Iterable<{ readonly r: RiadokDokumentu; readonly h: Record<string, unknown> }> {
    for (const [p, m] of this.spravca.riadky) {
      if (priestor !== undefined && p !== priestor) continue
      for (const r of m.values()) {
        const h = objekt(r.hlavicka)
        if ((r.druh === 'poznamka' || r.druh === 'zoznam') && r.hlavicka !== undefined && !r.zmazaneTrvalo && h['zmazane'] === undefined) yield { r, h }
      }
    }
  }

  async hladaj(dotaz: string, filter: FilterHladania = {}): Promise<readonly VysledokHladania[]> {
    const hladane = slova(dotaz)
    if (hladane.length === 0) return []
    const chcem = (d: DruhVysledku): boolean => filter.druhy === undefined || filter.druhy.includes(d)
    const vysledky: (VysledokHladania & { readonly skore: number })[] = []
    const skus = (zaklad: Omit<VysledokHladania, 'uryvok' | 'zhody'>, nazov: string, obsah: string): void => {
      const cely = nazov === '' || obsah === '' ? nazov + obsah : `${nazov}\n${obsah}`
      const n = normalizuj(cely)
      const zhody = hladane.map((s) => najdi(n.text, s))
      if (zhody.some((z) => z === undefined)) return
      const povodne = (zhody as (readonly [number, number])[]).map(([i, d]) => [n.kde[i]!, n.kde[i + d]!] as const)
      let od = Math.max(0, Math.min(...povodne.map((z) => z[0])) - 40)
      if (/[\udc00-\udfff]/u.test(cely[od] ?? '')) od--
      const uryvok = cely.slice(od, od + 160).replace(/[\ud800-\udbff]$/u, '').replaceAll('\n', ' ')
      vysledky.push({
        ...zaklad,
        uryvok,
        zhody: povodne.map(([a, b]) => [a - od, b - a] as const).filter(([a, d]) => a + d <= uryvok.length),
        skore: povodne.every(([a]) => a < nazov.length) ? 1 : 0,
      })
    }
    for (const { r, h } of [...this.#zive(filter.priestor)]) {
      const upravene = Number(h['upravene'] ?? 0)
      if (filter.od !== undefined && upravene < filter.od) continue
      const nazov = text(h['nazov'])
      const zaklad = { priestor: r.priestor, upravene }
      if (r.druh === 'poznamka') {
        if (!chcem('poznamka')) continue
        if (filter.zosit !== undefined && h['zosit'] !== filter.zosit) continue
        if (filter.stitok !== undefined && !zoznamTextov(h['stitky']).includes(filter.stitok)) continue
        if (filter.maPrilohu === true && zoznamTextov(h['prilohy']).length === 0) continue
        skus({ ...zaklad, druh: 'poznamka', id: r.dok, nazov }, nazov, (await this.#daj(r)).text)
      } else {
        if (filter.zosit !== undefined || filter.stitok !== undefined || filter.maPrilohu === true) continue
        if (chcem('zoznam')) skus({ ...zaklad, druh: 'zoznam', id: r.dok, nazov }, nazov, '')
        if (chcem('polozka')) for (const p of (await this.#daj(r)).polozky) skus({ ...zaklad, druh: 'polozka', id: p.id, rodic: r.dok, nazov: p.nazov.split('\n')[0]! }, p.nazov, '')
      }
    }
    return vysledky
      .sort((a, b) => b.skore - a.skore || b.upravene - a.upravene)
      .slice(0, filter.najviac ?? 50)
      .map(({ skore: _, ...v }) => v)
  }

  async podobnePoznamky(vzor: string, najviac: number): Promise<readonly Poznamka[]> {
    const chcem = new Set(slova(vzor).filter((s) => s.length > 2).map(koren))
    const skore: { readonly p: Poznamka; readonly s: number }[] = []
    for (const { r, h } of [...this.#zive()]) {
      if (r.druh !== 'poznamka') continue
      const ma = new Set(slova(`${text(h['nazov'])} ${(await this.#daj(r)).text}`).map(koren))
      let s = 0
      for (const k of chcem) if (ma.has(k)) s++
      const p = s === 0 ? undefined : this.poznamka(r.priestor, r.dok)
      if (p !== undefined) skore.push({ p, s: s / Math.sqrt(ma.size) })
    }
    return skore.sort((a, b) => b.s - a.s).slice(0, najviac).map((x) => x.p)
  }
}
