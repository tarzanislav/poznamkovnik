// SPDX-License-Identifier: MPL-2.0
// Pravidlá hada bez kreslenia. Hlava je prvá; `predChvost` je políčko, ktoré had práve opúšťa, aby sa dal kresliť plynulo.

import { cele, type Nahoda } from '../nahoda'

export const SMERY = { hore: [0, -1], vpravo: [1, 0], dole: [0, 1], vlavo: [-1, 0] } as const
export type Smer = keyof typeof SMERY
/** Len druhy, ktoré sú maľované; na lúke nesmie byť jedno maľované a druhé kreslené. */
export const OVOCIE = ['jablko', 'ceresne', 'hruska', 'hrozno'] as const
export type Ovocie = (typeof OVOCIE)[number]

export interface Policko {
  readonly x: number
  readonly y: number
}
export interface StavHada {
  readonly stlpcov: number
  readonly riadkov: number
  /** Dá sa prejsť cez okraj na druhú stranu? */
  readonly volny: boolean
  readonly telo: readonly Policko[]
  readonly predChvost: Policko
  readonly smer: Smer
  /** Obraty, ktoré ešte len čakajú na svoj krok; najviac dva, aby sa dala vykrútiť zákruta. */
  readonly obraty: readonly Smer[]
  readonly ovocie: Policko & { readonly druh: Ovocie }
  /** Vzácna hviezda zmizne po `ostava` krokoch. */
  readonly hviezda?: Policko & { readonly ostava: number }
  /** O koľko políčok ešte narastie. */
  readonly rast: number
  readonly body: number
  readonly zjedene: number
}
export type Udalost = 'nic' | 'ovocie' | 'hviezda' | 'naraz' | 'plno'

export const BODY_OVOCIA = 10
export const BODY_HVIEZDY = 50
const HVIEZDA_KROKOV = 42
const HVIEZDA_PO = 5

const protismer = (a: Smer, b: Smer): boolean => SMERY[a][0] === -SMERY[b][0] && SMERY[a][1] === -SMERY[b][1]
const rovnake = (a: Policko, b: Policko): boolean => a.x === b.x && a.y === b.y

export function volnePolicko(s: Pick<StavHada, 'stlpcov' | 'riadkov'>, obsadene: readonly Policko[], r: Nahoda): Policko | undefined {
  const plne = new Set(obsadene.map((p) => p.y * s.stlpcov + p.x))
  const volnych = s.stlpcov * s.riadkov - plne.size
  if (volnych <= 0) return undefined
  let n = cele(volnych, r)
  for (let i = 0; ; i++) if (!plne.has(i) && n-- === 0) return { x: i % s.stlpcov, y: Math.floor(i / s.stlpcov) }
}

export function novaHra(stlpcov: number, riadkov: number, volny: boolean, r: Nahoda): StavHada {
  const y = Math.floor(riadkov / 2)
  const x = Math.max(4, Math.floor(stlpcov / 2) - 1)
  const telo = [0, 1, 2, 3].map((i) => ({ x: x - i, y }))
  return { stlpcov, riadkov, volny, telo, predChvost: telo[3]!, smer: 'vpravo', obraty: [], ovocie: { ...volnePolicko({ stlpcov, riadkov }, telo, r)!, druh: OVOCIE[cele(OVOCIE.length, r)]! }, rast: 0, body: 0, zjedene: 0 }
}

/** Zaradí obrat. Otočiť sa na mieste do seba sa nedá. */
export function otoc(s: StavHada, smer: Smer): StavHada {
  const posledny = s.obraty.at(-1) ?? s.smer
  if (s.obraty.length >= 2 || posledny === smer || protismer(posledny, smer)) return s
  return { ...s, obraty: [...s.obraty, smer] }
}

export function krok(s: StavHada, r: Nahoda): { readonly stav: StavHada; readonly udalost: Udalost } {
  const smer = s.obraty[0] ?? s.smer
  const [dx, dy] = SMERY[smer]
  let [x, y] = [s.telo[0]!.x + dx, s.telo[0]!.y + dy]
  const von = x < 0 || y < 0 || x >= s.stlpcov || y >= s.riadkov
  if (von && !s.volny) return { stav: { ...s, smer, obraty: s.obraty.slice(1) }, udalost: 'naraz' }
  x = (x + s.stlpcov) % s.stlpcov
  y = (y + s.riadkov) % s.riadkov
  const hlava = { x, y }
  const rastie = s.rast > 0
  // Chvost v tom istom kroku uhne, preto doň had naraziť nemôže, len ak práve rastie.
  const zvysok = rastie ? s.telo : s.telo.slice(0, -1)
  if (zvysok.some((p) => rovnake(p, hlava))) return { stav: { ...s, smer, obraty: s.obraty.slice(1) }, udalost: 'naraz' }
  const telo = [hlava, ...zvysok]
  const zaklad: StavHada = { ...s, telo, predChvost: s.telo.at(-1)!, smer, obraty: s.obraty.slice(1), rast: Math.max(0, s.rast - 1) }

  if (rovnake(hlava, s.ovocie)) {
    const zjedene = s.zjedene + 1
    const { hviezda: _, ...bez } = zaklad
    const miesto = volnePolicko(s, [...telo, ...(s.hviezda ? [s.hviezda] : [])], r)
    const stav: StavHada = { ...bez, ...(s.hviezda ? { hviezda: s.hviezda } : {}), rast: zaklad.rast + 1, body: s.body + BODY_OVOCIA, zjedene }
    if (!miesto) return { stav, udalost: 'plno' }
    const druhy = OVOCIE.filter((d) => d !== s.ovocie.druh)
    const ovocie = { ...miesto, druh: druhy[cele(druhy.length, r)]! }
    const priHviezde = zjedene % HVIEZDA_PO === 0 && !s.hviezda ? volnePolicko(s, [...telo, ovocie], r) : undefined
    return { stav: { ...stav, ovocie, ...(priHviezde ? { hviezda: { ...priHviezde, ostava: HVIEZDA_KROKOV } } : {}) }, udalost: 'ovocie' }
  }
  if (s.hviezda) {
    const { hviezda, ...bez } = zaklad
    if (rovnake(hlava, s.hviezda)) return { stav: { ...bez, rast: zaklad.rast + 2, body: s.body + BODY_HVIEZDY }, udalost: 'hviezda' }
    return { stav: hviezda!.ostava > 1 ? { ...bez, hviezda: { ...hviezda!, ostava: hviezda!.ostava - 1 } } : bez, udalost: 'nic' }
  }
  return { stav: zaklad, udalost: 'nic' }
}

const TEMPO = { pokojna: [235, 150], stredna: [180, 105], rychla: [132, 78] } as const
/** Milisekundy na políčko: s každým ovocím o kúsok menej, až po najrýchlejšie tempo obťažnosti. */
export function trvanieKroku(obtaznost: string, zjedene: number): number {
  const [od, po] = TEMPO[obtaznost as keyof typeof TEMPO] ?? TEMPO.stredna
  return po + (od - po) * 0.965 ** zjedene
}

/** Rozmery lúky podľa tvaru miesta: políčok je vždy približne rovnako, aby boli výsledky porovnateľné. */
export function rozmery(sirka: number, vyska: number): { readonly stlpcov: number; readonly riadkov: number } {
  const pomer = Math.min(2, Math.max(0.55, sirka / Math.max(1, vyska)))
  const stlpcov = Math.round(Math.sqrt(230 * pomer))
  return { stlpcov, riadkov: Math.round(230 / stlpcov) }
}

/** Uložený stav z inej verzie alebo poškodený sa nepoužije. */
export function platny(s: unknown): s is StavHada {
  const h = s as Partial<StavHada> | null | undefined
  const cislo = (n: unknown) => Number.isInteger(n)
  const vnutri = (p: Policko | undefined) => p !== undefined && cislo(p.x) && cislo(p.y) && p.x >= 0 && p.y >= 0 && p.x < h!.stlpcov! && p.y < h!.riadkov!
  return !!h && cislo(h.stlpcov) && cislo(h.riadkov) && typeof h.volny === 'boolean' && Array.isArray(h.telo) && h.telo.length > 1 && h.telo.every(vnutri) && vnutri(h.predChvost) && h.smer! in SMERY && Array.isArray(h.obraty) && vnutri(h.ovocie) && typeof h.ovocie!.druh === 'string' && (h.hviezda === undefined || vnutri(h.hviezda)) && [h.rast, h.body, h.zjedene].every(cislo)
}
