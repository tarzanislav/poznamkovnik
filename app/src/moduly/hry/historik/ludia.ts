// SPDX-License-Identifier: MPL-2.0
// Ľudia a kone Historika. Jedna postavička, ktorú menia šaty, pokrývka hlavy a to, čo drží; historické osobnosti sú len
// naznačené dobovým oblečením, nie sú to podobizne.

import { Stetec, sv } from './stetec'

export type Hlava = 'nic' | 'fuzy' | 'satka' | 'cepiec' | 'kapucna' | 'klobuk' | 'siroky' | 'slamak' | 'cylinder' | 'burinka' | 'ciapka' | 'baret' | 'koruna' | 'celenka' | 'prilba' | 'kuzelova' | 'parochna' | 'vysoka' | 'banik' | 'tonzura' | 'stuha' | 'kulich' | 'kapa' | 'bruska'
export interface Clovek {
  /** Kabát alebo tunika. */
  readonly telo: string
  /** Nohavice; `undefined` znamená dlhé šaty až k zemi vo farbe tela. */
  readonly nohy?: string
  readonly sukna?: string
  readonly siroka?: boolean
  readonly topanky?: string
  readonly vlasy?: string
  readonly dlhe?: boolean
  readonly brada?: string
  readonly hlava?: Hlava
  readonly pokryvka?: string
  readonly plast?: string
  readonly zastera?: string
  readonly opasok?: string
  readonly golier?: string
  readonly kravata?: string
  readonly pokozka?: string
  /** Ktorá ruka je kde: `dole`, `pred` (drží niečo pred sebou), `hore`. */
  readonly lava?: 'dole' | 'pred' | 'hore'
  readonly prava?: 'dole' | 'pred' | 'hore'
  readonly vazny?: boolean
  readonly okuliare?: boolean
  /** Čo drží: kreslí sa pri pravej ruke so stredom v dlani. */
  readonly drzi?: (s: Stetec) => void
  readonly drziVlavo?: (s: Stetec) => void
  readonly vzor?: 'kocky' | 'pasy'
}

/** Postava vysoká 66 bodov, nohy na (0, 0). */
export function clovek(s: Stetec, o: Clovek): void {
  const koza = o.pokozka ?? '#f2c49b'
  const vlasy = o.vlasy ?? '#6b4226'
  const telo = s.bok(-13, 14, sv(o.telo, 0.22), o.telo, sv(o.telo, -0.3))
  const ruka = (strana: -1 | 1, kde: 'dole' | 'pred' | 'hore', drzi?: (x: Stetec) => void) => {
    const [x, y] = kde === 'dole' ? [strana * 14, -25] : kde === 'hore' ? [strana * 17, -63] : [strana * 8, -31]
    const [lx, ly] = kde === 'dole' ? [strana * 14.5, -35] : kde === 'hore' ? [strana * 18, -47] : [strana * 15.5, -33]
    const farba = strana < 0 ? sv(o.telo, 0.14) : sv(o.telo, -0.2)
    s.ciara(`M${strana * 9} -43.5Q${lx} ${ly} ${x} ${y}`, sv(o.telo, -0.42), 7.4).ciara(`M${strana * 9} -43.5Q${lx} ${ly} ${x} ${y}`, farba, 6)
    if (drzi) s.sk(x, y, () => drzi(s))
    s.oval(x, y, 3.3, 3.3, s.stred(x, y, 3.6, sv(koza, 0.25), koza, sv(koza, -0.14)))
  }
  s.tien(26, 0, 4.5)
  if (o.plast) s.tvar('M-9-47C-15-36-18-16-17-5-8-2 8-2 17-5 18-16 15-36 9-47Z', s.bok(-17, 17, sv(o.plast, 0.14), o.plast, sv(o.plast, -0.36)))
  const topanky = o.topanky ?? '#4a3324'
  const dlheSaty = !o.nohy && !o.sukna
  if (o.nohy) {
    s.tvar('M-8.500-24H-.6L-1.400-3H-8Z', s.bok(-9, 0, sv(o.nohy, 0.16), sv(o.nohy, -0.1))).tvar('M.6-24H8.500L8-3H1.400Z', s.bok(0, 9, o.nohy, sv(o.nohy, -0.32)))
    s.tvar('M-9.500 0C-10-4-7-5.500-4-5.500-1.500-5.500-1-4-1 0Z', topanky).tvar('M1 0C1-4 1.500-5.500 4-5.500 7-5.500 10-4 10.500 0Z', sv(topanky, -0.2))
  } else {
    s.tvar('M-8 0C-8-4-5-4-3-4-1-4-1-2-1 0ZM1 0C1-3 2-4 4-4 6-4 8.500-4 9 0Z', topanky)
    const f = o.sukna ?? o.telo
    const d = o.siroka ? 'M-7-30C-20-26-25-12-24-2.500-10 1 12 1 25-2.500 25-12 20-26 7-30Z' : 'M-8-30C-12-22-14-10-14-2.500-6 0 8 0 14.500-2.500 14-10 12-22 8-30Z'
    s.tvar(d, s.bok(o.siroka ? -24 : -14, o.siroka ? 24 : 14, sv(f, 0.2), f, sv(f, -0.32)))
    s.ciara(o.siroka ? 'M-9-24C-14-16-15-8-14-3M0-26V-2M9-24C14-16 15-8 14-3' : 'M-5-22C-7-14-7-8-7-3M5-22C7-14 7-8 7-3', sv(f, -0.3), 0.9)
  }
  // trup
  s.tvar(dlheSaty ? 'M-9-46C-12-45-12-36-11-28H11C12-36 12-45 9-46 4-48-4-48-9-46Z' : 'M-9-46C-12-45-12-34-10.500-21-4-19 4-19 10.500-21 12-34 12-45 9-46 4-48-4-48-9-46Z', telo)
  if (o.vzor) s.orez(dlheSaty ? 'M-9-46C-12-45-12-36-11-28H11C12-36 12-45 9-46Z' : 'M-9-46C-12-45-12-34-10.500-21H10.500C12-34 12-45 9-46Z', () => s.ciara('M-7-48V-18M-1-48V-18M5-48V-18' + (o.vzor === 'kocky' ? 'M-14-41H14M-14-34H14M-14-27H14' : ''), sv(o.telo, 0.45), 1.3))
  if (o.zastera) s.tvar('M-6-32H6.500L9-5C4-3.500-4-3.500-8-5Z', s.bok(-8, 9, sv(o.zastera, 0.2), sv(o.zastera, -0.14)))
  if (o.opasok) s.obd(-11.3, -29.500, 22.6, 3.4, o.opasok, 1).obd(-2.200, -30, 4.400, 4.400, '#e9c25a', 1)
  if (o.golier) s.tvar('M-6-47.500C-3-43 3-43 6-47.500L4-40 0-43.500-4-40Z', o.golier)
  if (o.kravata) s.tvar('M-4-47 0-44 4-47 2-32 0-29-2-32Z', '#fff').tvar('M-1.600-44.500H1.600L2-33 0-30.500-2-33Z', o.kravata)
  if (o.plast) s.tvar('M-9.500-46.500C-4-43 4-43 9.500-46.500L8-42C3-39.500-3-39.500-8-42Z', sv(o.plast, 0.1)).oval(0, -42, 2, 2, '#f1cd62')
  ruka(-1, o.lava ?? 'dole', o.drziVlavo)
  // hlava
  const h = o.hlava ?? 'nic'
  if (o.dlhe) s.tvar('M-10-58C-12-50-11-42-9-38-3-40 3-40 9-38 11-42 12-50 10-58Z', sv(vlasy, -0.14))
  if (h === 'parochna') s.tvar('M-11-60C-14-52-13-46-10-42H10C13-46 14-52 11-60Z', '#e4e0da')
  s.obd(-3, -50, 6, 6, sv(koza, -0.16), 2)
  s.oval(0, -56, 9.4, 10, s.stred(0, -56, 11, sv(koza, 0.35), koza, sv(koza, -0.1)))
  s.oval(-9.300, -55, 1.800, 2.500, koza).oval(9.300, -55, 1.800, 2.500, sv(koza, -0.1))
  s.oval(-5.400, -52.500, 2, 1.300, 'rgb(232 110 90 / 0.3)').oval(5.400, -52.500, 2, 1.300, 'rgb(232 110 90 / 0.3)')
  s.oval(-3.300, -56, 1.150, 1.450, '#2c2430').oval(3.700, -56, 1.150, 1.450, '#2c2430')
  s.ciara('M-5.200-58.800Q-3.500-59.800-1.900-58.900M2.200-58.900Q3.800-59.800 5.400-58.800', sv(vlasy, -0.2), 1)
  s.ciara(o.vazny ? 'M-1.800-50.300H2.200' : 'M-2.300-51.200Q.2-49 2.700-51.200', '#a14e3c', 1.100)
  if (o.brada) {
    s.tvar('M-9.200-55C-9-46-5-41.500 0-41.500S9-46 9.200-55C7-52 5-52.500 3.500-52.600 1-53.600-1-53.600-3.500-52.600-5-52.500-7-52-9.200-55Z', s.bok(-9, 9, sv(o.brada, 0.16), sv(o.brada, -0.16))).ciara('M-1.800-50H2', '#8f4638', 1.100)
  }
  const vlas = 'M-9.800-55C-11.500-64-6-68 0-68S11.500-64 9.800-55C8.500-59 7-61.500 4-62 0-61-5-61.500-7-60-8.500-59-9.300-57-9.800-55Z'
  if (!['kapucna', 'parochna', 'satka', 'cepiec'].includes(h)) s.tvar(vlas, s.bok(-10, 10, sv(vlasy, 0.2), sv(vlasy, -0.2)))
  const p = o.pokryvka ?? '#8a5a34'
  const pv = () => s.bok(-12, 12, sv(p, 0.26), p, sv(p, -0.3))
  switch (h) {
    case 'fuzy': s.ciara('M0-52.800C-2-51.500-5-51.300-7-49.500M0-52.800C2-51.500 5-51.300 7-49.500', sv(vlasy, -0.1), 2); break
    case 'satka': s.tvar('M-10.500-54C-13-66-6-69 0-69S13-66 10.500-54C11-49 8-46 4-44.500-1-43.500-5-44.500-7-46-10-48-11-50-10.500-54ZM-7.600-56C-8-51-5-46.500 0-46.500S8-51 7.600-56C7-62 3-63.500 0-63.500S-7-62-7.600-56Z', pv()); s.ciara('M-7-63C-3-66 3-66 7-63', sv(p, 0.5), 1.100); break
    case 'cepiec': s.tvar('M-10.500-55C-12-67-5-69.500 0-69.500S12-67 10.500-55C9-60 5-62.500 0-62.500S-9-60-10.500-55Z', pv()).ciara('M-9.800-57C-7-62 7-62 9.800-57', '#fff', 1.800); break
    case 'kapucna': s.tvar('M-10.500-52C-14-66-5-71 1-71 8-72 13-64 11-52 12-47 7-43 0-43S-12-47-10.500-52ZM-7.600-56C-8-51-5-46.500 0-46.500S8-51 7.600-56C7-62 3-63.500 0-63.500S-7-62-7.600-56Z', pv()); break
    case 'klobuk': s.tvar('M-8-62C-8-71-5-72.500 0-72.500S8-71 8-62Z', pv()).oval(0, -62, 14.500, 3, sv(p, -0.1)).ciara('M-7.500-64.500C-3-63 3-63 7.500-64.500', sv(p, -0.55), 2); break
    case 'siroky': s.tvar('M-7-62C-7-69-4-71 0-71S7-69 7-62Z', pv()).oval(0, -62, 18, 3.800, pv()).ciara('M-6.500-64C-3-62.800 3-62.800 6.500-64', '#b5332c', 2); break
    case 'slamak': s.tvar('M-7.500-62C-7-71-4-72 0-72S7-71 7.500-62Z', s.bok(-8, 8, '#fbe3a0', '#c9973e')).oval(0, -62, 16, 3.600, s.bok(-16, 16, '#f6d98c', '#bb8836')).ciara('M-7.300-64C-3-62.600 3-62.600 7.300-64', '#a5482e', 2); break
    case 'cylinder': s.tvar('M-7.500-62 -8.500-80C-4-82 4-82 8.500-80L7.500-62Z', pv()).oval(0, -80, 8.500, 2, sv(p, 0.2)).oval(0, -62, 13, 2.800, sv(p, -0.05)); break
    case 'burinka': s.tvar('M-8-62C-9-72-4-74 0-74S9-72 8-62Z', pv()).oval(0, -62, 12.500, 2.600, sv(p, -0.1)); break
    case 'ciapka': s.tvar('M-10-61C-10-69-5-70 0-70S11-69 11-61Z', pv()).tvar('M4-62C10-63 15-61 16-59 11-59 7-59 4-60Z', sv(p, -0.3)); break
    case 'baret': s.tvar('M-11-61C-13-69-5-72 3-71 13-70 14-63 11-61 4-63-4-63-11-61Z', pv()).oval(2, -71.500, 1.500, 1.500, sv(p, -0.3)); break
    case 'koruna': s.tvar('M-9-60-10.500-71-5-66 0-74 5-66 10.500-71 9-60C4-58-4-58-9-60Z', s.bok(-10, 10, '#fff0b0', '#f0bf3c', '#b97c14')).oval(0, -63, 1.700, 1.700, '#d4453a').oval(-5, -63, 1.300, 1.300, '#4a8fd6').oval(5, -63, 1.300, 1.300, '#4a8fd6'); break
    case 'celenka': s.ciara('M-9.300-61C-4-63.500 4-63.500 9.300-61', '#e3b640', 2.600).oval(0, -62.800, 1.800, 1.800, '#c8382f'); break
    case 'prilba': s.tvar('M-10-57C-11-68-5-71 0-71S11-68 10-57C5-60-5-60-10-57Z', s.bok(-10, 10, '#f4f7fa', '#a9b4c0', '#606b7a')).tvar('M-1.500-60H1.500V-52.500H-1.500Z', '#8d98a6'); break
    case 'kuzelova': s.tvar('M-10-58C-9-66-4-70 0-78 4-70 9-66 10-58 5-60.500-5-60.500-10-58Z', s.bok(-10, 10, '#eef2f6', '#a3aebb', '#5c6775')).ciara('M-9.800-59C-5-61.300 5-61.300 9.800-59', '#d6a944', 2).tvar('M-1.400-60H1.400V-53H-1.400Z', '#8d98a6'); break
    case 'parochna': s.tvar('M-11-55C-13-67-6-71 0-71S13-67 11-55C9-61 5-63 0-62.500-5-63-9-61-11-55Z', s.bok(-11, 11, '#ffffff', '#d5d0c8')).oval(-11, -51, 3, 2.400, '#efece6').oval(11, -51, 3, 2.400, '#d5d0c8').oval(-11, -46.500, 3, 2.400, '#efece6').oval(11, -46.500, 3, 2.400, '#cbc6be'); break
    case 'vysoka': s.tvar('M-10.500-55C-13.500-67-7-76 0-76S13.500-67 10.500-55C9-61 5-63 0-62.500-5-63-9-61-10.500-55Z', s.bok(-11, 11, '#ffffff', '#d8d2c8')).ciara('M-7-68C-3-71 3-71 7-68M-8-64C-4-66 4-66 8-64', '#c4bdb1', 1).oval(-5, -71, 2.400, 2.400, '#5b9bd8').oval(-5, -71, 1, 1, '#fff6e4').oval(-10.500, -48, 2.800, 4.500, '#eeeae3').oval(10.500, -48, 2.800, 4.500, '#cdc7bd'); break
    case 'banik': s.tvar('M-10-60C-10-70-5-72 0-72S10-70 10-60Z', pv()).obd(-11, -62, 22, 3, sv(p, -0.25), 1.5).oval(0, -66, 2.800, 2.800, '#ffe38a').oval(0, -66, 7, 7, 'rgb(255 222 120 / 0.28)'); break
    case 'tonzura': s.oval(0, -66, 5.500, 2.600, sv(koza, 0.14)); break
    case 'stuha': s.ciara('M-9.300-61C-4-64 4-64 9.300-61', o.pokryvka ?? '#d4453a', 2.400); break
    case 'kulich': s.tvar('M-10.500-58C-11-70-5-72 0-72S11-70 10.500-58C5-60-5-60-10.500-58Z', pv()).obd(-11, -61.500, 22, 4.500, sv(p, 0.3), 2).oval(0, -73, 3, 3, sv(p, 0.5)); break
    case 'kapa': s.tvar('M-9.500-59C-10-69-5-70.500 0-70.500S10-69 9.500-59C4-61.500-4-61.500-9.500-59Z', pv()); break
    case 'bruska': s.tvar('M-10.500-56C-12-68-5-70.500 0-70.500S12-68 10.500-56C10-62 7-64.500-2-64.500-6-64-9.500-61-10.500-56Z', s.bok(-10, 10, sv(vlasy, 0.24), sv(vlasy, -0.14))); break
    default: break
  }
  if (o.okuliare) s.kruznica(-3.600, -56, 3, '#3b3f4a', 1.1).kruznica(4, -56, 3, '#3b3f4a', 1.1).ciara('M-.6-56H1', '#3b3f4a', 1.1)
  ruka(1, o.prava ?? 'dole', o.drzi)
}

export interface Kon {
  readonly farba?: string
  readonly hriva?: string
  readonly sedlo?: string
}
/** Kôň z boku, pozerá doprava; kohútik je asi 52 bodov nad zemou. */
export function kon(s: Stetec, { farba = '#9a6238', hriva = '#4b2d1c', sedlo }: Kon = {}): void {
  s.tien(78, 0, 7)
  const tmavy = sv(farba, -0.3)
  const noha = (x: number, zadna: boolean, f: string) =>
    s.tvar(zadna ? `M${x - 6}-34C${x - 9}-24 ${x - 3}-20 ${x - 5}-14L${x - 4}-3H${x + 1}L${x + 1}-14C${x + 4}-20 ${x + 6}-26 ${x + 6}-34Z` : `M${x - 5}-34L${x - 3}-17 ${x - 3}-3H${x + 2}L${x + 2.5}-17 ${x + 6}-34Z`, f).tvar(zadna ? `M${x - 5}-4H${x + 1}L${x + 2} 0H${x - 5}Z` : `M${x - 3.5}-4H${x + 2}L${x + 3.5} 0H${x - 3.5}Z`, '#33241d')
  noha(-20, true, tmavy)
  noha(17, false, tmavy)
  s.tvar('M-34-45C-45-44-48-30-44-12-40-15-36-24-33-36Z', hriva)
  s.tvar('M-35-42C-35-52-24-55-12-52-2-50 8-51 15-55 21-60 26-68 32-76 35-80 39-80 42-77L54-64C56-60 53-56 49-57L41-60C37-54 35-46 32-39 29-30 22-28 12-27 0-24-14-25-22-27-31-28-35-34-35-42Z', s.dole(-78, -24, sv(farba, 0.26), farba, sv(farba, -0.3)))
  s.oval(-22, -43, 9, 7, 'rgb(255 240 210 / 0.08)')
  noha(-27, true, farba)
  noha(25, false, farba)
  s.tvar('M36-80C29-79 20-66 12-52 18-51 24-55 29-62 33-68 37-72 39-79Z', hriva)
  s.tvar('M35-78 37-86 41-78Z', farba).oval(43, -69.500, 1.500, 1.700, '#1e1712').ciara('M50-60.500 53-61.500', '#3a251a', 1)
  if (sedlo) s.tvar('M-13-53C-4-50 4-50 11-53L12-38C4-35-6-35-14-38Z', s.dole(-53, -36, sv(sedlo, 0.2), sv(sedlo, -0.2))).ciara('M-14-38C-6-35 4-35 12-38', '#f0cf7a', 1.600)
  s.ciara('M43-77 40-61M44-62C38-58 24-56 14-52', '#3d2417', 1.300)
}
