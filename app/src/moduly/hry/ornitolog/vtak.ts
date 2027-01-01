// SPDX-License-Identifier: MPL-2.0
// Zo spoločnej stavby a nákresu druhu urobí hotové listy (telo, hlava, krídlo v lete) a skladá z nich vtáka v ľubovoľnom pohybe.
// Listy sa namaľujú raz pre danú veľkosť a potom sa len prikladajú, preto pohyb neberie batériu.

import { DRUHY, type Nacrt } from './druhy'
import { type Bod, chvost, type K, kridlo, letKridlo, List, nahodaMena, noha, oblost, obrys, oko, pierka, pole, PLOCHA, zahusti, zobak } from './stetec'
import type { IdVtaka } from './vtaky'

export interface Listy {
  readonly telo: List
  readonly hlava: List
  readonly nohy: List
  readonly os: Bod
}
const OKRAJ = 30

function maluj(zaklad: Nacrt, meno: string, m: number, kridla: boolean): Listy {
  const d: Nacrt = kridla ? zaklad : { ...zaklad, chvost: { ...zaklad.chvost, s: zaklad.chvost.s * 1.45, k: (zaklad.chvost.k ?? zaklad.chvost.s * 0.5) * 1.2 }, ...zaklad.vLete }
  const n = nahodaMena(meno)
  const husto = zahusti(d.telo)
  const hustoH = zahusti(d.hlava)
  const von = { telo: new List(m, OKRAJ), hlava: new List(m, OKRAJ), nohy: new List(m, OKRAJ), os: d.os }

  for (const o of d.nohy) {
    if (o.stehno) {
      const [f, r] = o.stehno
      const s = new List(m, OKRAJ)
      const g = zahusti([[o.a[0], o.a[1] - r * 0.4, r], [(o.a[0] * 2 + o.b[0]) / 3, (o.a[1] + o.b[1]) / 2 - r * 0.1, r * 0.72], [o.b[0] + 1, o.b[1] - r * 0.3, r * 0.4]])
      s.k.fillStyle = f
      s.k.fill(obrys(g))
      oblost(s, g, 0.8)
      pierka(s, g, { n: 110, d: 9, s: 2.6, rozdiel: 0.3 }, n)
      noha(von.nohy.k, o)
      s.na(von.nohy.k)
    } else noha(von.nohy.k, o)
  }

  const t = new List(m, OKRAJ)
  t.k.fillStyle = d.f
  t.k.fill(obrys(husto))
  t.vnutri(() => d.polia.forEach((p) => pole(t.k, p, m)))
  oblost(t, husto, d.tien ?? 1, d.tien ? '172,178,196' : undefined)
  pierka(t, husto, d.pierka, n)
  d.vzor?.(t, n)
  chvost(von.telo, d.chvost)
  t.na(von.telo.k)
  if (kridla) for (const w of d.kridla) {
    if (w.zrkadlo === undefined) kridlo(von.telo, w, n)
    else {
      const z = new List(m, OKRAJ)
      kridlo(z, w, n)
      von.telo.k.save()
      von.telo.k.translate(w.zrkadlo * 2, 0)
      von.telo.k.scale(-1, 1)
      z.na(von.telo.k)
      von.telo.k.restore()
    }
  }

  const h = new List(m, OKRAJ)
  h.k.fillStyle = d.fh
  h.k.fill(obrys(hustoH))
  h.vnutri(() => d.poliaHlavy.forEach((p) => pole(h.k, p, m)))
  oblost(h, zahusti([...d.hlava, ...d.telo.slice(0, 3)]), d.tien ?? 0.92, d.tien ? '172,178,196' : undefined, hustoH)
  pierka(h, hustoH, d.pierkaHlavy, n, 7)
  d.vzorHlavy?.(h, n)
  const { k } = von.hlava
  d.podHlavou?.(k)
  const sova = d.oci.length > 1
  if (!sova) zobak(k, d.zobak)
  h.na(k)
  d.naHlave?.(k, n)
  if (sova) zobak(k, d.zobak)
  d.oci.forEach((o) => oko(k, o))
  return von
}

/** Vymyslený vták z nákresu (Vták na mieru); neukladá sa, skladá sa vždy znova. */
export function kresliNakres(k: K, d: Nacrt, mier: number): void {
  const l = maluj(d, 'model', mier, true)
  for (const x of [l.nohy, l.telo, l.hlava]) x.na(k)
}

const sklad = new Map<string, Listy>()
/** Veľkosti sa zaokrúhľujú, aby sa ten istý vták nemaľoval stále znova. */
export function listy(id: IdVtaka, mier: number, kridla = true, raz = false): Listy {
  const m = mier <= 0.5 ? 0.5 : mier <= 1 ? 1 : mier <= 1.6 ? 1.6 : mier <= 2.4 ? 2.4 : 3.4
  const kluc = `${id}|${m}|${kridla}`
  let l = sklad.get(kluc)
  if (!l) {
    l = maluj(DRUHY[id], id, m, kridla)
    if (raz) return l
    sklad.set(kluc, l)
    // Veľké listy sú ťažké; naraz ich stačí pár.
    const velke = [...sklad.keys()].filter((x) => Number(x.split('|')[1]) >= 2.4)
    if (velke.length > 4) sklad.delete(velke[0]!)
  }
  return l
}
export const zahodListy = (): void => {
  sklad.clear()
  skladKridel.clear()
}

export interface Poloha {
  /** Otočenie hlavy a celého tela v stupňoch. */
  readonly hlava?: number
  readonly telo?: number
  /** Posun hlavy, keď zobne alebo zaklope. */
  readonly posun?: Bod
  readonly bezNoh?: boolean
  /** Nehybná karta: listy sa po nakreslení zahodia. */
  readonly raz?: boolean
}
/** Nakreslí sediaceho vtáka do štvorca 240 × 240 v aktuálnych súradniciach. */
export function kresliSediaceho(k: K, id: IdVtaka, mier: number, p: Poloha = {}): void {
  const l = listy(id, mier, true, p.raz)
  k.save()
  const otoc = (u: number): void => {
    if (!u) return
    k.translate(PLOCHA / 2, 140)
    k.rotate((u / 180) * Math.PI)
    k.translate(-PLOCHA / 2, -140)
  }
  otoc(DRUHY[id].natoc ?? 0)
  const vpredu = DRUHY[id].nohyVpredu
  if (!p.bezNoh && !vpredu) l.nohy.na(k)
  // Keď sa skloní, nohy ostanú stáť.
  otoc(p.telo ?? 0)
  l.telo.na(k)
  if (!p.bezNoh && vpredu) l.nohy.na(k)
  k.translate(...l.os)
  if (p.posun) k.translate(...p.posun)
  k.rotate(((p.hlava ?? 0) / 180) * Math.PI)
  k.translate(-l.os[0], -l.os[1])
  l.hlava.na(k)
  k.restore()
}

const skladKridel = new Map<string, HTMLCanvasElement>()
const MK = 1.5
/** Kde je v liste krídla plece. */
const PLECE: Bod = [70, 290]
const LIST_KRIDLA: Bod = [220, 300]
function kridloVLete(id: IdVtaka): HTMLCanvasElement {
  let c = skladKridel.get(id)
  if (c) return c
  const d = DRUHY[id]
  const w = d.kridla[0]!
  c = document.createElement('canvas')
  c.width = LIST_KRIDLA[0] * MK
  c.height = LIST_KRIDLA[1] * MK
  const k = c.getContext('2d')!
  k.scale(MK, MK)
  k.translate(...PLECE)
  letKridlo(k, { d: d.let.d, s: d.let.s, kryt: d.let.kryt ?? w.kryt, letky: d.let.letky ?? w.letky, hroty: d.let.hroty ?? w.hroty ?? w.letky, ostre: d.let.o, ...(w.pas2 ? { pas: w.pas2 } : {}) }, nahodaMena(`${id}let`))
  k.globalCompositeOperation = 'source-atop'
  const g = k.createLinearGradient(-20, 0, d.let.s, 0)
  g.addColorStop(0, 'rgba(255,250,230,0.22)')
  g.addColorStop(1, 'rgba(30,16,40,0.26)')
  k.fillStyle = g
  k.fillRect(-PLECE[0], -PLECE[1], ...LIST_KRIDLA)
  skladKridel.set(id, c)
  return c
}
/**
 * Letiaci vták so stredom v [0, 0], hlavou doľava. `mach` je od −1 (krídla dolu) po 1 (hore); pri plachtení
 * je jedno krídlo na každej strane a mach ich len jemne nakláňa.
 */
export function kresliLetiaceho(k: K, id: IdVtaka, mier: number, mach: number, plachti: boolean): void {
  const d = DRUHY[id]
  const l = listy(id, mier, false)
  const c = kridloVLete(id)
  const plece = d.telo[0]!
  const stred = d.telo[1]!
  const u = (d.let.telo / 180) * Math.PI
  const otoc = (b: Bod): Bod => {
    const [x, y] = [b[0] - stred[0], b[1] - stred[1]]
    return [x * Math.cos(u) - y * Math.sin(u), x * Math.sin(u) + y * Math.cos(u)]
  }
  const [px, py] = otoc([(plece[0] * 2 + stred[0]) / 3, (plece[1] * 2 + stred[1]) / 3])
  const r = plece[2]
  const krid = (vzadu: boolean) => {
    const s = plachti ? (vzadu ? 0.8 + mach * 0.06 : -0.92 + mach * 0.06) : mach * (vzadu ? 0.9 : 1)
    k.save()
    k.translate(px + (vzadu ? 5 : 0), py + (plachti ? (vzadu ? -r * 0.5 : r * 0.34) : -r * 0.1))
    k.transform(1, 0, plachti ? (vzadu ? -0.16 : 0.16) : mach * -0.2, 1, 0, 0)
    k.scale(1, Math.abs(s) < 0.12 ? Math.sign(s || 1) * 0.12 : s)
    k.drawImage(c, -PLECE[0], -PLECE[1], ...LIST_KRIDLA)
    k.restore()
  }
  krid(true)
  k.save()
  k.rotate(u)
  k.translate(-stred[0], -stred[1])
  if (d.let.nohy) {
    k.strokeStyle = d.nohy[0]!.f
    k.lineWidth = 3.4
    k.lineCap = 'round'
    k.beginPath()
    k.moveTo(stred[0] + 30, stred[1] + 10)
    k.lineTo(stred[0] + 132, stred[1] + 30)
    k.stroke()
  }
  l.telo.na(k)
  k.translate(...l.os)
  k.rotate(((d.let.hlava ?? 0) / 180) * Math.PI)
  k.translate(-l.os[0], -l.os[1])
  l.hlava.na(k)
  k.restore()
  krid(false)
}
