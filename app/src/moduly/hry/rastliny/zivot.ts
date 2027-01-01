// SPDX-License-Identifier: MPL-2.0
// Ako žije slnečnica: svetlo, voda a oxid uhličitý. Rýchlosť výroby cukru určuje to, čoho je najmenej; dýcha stále, aj v noci.
// Čísla sú zjednodušené (0 až 1), pravidlá sú skutočné. Čisté funkcie, skúša ich hry-rastliny.test.ts.

export const FAZY = ['semienko', 'klicok', 'rastie', 'kvet', 'plod'] as const
export type Faza = (typeof FAZY)[number]
export interface Podmienky {
  /** Poloha slnka: 0 je východ, 0,5 poludnie, 1 západ; mimo toho je noc. */
  readonly slnko: number
  /** Oxid uhličitý vo vzduchu, 0 až 1. */
  readonly vzduch: number
}
export interface Rastlina {
  readonly faza: Faza
  /** Ako ďaleko je v tejto fáze, 0 až 1. */
  readonly rast: number
  /** Voda v pôde, 0 až 1. */
  readonly voda: number
  /** Zásoba cukru, 0 až 1. */
  readonly cukor: number
  /** Pevnosť: 1 stojí, 0 je zvädnutá. */
  readonly pevnost: number
}
export const NOVA: Rastlina = { faza: 'semienko', rast: 0, voda: 0.12, cukor: 0.4, pevnost: 1 }

export const svetlo = (slnko: number): number => (slnko <= 0 || slnko >= 1 ? 0 : Math.sin(Math.PI * slnko) ** 0.7)
const orez = (x: number): number => Math.max(0, Math.min(1, x))
/** Bez vody sa prieduchy zatvoria a oxid uhličitý sa dnu nedostane. */
export const prieduchy = (r: Rastlina): number => orez((r.voda - 0.06) / 0.16) * orez(r.pevnost * 1.4)

export type Brzda = 'svetlo' | 'voda' | 'vzduch' | 'nic'
/** Výroba cukru za sekundu v pomere k najväčšej možnej a čo ju práve brzdí. */
export function fotosynteza(r: Rastlina, p: Podmienky): { readonly vykon: number; readonly brzda: Brzda } {
  if (r.faza === 'semienko') return { vykon: 0, brzda: 'nic' }
  const casti: readonly (readonly [Brzda, number])[] = [['svetlo', svetlo(p.slnko)], ['vzduch', p.vzduch * 1.15], ['voda', prieduchy(r)]]
  const [brzda, vykon] = casti.reduce((a, b) => (b[1] < a[1] ? b : a))
  return { vykon: orez(vykon), brzda: vykon > 0.85 ? 'nic' : brzda }
}
export const DYCHANIE = 0.1
/** Posun o `dt` sekúnd. */
export function krok(r: Rastlina, p: Podmienky, dt: number): Rastlina {
  const { vykon } = fotosynteza(r, p)
  const semeno = r.faza === 'semienko'
  const voda = orez(r.voda - dt * (semeno ? 0.008 : 0.012 + 0.02 * svetlo(p.slnko) * prieduchy(r)))
  const pevnost = orez(r.pevnost + dt * (semeno || voda > 0.1 ? 0.5 : -0.16))
  // Semienko klíči z vlastných zásob: potrebuje vodu, svetlo nie.
  if (semeno) return posun({ ...r, voda, pevnost, rast: r.rast + (r.voda > 0.25 ? dt * 0.16 : 0) })
  const prebytok = vykon - DYCHANIE
  const cukor = orez(r.cukor + dt * 0.12 * prebytok)
  const rastie = r.faza === 'kvet' ? 0 : cukor > 0.3 && vykon > 0.2 && pevnost > 0.5 ? dt * 0.11 * vykon : 0
  return posun({ ...r, voda, pevnost, cukor: orez(cukor - rastie * 0.25), rast: r.rast + rastie })
}
function posun(r: Rastlina): Rastlina {
  if (r.rast < 1) return r
  const i = FAZY.indexOf(r.faza)
  if (r.faza === 'kvet' || r.faza === 'plod') return { ...r, rast: 1 }
  return { ...r, faza: FAZY[i + 1]!, rast: 0 }
}
export const polej = (r: Rastlina): Rastlina => ({ ...r, voda: orez(r.voda + 0.34) })
/** Včela priniesla peľ z inej slnečnice; až potom dozrievajú nažky. */
export const opel = (r: Rastlina): Rastlina => (r.faza === 'kvet' ? { ...r, faza: 'plod', rast: 0 } : r)
