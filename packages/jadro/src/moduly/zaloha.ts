// SPDX-License-Identifier: MPL-2.0
//
// Export do súboru a dovoz (0001 §8, §10). Súbor je nešifrovaný a NIKDY neobsahuje kľúče:
// ani kľúčenku, ani kľúče fotiek, ani záchranný kód. Obsahuje len priestory, nie dokument `ucet`.

import { Chyba } from '../chyby'
import { bezPrazdnych, cislo, cisloAleboNic, idDokumentuZModulu, objekt, text, zoznamTextov } from '../dokumenty/polia'
import { HLAVNA_NASTENKA, type IdPriestoru, type IdPrilohy, type MoznostiImportu, type Obchod, type NazvyExportu, type PamatPolozky, type Polozka, type Poznamka, type Stitok, type VysledokImportu, type Zaloha, type Zosit, type Zoznam, type Kategoria, type Id, type IdClena, type Pripomienka, type Termin, type Zaznam, type Osoba, type Prilezitost, type Darcek, type Napad, type Nastenka, type Karticka, type PlanDarcekov, type JedloVPlane, type NovyRecept, type Recept, type StavZahrady } from '../rozhranie'
import { zahradaZoZalohy } from '../zahrada/zaznamy'
import { idDokumentu } from '../sifrovanie/kluce'
import { type Blok, markdownBlokov, type UsekTextu } from '../telo'
import { rozbalZip, type SuborZip, zbalZip } from '../zip'
import type { KolekciaLoro } from './kolekcia'
import type { PriestorJadra } from './priestor'
import type { PrilohyJadra } from './prilohy'
import type { RozpocetZalohy } from './rozpocty'

const FORMAT = 1
const UDAJE = 'poznamkovnik.json'
/** Priečinok príloh je súčasť formátu: podľa neho ich dovoz nájde. Preto sa neprekladá. */
const PRILOHY = 'prilohy'
const NAZVY: NazvyExportu = { poznamky: 'poznamky', zoznamy: 'zoznamy', recepty: 'recepty', moje: 'Moje', rodina: 'Rodina', nakup: 'Nákup', bezNazvu: 'Bez názvu' }

/** Otočenie fotiek; samotné obrázky sú v priečinku príloh. */
interface SFotkami {
  readonly otocenia?: Readonly<Record<string, number>>
}

type Subory = ReadonlyMap<string, Uint8Array<ArrayBuffer>>

interface PriestorZalohy {
  readonly id: string
  readonly druh: string
  readonly nazov: string
  readonly predvolenyZoznam: Id
  readonly zosity: readonly Zosit[]
  readonly stitky: readonly Stitok[]
  readonly poznamky: readonly (Poznamka & SFotkami & { readonly telo: readonly Blok[] })[]
  readonly zoznamy: readonly (Zoznam & { readonly polozky: readonly Polozka[] })[]
  readonly kategorie: readonly Kategoria[]
  readonly obchody: readonly Obchod[]
  readonly pamat: Readonly<Record<string, PamatPolozky>>
  readonly pripomienky: readonly Pripomienka[]
  readonly terminy: readonly Termin[]
  readonly recepty: readonly (Recept & SFotkami)[]
  readonly jedalnicek: readonly JedloVPlane[]
  /** Môj, v rodine spoločný rozpočet dospelých; chýba, kým v ňom nič nie je. */
  readonly rozpocet?: RozpocetZalohy
  /** Len môj priestor. */
  readonly osoby?: readonly Osoba[]
  readonly prilezitosti?: readonly Prilezitost[]
  readonly darceky?: readonly Darcek[]
  readonly plany?: readonly PlanDarcekov[]
  readonly napady?: readonly Napad[]
  /** Chýbajú, kým na nástenke nič nie je a nikto ju nepremenoval. */
  readonly nastenky?: readonly Nastenka[]
  readonly karticky?: readonly Karticka[]
  /** Čie sú vo výzvach moje nálepky; len keď na nástenke nejaká výzva je. */
  readonly ja?: IdClena
  /** Chýba, kým v záhrade nič nie je; `ja` je, čie rastlinky sú moje. */
  readonly zahrada?: StavZahrady & { readonly ja: IdClena }
}

export interface ZdrojZalohy {
  readonly prilohy: PrilohyJadra
  readonly priestory: { hodnota(): readonly PriestorJadra[] }
  readonly sukromny: PriestorJadra | undefined
  readonly teraz: () => number
}

export class ZalohaJadra implements Zaloha {
  constructor(readonly j: ZdrojZalohy) {}

  // V prvej verzii zdravotné obmedzenia neexistujú; voľba `zdravie` preto zatiaľ nič nepridá.
  exportuj(moznosti: { readonly priestory?: readonly IdPriestoru[]; readonly zdravie?: boolean; readonly nazvy?: Partial<NazvyExportu> } = {}): Promise<Blob> {
    return this.#zbal(moznosti.priestory, moznosti.nazvy)
  }

  automatickaZaloha(): Promise<Blob> {
    return this.#zbal(undefined)
  }

  async #zbal(len: readonly IdPriestoru[] | undefined, preklad: Partial<NazvyExportu> = {}): Promise<Blob> {
    const nazvy = nazvySuborov(preklad)
    const kodovac = new TextEncoder()
    const subory: SuborZip[] = []
    const priestory: PriestorZalohy[] = []
    const mena = new Set<string>()
    for (const p of this.j.priestory.hodnota()) {
      if (len !== undefined && !len.includes(p.kontext.id)) continue
      const z = await this.#priestor(p)
      priestory.push(z)
      const priecinok = z.druh === 'rodina' ? menoSuboru(z.nazov, nazvy.rodina) : nazvy.moje
      for (const n of z.poznamky) {
        const nazov = jedinecne(mena, `${nazvy.poznamky}/${priecinok}/${menoSuboru(n.nazov || prvyRiadok(n.telo), nazvy.bezNazvu)}`, '.md')
        const obsah = `${n.nazov === '' ? '' : `# ${n.nazov}\n\n`}${markdownBlokov(n.telo)}\n${odkazyMarkdown(n.odkazy)}`
        subory.push({ nazov, obsah: kodovac.encode(obsah) })
      }
      for (const n of [...z.poznamky, ...z.recepty]) {
        for (const id of n.prilohy) {
          // Fotku od iného člena alebo z iného zariadenia zastúpi jej čitateľná zmenšenina.
          const b = (await this.j.prilohy.obsah(id)) ?? (await this.j.prilohy.nahlad(id, n.id))
          if (b !== undefined) subory.push({ nazov: `${PRILOHY}/${id}`, obsah: new Uint8Array(await b.arrayBuffer()) })
        }
      }
      for (const n of z.zoznamy) {
        const nazov = jedinecne(mena, `${nazvy.zoznamy}/${priecinok}/${menoSuboru(n.nazov, nazvy.nakup)}`, '.md')
        const riadky = n.polozky.map((x) => `- [${x.odskrtnute ? 'x' : ' '}] ${[x.mnozstvo, x.jednotka, x.nazov].filter(Boolean).join(' ')}${x.poznamka ? ` (${x.poznamka})` : ''}`)
        subory.push({ nazov, obsah: kodovac.encode(`${riadky.join('\n')}\n`) })
      }
      for (const n of z.recepty) {
        const nazov = jedinecne(mena, `${nazvy.recepty}/${priecinok}/${menoSuboru(n.nazov, nazvy.bezNazvu)}`, '.md')
        const suroviny = n.suroviny.map((x) => `- ${[[x.mnozstvo, x.mnozstvo_do].filter(Boolean).join('–'), x.jednotka, x.nazov].filter(Boolean).join(' ')}${x.poznamka ? ` (${x.poznamka})` : ''}`)
        const obsah = [`# ${n.nazov}`, suroviny.join('\n'), n.kroky.map((x, i) => `${i + 1}. ${x.text}`).join('\n'), n.zdroj_odkaz ?? ''].filter(Boolean).join('\n\n')
        subory.push({ nazov, obsah: kodovac.encode(`${obsah}\n`) })
      }
    }
    const udaje = { format: FORMAT, vytvorene: this.j.teraz(), priestory }
    subory.unshift({ nazov: UDAJE, obsah: kodovac.encode(JSON.stringify(udaje, undefined, 1)) })
    return zbalZip(subory, this.j.teraz())
  }

  #sOtocenim<T extends { readonly id: Id; readonly prilohy: readonly IdPrilohy[] }>(n: T): T & SFotkami {
    const otocenia = Object.fromEntries(n.prilohy.flatMap((id) => {
      const uhol = this.j.prilohy.info(id, n.id).hodnota()?.otocenie
      return uhol === undefined ? [] : [[id, uhol]]
    }))
    return Object.keys(otocenia).length === 0 ? n : { ...n, otocenia }
  }

  async #priestor(p: PriestorJadra): Promise<PriestorZalohy> {
    const info = p.info.hodnota()
    const poznamky: PriestorZalohy['poznamky'][number][] = []
    for (const n of await p.poznamky.hlavicky.pripravene()) poznamky.push({ ...this.#sOtocenim(n), telo: await p.poznamky.bloky(n.id) })
    const zoznamy: (Zoznam & { polozky: readonly Polozka[] })[] = []
    for (const n of await p.zoznamy.hlavicky.vsetky.pripravene()) zoznamy.push({ ...n, polozky: await p.zoznamy.polozky(n.id).pripravene() })
    const rozpocet = await p.rozpocty.rozpocet?.doZalohy()
    return {
      id: info.id,
      druh: info.druh,
      nazov: info.nazov,
      predvolenyZoznam: p.zoznamy.predvoleny.hodnota(),
      zosity: await p.poznamky.zosity.vsetky.pripravene(),
      stitky: await p.poznamky.stitky.vsetky.pripravene(),
      poznamky,
      zoznamy,
      kategorie: await p.zoznamy.kategorie.vsetky.pripravene(),
      obchody: await p.zoznamy.obchody.vsetky.pripravene(),
      pamat: Object.fromEntries(await p.zoznamy.pamat.pripravene()),
      pripomienky: await p.pripomienky.vsetky.pripravene(),
      terminy: await p.terminy.vsetky.pripravene(),
      recepty: (await p.recepty.vlastne.pripravene()).map((r) => this.#sOtocenim(r)),
      jedalnicek: await p.recepty.vsetkyJedla(),
      ...(rozpocet === undefined ? {} : { rozpocet }),
      ...(p.mojiLudia === undefined
        ? {}
        : {
            osoby: await p.mojiLudia.osoby.vsetky.pripravene(),
            prilezitosti: await p.mojiLudia.prilezitosti.vsetky.pripravene(),
            darceky: await p.mojiLudia.darceky.vsetky.pripravene(),
            plany: await p.mojiLudia.plany.vsetky.pripravene(),
          }),
      ...(p.mojeNapady === undefined ? {} : { napady: await p.mojeNapady.vsetky.pripravene() }),
      ...(await this.#nastenky(p)),
      ...(p.zahrada.je ? { zahrada: { ja: p.zahrada.ja, ...(await p.zahrada.stav.pripravene()) } } : {}),
    }
  }

  async #nastenky(p: PriestorJadra): Promise<Pick<PriestorZalohy, 'nastenky' | 'karticky' | 'ja'>> {
    const nastenky = (await p.nastenky.nastenky.vsetky.pripravene()).filter((n) => n.id !== HLAVNA_NASTENKA || n.vytvorene !== 0)
    const karticky = await p.nastenky.karticky.vsetky.pripravene()
    return { ...(nastenky.length === 0 ? {} : { nastenky }), ...(karticky.length === 0 ? {} : { karticky }), ...(karticky.some((k) => k.druh === 'vyzva') ? { ja: p.nastenky.ja } : {}) }
  }

  // ───────── Dovoz ─────────

  async importuj(zip: Blob, moznosti: MoznostiImportu = {}): Promise<VysledokImportu> {
    const ciel = this.j.sukromny
    if (ciel === undefined) throw new Chyba('neplatne', 'Spoločné zariadenie nemá kam dovážať')
    const subory = new Map((await rozbalZip(zip)).map((s) => [s.nazov, s.obsah]))
    const udaje = subory.get(UDAJE)
    if (udaje === undefined) throw new Chyba('neplatne', 'Toto nie je záloha Poznámkovníka')
    let j: Record<string, unknown>
    try {
      j = objekt(JSON.parse(new TextDecoder().decode(udaje)))
    } catch {
      throw new Chyba('neplatne', 'Záloha je poškodená')
    }
    if (typeof j['format'] !== 'number' || !Array.isArray(j['priestory'])) throw new Chyba('neplatne', 'Záloha je poškodená')
    if (j['format'] > FORMAT) throw new Chyba('len_na_citanie', 'Zálohu vytvorila novšia verzia aplikácie')
    const v = { pridane: 0, preskocene: 0, chyby: [] as string[] }
    const skus = async (co: string, f: () => Promise<number | boolean>): Promise<void> => {
      try {
        const n = await f()
        if (typeof n === 'number') v.pridane += n
        else if (n) v.pridane++
        else v.preskocene++
      } catch (e) {
        v.chyby.push(`${co}: ${e instanceof Error ? e.message : 'chyba'}`)
      }
    }
    for (const p of j['priestory'].map(objekt)) {
      for (const [zoznam, kolekcia] of [
        [p['zosity'], ciel.poznamky.zosity],
        [p['stitky'], ciel.poznamky.stitky],
        [p['kategorie'], ciel.zoznamy.kategorie],
        [p['obchody'], ciel.zoznamy.obchody],
        [p['osoby'], ciel.ludia.osoby],
        [p['prilezitosti'], ciel.ludia.prilezitosti],
        [p['darceky'], ciel.ludia.darceky],
        [p['plany'], ciel.ludia.plany],
        [p['napady'], ciel.napady],
      ] as const) {
        for (const z of pole(zoznam)) await skus(text(z['nazov']) || text(z['meno']) || text(z['sezona']) || text(z['text']).slice(0, 40), () => dovezZaznam(kolekcia as unknown as KolekciaLoro<Zaznam>, z))
      }
      /** Dovezená fotka má nový kľúč, preto aj nové Id; kartička na nástenke ju volá menom. */
      const fotky = new Map<string, IdPrilohy>()
      for (const n of pole(p['poznamky'])) await skus(text(n['nazov'], 'poznámka'), () => this.#dovezPoznamku(ciel, n, subory, moznosti, fotky))
      for (const n of pole(p['zoznamy'])) await skus(text(n['nazov'], 'zoznam'), () => this.#dovezZoznam(ciel, n, text(p['predvolenyZoznam'])))
      for (const z of pole(p['pripomienky'])) await skus(text(z['nazov']), () => ciel.pripomienky.dovez(z))
      for (const z of pole(p['terminy'])) await skus(text(z['nazov']), () => ciel.terminy.dovez(z))
      const recepty = new Map<Id, Id>()
      for (const r of pole(p['recepty'])) await skus(text(r['nazov'], 'recept'), () => this.#dovezRecept(ciel, r, recepty, subory, moznosti))
      for (const x of pole(p['jedalnicek'])) await skus(text(x['datum'], 'jedálniček'), () => ciel.recepty.dovezJedlo(x, recepty))
      if (p['rozpocet'] !== undefined) await ciel.rozpocty.rozpocet!.dovez(objekt(p['rozpocet']), skus)
      for (const n of pole(p['nastenky'])) await skus(text(n['nazov']), () => dovezZaznam(ciel.nastenky.nastenky as unknown as KolekciaLoro<Zaznam>, n))
      for (const { vec_kde: _, ...n } of pole(p['karticky'])) {
        // Všetko zo zálohy ide medzi moje, aj to, čo bolo v rodine; predvolený nákup má v novom účte iné Id.
        const k = n['vec_id'] === p['predvolenyZoznam'] ? { ...n, vec_id: ciel.zoznamy.hlavicky.predvolenyKam.dok } : recepty.has(text(n['vec_id'])) ? { ...n, vec_id: recepty.get(text(n['vec_id'])) } : n
        const fotka = fotky.get(`${text(n['vec_id'])}|${text(n['fotka'])}`)
        await skus(text(n['nazov']), () => ciel.nastenky.dovez(fotka === undefined ? k : { ...k, fotka }, text(p['ja'])))
      }
      if (p['zahrada'] !== undefined) await skus('záhradka', () => ciel.zahrada.vloz(zahradaZoZalohy(p['zahrada']), text(objekt(p['zahrada'])['ja'])))
      const pamat = ciel.zoznamy.pamat
      await pamat.pripravene()
      for (const [k, h] of Object.entries(objekt(p['pamat']))) {
        if (!pamat.hodnota().has(k)) await skus(k, () => ciel.zoznamy.zapamataj(k, objekt(h) as PamatPolozky).then(() => true))
      }
    }
    return v
  }

  /** Id v cieli: pôvodné, alebo iné, ak bol taký dokument natrvalo zmazaný; `undefined` = už tu je. */
  #volneId(ciel: PriestorJadra, povodne: string): Id | undefined {
    const { spravca, id: priestor, semienko } = ciel.kontext
    let id = idDokumentuZModulu(povodne)
    for (let i = 0; i < 5; i++) {
      const r = spravca.riadok(priestor, id)
      if (r === undefined || (r.hlavicka === undefined && !r.zmazaneTrvalo && r.nahrobok === undefined)) return id
      if (!r.zmazaneTrvalo) return undefined
      id = idDokumentu(semienko(0)!, 'dovoz', id)
    }
    return undefined
  }

  async #dovezPoznamku(ciel: PriestorJadra, n: Record<string, unknown>, subory: Subory, moznosti: MoznostiImportu, fotky: Map<string, IdPrilohy>): Promise<boolean> {
    const id = this.#volneId(ciel, text(n['id']))
    if (id === undefined) return false
    const dalsie = bezPrazdnych({
      vytvorene: cisloAleboNic(n['vytvorene']),
      upravene: cisloAleboNic(n['upravene']),
      pripnuta: n['pripnuta'] === true ? true : undefined,
      archivovana: n['archivovana'] === true ? true : undefined,
    })
    const farba = cisloAleboNic(n['farba'])
    const zosit = n['zosit'] === undefined ? undefined : text(n['zosit'])
    await ciel.poznamky.vytvorZBlokov(
      {
        nazov: text(n['nazov']),
        stitky: zoznamTextov(n['stitky']),
        ...(zosit === undefined ? {} : { zosit }),
        ...(farba === undefined ? {} : { farba }),
      },
      pole(n['telo']).map(blok),
      undefined,
      id,
      dalsie,
    )
    await this.#dovezFotky(ciel, 'poznamka', id, n, subory, moznosti, fotky)
    // Po jednom: odkaz, ktorý sa zapísať nedá (iná verzia, plný zoznam), nepripraví poznámku o ostatné ani o fotky.
    for (const { id: k, ...o } of pole(n['odkazy'])) await ciel.poznamky.zmenOdkazy(id, { [text(k)]: o } as never).catch(() => {})
    return true
  }

  async #dovezFotky(ciel: PriestorJadra, druh: 'poznamka' | 'recept', id: Id, n: Record<string, unknown>, subory: Subory, { zmensi }: MoznostiImportu, nove?: Map<string, IdPrilohy>): Promise<void> {
    for (const p of zoznamTextov(n['prilohy'])) {
      const obsah = subory.get(`${PRILOHY}/${p}`)
      if (obsah === undefined) continue
      const type = obsah[0] === 0xff && obsah[1] === 0xd8 ? 'image/jpeg' : 'image/webp'
      const b = new Blob([obsah], { type })
      const prazdny = new Blob([], { type })
      // Ostatným ide vždy prekreslená: do súboru zálohy mohol niekto vložiť fotku aj s polohou.
      const nahlad = zmensi === undefined ? (b.size <= 100_000 ? b : prazdny) : await zmensi(b).catch(() => prazdny)
      const f = await this.j.prilohy.uloz(b, nahlad, { priestor: ciel.kontext.id, druh, id })
      nove?.set(`${text(n['id'])}|${p}`, f.id)
      for (let uhol = cislo(objekt(n['otocenia'])[p]) % 360; uhol >= 90; uhol -= 90) await this.j.prilohy.otoc(f.id, id)
    }
  }

  async #dovezRecept(ciel: PriestorJadra, r: Record<string, unknown>, recepty: Map<Id, Id>, subory: Subory, moznosti: MoznostiImportu): Promise<boolean> {
    const id = this.#volneId(ciel, text(r['id']))
    if (id === undefined) return false
    const { vytvorene, upravene, suroviny, kroky, stitky, jedla_dna, ...hlavicka } = r
    const novy = { ...hlavicka, porcie: cisloAleboNic(r['porcie']) ?? 4, stitky: zoznamTextov(stitky), jedla_dna: zoznamTextov(jedla_dna), suroviny: pole(suroviny), kroky: pole(kroky) }
    await ciel.recepty.dokumenty.vytvor(novy as unknown as NovyRecept, id, bezPrazdnych({ vytvorene: cisloAleboNic(vytvorene), upravene: cisloAleboNic(upravene) }))
    recepty.set(text(r['id']), id)
    await this.#dovezFotky(ciel, 'recept', id, r, subory, moznosti)
    return true
  }

  async #dovezZoznam(ciel: PriestorJadra, n: Record<string, unknown>, predvolenyZdroj: string): Promise<number | boolean> {
    const polozky = pole(n['polozky']) as unknown as Polozka[]
    const h = ciel.zoznamy.hlavicky
    // Predvolený zoznam sa nezakladá druhý raz; jeho položky prejdú do predvoleného zoznamu.
    if (n['id'] === predvolenyZdroj) return ciel.zoznamy.dovezPolozky(h.predvolenyKam.dok, polozky)
    const id = this.#volneId(ciel, text(n['id']))
    if (id === undefined) return false
    const obchod = n['obchod'] === undefined ? undefined : text(n['obchod'])
    await h.pridaj({ id, nazov: text(n['nazov']), triedenie: text(n['triedenie'], 'kategoria') as Zoznam['triedenie'], ...(obchod === undefined ? {} : { obchod }) })
    await ciel.zoznamy.dovezPolozky(id, polozky)
    return true
  }
}

async function dovezZaznam(k: KolekciaLoro<Zaznam>, z: Record<string, unknown>): Promise<boolean> {
  const id = text(z['id'])
  const maju = await k.maVDokumente(id)
  // Predvolený zošit v zálohe bez vlastného názvu je len predvolený zošit.
  if (id === '' || maju || (k.popis.vzdy?.includes(id) && z['nazov'] === '')) return false
  await k.pridaj({ ...(z as object), id } as never)
  return true
}

const pole = (h: unknown): Record<string, unknown>[] => (Array.isArray(h) ? h.map(objekt) : [])

const blok = (b: Record<string, unknown>): Blok => ({
  druh: text(b['druh'], 'odsek'),
  vlastnosti: objekt(b['vlastnosti']),
  text: pole(b['text']).map((u): UsekTextu => {
    const a = objekt(u['attributes'])
    return Object.keys(a).length === 0 ? { insert: text(u['insert']) } : { insert: text(u['insert']), attributes: a }
  }),
})

/** Hranatá zátvorka v názve a okrúhla v adrese by odkaz v Markdowne rozbili. */
const odkazyMarkdown = (odkazy: Poznamka['odkazy']): string =>
  odkazy === undefined ? '' : `\n${odkazy.map((o) => `- [${(o.nazov || o.adresa).replace(/[[\]\\]/gu, '\\$&')}](${o.adresa.replace(/[()]/gu, (z) => (z === '(' ? '%28' : '%29'))})\n`).join('')}`

const prvyRiadok = (telo: readonly Blok[]): string => telo.map((b) => b.text.map((u) => u.insert).join('').trim()).find((r) => r !== '') ?? ''

/** Názov súboru bez znakov, ktoré Windows nedovolí. */
function menoSuboru(nazov: string, predvolene: string): string {
  const m = nazov
    .replace(/[\u0000-\u001f<>:"/\\|?*]/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim()
    .slice(0, 80)
    .replace(/[. ]+$/u, '')
  return m === '' || /^(?:con|prn|aux|nul|com\d|lpt\d)$/iu.test(m) ? predvolene : m
}

/** Preklad nesmie pokaziť súbor: nepoužiteľné meno alebo priečinok príloh nahradí slovenčina. */
function nazvySuborov(preklad: Partial<NazvyExportu>): NazvyExportu {
  const meno = (k: keyof NazvyExportu): string => menoSuboru(preklad[k] ?? '', NAZVY[k])
  const priecinok = (k: 'poznamky' | 'zoznamy' | 'recepty'): string => (meno(k).toLowerCase() === PRILOHY ? NAZVY[k] : meno(k))
  return { poznamky: priecinok('poznamky'), zoznamy: priecinok('zoznamy'), recepty: priecinok('recepty'), moje: meno('moje'), rodina: meno('rodina'), nakup: meno('nakup'), bezNazvu: meno('bezNazvu') }
}

function jedinecne(mena: Set<string>, zaklad: string, pripona: string): string {
  let m = zaklad + pripona
  for (let i = 2; mena.has(m.toLowerCase()); i++) m = `${zaklad} (${i})${pripona}`
  mena.add(m.toLowerCase())
  return m
}

