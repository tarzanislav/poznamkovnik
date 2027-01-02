// SPDX-License-Identifier: MPL-2.0
// Kto v ktorej dobe stojí: postavy so šatami a s tým, čo držia.

import { clovek, type Clovek, kon } from './ludia'
import { plamen, type Vec } from './stavby'
import type { Stetec } from './stetec'

const osoba = (o: Clovek, w = 44, h = 76, navyse?: (s: Stetec) => void): Vec => ({ w, h, zije: true, k: (s) => (navyse?.(s), clovek(s, o)) })
const dieta = (o: Clovek): Vec => ({ w: 34, h: 54, zije: true, k: (s) => void s.sk(0, 0, () => clovek(s, o), 0.74) })

const palica = (s: Stetec) => s.ciara('M0 31V-36', '#7b5332', 3)
const kopija = (s: Stetec) => s.ciara('M0 31V-44', '#7b5332', 2.6).tvar('M-3-43 0-56 3-43 0-40Z', s.bok(-3, 3, '#f2f5f8', '#7c8896'))
const kniha = (f: string) => (s: Stetec) => s.tvar('M-8-7C-4-9-1-8 0-6 1-8 5-9 8-7V5C5 3 1 4 0 6-1 4-5 3-8 5Z', '#fff6de', f, 1.6).ciara('M0-6V5M-6-4H-2M-6-1H-2M2-4H6M2-1H6', '#9a7a52', 0.8)
const klucik = (s: Stetec) => s.sk(0, -2, () => s.kruznica(0, -5, 4, '#a87414', 4).ciara('M0-9V-24M0-23H5M0-18H4', '#a87414', 4.600).kruznica(0, -5, 4, '#ffe28a', 2.200).ciara('M0-9V-24M0-23H5M0-18H4', '#ffe28a', 2.600), 1, 1, 0.16)
const kosik = (s: Stetec) => s.ciara('M-8 2C-7-9 7-9 8 2', '#8a5f34', 1.8).tvar('M-10 1H10L8 11H-8Z', s.bok(-10, 10, '#dcae6c', '#8f6230')).oval(-4, 0, 3.400, 3, '#d8523f').oval(3, -0.5, 3.400, 3, '#e8b53c')
const kufor = (s: Stetec) => s.ciara('M-4 2V-2H4V2', '#4a2f1e', 1.800).obd(-12, 2, 24, 17, s.dole(2, 19, '#b97a48', '#77462a'), 2).obd(-8, 2, 2.4, 17, '#4f301e').obd(5, 2, 2.4, 17, '#4f301e')
const noviny = (s: Stetec) => s.sk(0, 0, () => s.obd(-9, -8, 18, 15, '#fbf6e8', 0.8).obd(-7, -6, 14, 2.600, '#4b4452').ciara('M-7-1H-1M-7 1.500H-1M-7 4H-1M2-1H7M2 1.500H7M2 4H7', '#8b8490', 0.8))

export const LUDIA = {
  kelt: osoba({ telo: '#5f8f6a', vzor: 'kocky', nohy: '#a8693c', plast: '#b5483a', vlasy: '#c98a3e', hlava: 'fuzy', opasok: '#5b3920', prava: 'pred', drzi: palica }),
  hrnciar: { w: 92, h: 74, zije: false, k: (s) => {
    clovek(s, { telo: '#c4633e', sukna: '#4d7f8c', vlasy: '#b0702e', dlhe: true, hlava: 'stuha', pokryvka: '#e7b94a', zastera: '#e9dab8', prava: 'pred', lava: 'pred' })
    s.sk(27, 0, () => {
      s.tien(34).obd(-3, -18, 6, 18, '#6d4828').oval(0, -3, 15, 4, s.bok(-15, 15, '#b98552', '#5f3d22')).oval(0, -19, 15, 4.200, s.bok(-15, 15, '#d9a86c', '#7a5230'))
      s.tvar('M-7-20C-13-28-10-36-5-38L-6-43H6L5-38C10-36 13-28 7-20Z', s.bok(-11, 11, '#f0a878', '#c0663e', '#7c3a24')).oval(0, -43, 6, 1.800, '#5f2f22').ciara('M-10.500-30C-4-28 4-28 10.500-30M-9-34C-4-32 4-32 9-34', '#f9d9b0', 1.100)
    })
    s.sk(-30, 0, () => s.tvar('M-7 0C-11-8-8-14-4-16H4C8-14 11-8 7 0Z', s.bok(-9, 9, '#8f6a58', '#3f2c2c')))
  } },
  samo: osoba({ telo: '#3f6f9a', nohy: '#6d4b34', plast: '#8c3b36', vlasy: '#5b3a24', brada: '#5b3a24', hlava: 'kapa', pokryvka: '#7a5a3a', opasok: '#3f2a1c', prava: 'pred', drzi: (s) => s.ciara('M-2-3V4M2-3V4', '#c9b08a', 1).tvar('M-5 3C-7 9-5 13 0 13S7 9 5 3Z', s.bok(-6, 6, '#d6a962', '#85592c')) }),
  slovan: osoba({ telo: '#d8c398', nohy: '#8c6a4a', opasok: '#a63d32', vlasy: '#b98a4a', brada: '#a87738', hlava: 'kuzelova', prava: 'pred', drzi: kopija, lava: 'pred', drziVlavo: (s) => s.oval(-3, 5, 12.5, 13, s.stred(-3, 5, 14, '#e07a54', '#b3402f', '#6d231f')).kruznica(-3, 5, 11.5, '#ead2a0', 1.600).oval(-3, 5, 3.600, 3.600, s.stred(-3, 5, 4, '#fff', '#8d98a6')) }),
  slovanka: osoba({ telo: '#f1e4c8', sukna: '#a84a3a', zastera: '#efe3c4', vlasy: '#c99a52', dlhe: true, hlava: 'celenka', opasok: '#476f8a', prava: 'pred', drzi: kosik }),
  solunski: { w: 84, h: 78, zije: true, k: (s) => {
    s.sk(-17, 0, () => clovek(s, { telo: '#3c3a4c', vlasy: '#4a3a34', brada: '#4a3a34', hlava: 'kapucna', pokryvka: '#34323f', prava: 'pred', lava: 'pred', drzi: kniha('#a8432f') }))
    s.sk(19, 0, () => clovek(s, { telo: '#efe5d0', plast: '#8f6a3a', vlasy: '#8b8078', brada: '#cfc8bc', hlava: 'tonzura', prava: 'pred', drzi: (q) => q.ciara('M0 31V-34', '#8a5f34', 2.600).ciara('M0-34V-46M-5-41H5', '#e3b646', 2.600) }))
  } },
  svatopluk: osoba({ telo: '#9c3434', nohy: '#5b4a5a', plast: '#2f5d7c', vlasy: '#7a5430', brada: '#7a5430', hlava: 'celenka', opasok: '#3f2a1c', prava: 'pred', drzi: (s) => s.ciara('M0 2V-34', '#f0f4f8', 3.600).ciara('M1 0V-33', '#8b97a5', 1.200).ciara('M-7 2H7M0 2V8', '#d9a62f', 2.800) }),
  rytier: osoba({ telo: '#b9c3ce', nohy: '#8f9aa8', topanky: '#5f6a78', hlava: 'prilba', plast: '#3f6ea6', opasok: '#5b3920', vlasy: '#6b4226', prava: 'pred', drzi: kopija, lava: 'pred', drziVlavo: (s) => s.tvar('M-14-9H8C9 6 4 14-3 19-10 14-15 6-14-9Z', s.bok(-14, 9, '#f4d06a', '#c68a1e')).tvar('M-14-9H-3V19C-10 14-15 6-14-9Z', 'rgb(255 255 255 / 0.25)') }, 56),
  panistredovek: osoba({ telo: '#8a4f8e', vlasy: '#8a5a2e', hlava: 'cepiec', pokryvka: '#f1e8dc', opasok: '#d9a93c', golier: '#f1e8dc', prava: 'pred', drzi: kosik }),
  trhovnik: osoba({ telo: '#c47a34', nohy: '#5d6b4a', zastera: '#efe4cc', vlasy: '#5b3a24', hlava: 'kapucna', pokryvka: '#5d7f4a', prava: 'hore' }),
  trhovnicka: osoba({ telo: '#4a7f92', sukna: '#8f4a3c', zastera: '#f4ead2', vlasy: '#6b4226', hlava: 'satka', pokryvka: '#f0e6d2', lava: 'pred' }),
  sedliakstary: osoba({ telo: '#9a7a4e', nohy: '#6a7a8a', opasok: '#4a3324', vlasy: '#8a5a2e', hlava: 'slamak', prava: 'pred', drzi: palica }),
  karol: osoba({ telo: '#a3302f', plast: '#d9a93c', vlasy: '#5b3a24', brada: '#5b3a24', hlava: 'koruna', opasok: '#e3b646', prava: 'pred', lava: 'pred', drziVlavo: (s) => s.oval(0, -4, 5.500, 5.500, s.stred(0, -4, 6, '#fff2b8', '#e6b032', '#9a640e')).ciara('M0-10V-16M-3-13H3', '#e6b032', 2), drzi: (s) => s.ciara('M0 20V-20', '#e6b032', 2.600).oval(0, -22, 3, 3, '#ffe28a') }, 48, 80),
  ucenec: osoba({ telo: '#34506f', vlasy: '#8a5a2e', hlava: 'baret', pokryvka: '#a33a34', golier: '#f4ead2', prava: 'pred', drzi: kniha('#3f6f54') }),
  kazatel: { w: 74, h: 104, zije: false, k: (s) => {
    s.tien(58, 0, 8)
    s.sk(0, -27, () => clovek(s, { telo: '#2f2c38', vlasy: '#6b4a30', brada: '#6b4a30', hlava: 'baret', pokryvka: '#2f2c38', golier: '#f4ead2', prava: 'hore', lava: 'pred', vazny: true }))
    s.tvar('M-28-52H28L22 0H-22Z', '#5b3920').orez('M-28-52H28L22 0H-22Z', () => s.dosky(-28, -52, 56, 52, '#a06a3c', { sirka: 8 }).obd(-28, -52, 56, 52, s.bok(-28, 28, 'rgb(255 240 205 / 0.3)', 'rgb(30 20 50 / 0.42)')))
    s.obd(-32, -56, 64, 7, s.dole(-56, -49, '#d6a066', '#85552c'), 2).tvar('M-20-56-14-63H16L22-56Z', '#fff6de').ciara('M0-62V-56M-12-60H-3M4-60H13', '#9a7a52', 0.9)
  } },
  remeselnik: osoba({ telo: '#b5683a', nohy: '#54606f', zastera: '#d9c6a0', vlasy: '#6b4226', hlava: 'kapucna', pokryvka: '#8a3f36' }),
  banik: osoba({ telo: '#e9e2d2', nohy: '#3a3f4c', topanky: '#26232a', zastera: '#3c3434', vlasy: '#5b3a24', hlava: 'banik', pokryvka: '#4b5a48', prava: 'pred', drzi: (s) => s.ciara('M0 10V-22', '#8a5f34', 2.800).tvar('M-11-20C-5-25 5-25 11-20L9-17C4-20-4-20-9-17Z', s.bok(-11, 11, '#dfe6ec', '#66717e')), lava: 'pred', drziVlavo: (s) => s.ciara('M0 0V5', '#55504a', 1.400).obd(-4, 5, 8, 9, '#55504a', 2).oval(0, 9, 2.600, 3, '#ffdf7e').oval(0, 9, 9, 9, 'rgb(255 214 110 / 0.25)') } as Clovek),
  cisarovna: osoba({ telo: '#3f6fa8', sukna: '#4a7fbc', siroka: true, vlasy: '#e4e0da', hlava: 'vysoka', golier: '#fff6e4', pokozka: '#f8d6b8', prava: 'pred', drzi: (s) => s.sk(4, 0, () => s.obd(-8, -11, 16, 20, '#fdf4dc', 1).ciara('M-5-7H5M-5-4H5M-5-1H3', '#9a7a52', 0.9).oval(3, 5, 2.800, 2.800, '#b8352c')) }, 62, 84),
  ucitel: osoba({ telo: '#6a5240', nohy: '#e6dcc6', topanky: '#2c2430', hlava: 'parochna', golier: '#ffffff', prava: 'hore', drzi: (s) => s.ciara('M0 2 14-16', '#8a5f34', 2) }),
  ziak: dieta({ telo: '#5f8f6a', nohy: '#8c6a4a', golier: '#fff6e4', vlasy: '#c98a3e', hlava: 'bruska', prava: 'pred', drzi: (s) => s.obd(-7, -8, 15, 12, '#7a5230', 1.200).obd(-5.500, -6.500, 12, 9, '#3a4450').ciara('M-3-3Q0-6 2-3T6-3', '#f4f4f4', 1) }),
  ziacka: dieta({ telo: '#c0504a', zastera: '#f4ead2', vlasy: '#6b4226', dlhe: true, hlava: 'stuha', pokryvka: '#e7b94a' }),
  bernolak: osoba({ telo: '#33303c', vlasy: '#d9d4ca', hlava: 'parochna', golier: '#ffffff', prava: 'pred', drzi: kniha('#35628f') }),
  stur: osoba({ telo: '#3d4f6a', nohy: '#6f675e', topanky: '#2c2430', vlasy: '#4a3222', brada: '#4a3222', hlava: 'bruska', golier: '#ffffff', kravata: '#2c2430', prava: 'hore', lava: 'pred', drziVlavo: noviny }),
  sedliak: { w: 76, h: 88, zije: true, k: (s) => {
    s.sk(-23, 0, () => { for (const [x, f] of [[-6, '#d9a33c'], [5, '#e9bb55'], [0, '#f2cd72']] as const) s.tvar(`M${x - 4} 0C${x - 2}-14 ${x - 7}-24 ${x - 9}-34L${x} -30 ${x + 9}-34C${x + 7}-24 ${x + 2}-14 ${x + 4} 0Z`, f); s.ciara('M-9-13C-3-11 3-11 9-13', '#a86f24', 2.400) })
    clovek(s, { telo: '#f6efdf', nohy: '#f0e6cf', topanky: '#5b3920', opasok: '#7a3f28', vlasy: '#6b4226', hlava: 'klobuk', pokryvka: '#3f3a3c', prava: 'pred', drzi: (q) => q.ciara('M0 31C-2 8 1-12 3-38', '#8a5f34', 2.600).tvar('M3-38C14-46 27-42 33-30 24-37 14-37 3-34Z', s.bok(3, 33, '#f4f7fa', '#8894a2')) })
  } },
  panidedina: osoba({ telo: '#f6efdf', sukna: '#33508c', siroka: true, zastera: '#f6efdf', vlasy: '#8a5a2e', hlava: 'satka', pokryvka: '#c73e36', lava: 'pred' }, 58),
  vystahovalec: osoba({ telo: '#7a5a40', nohy: '#4c4a52', vlasy: '#5b3a24', hlava: 'ciapka', pokryvka: '#5b5550', golier: '#efe4cc', prava: 'dole', drzi: kufor, lava: 'hore' }, 60),
  pani1900: osoba({ telo: '#b65a6a', sukna: '#8f3f52', vlasy: '#6b4226', hlava: 'siroky', pokryvka: '#f0e2c6', golier: '#fff6e4' }, 52),
  pan1900: osoba({ telo: '#3c4454', nohy: '#6a6a72', topanky: '#26232a', vlasy: '#4a3222', hlava: 'cylinder', pokryvka: '#2f2f3a', golier: '#ffffff', kravata: '#a33a34', prava: 'pred', drzi: (s) => s.ciara('M0 31V-2', '#4a2f1e', 2.400).oval(0, -3, 2.400, 2.400, '#e6c14f') }, 48, 84),
  pan1918: osoba({ telo: '#5a5046', nohy: '#413c42', topanky: '#26232a', vlasy: '#4a3222', hlava: 'burinka', pokryvka: '#332f36', golier: '#ffffff', kravata: '#35508c', prava: 'hore', drzi: (s) => s.ciara('M0 4V-24', '#c9a06a', 1.800).obd(0, -24, 16, 5, '#ffffff').obd(0, -19, 16, 5, '#d13c38') }, 60, 92),
  zena1918: osoba({ telo: '#4f7f76', sukna: '#3f665f', vlasy: '#8a5a2e', hlava: 'klobuk', pokryvka: '#d9c08a', golier: '#fff6e4', prava: 'pred', drzi: (s) => s.obd(-5, -9, 10, 13, '#fffdf4', 0.8).ciara('M-3-5H3M-3-2H3', '#8b8490', 0.9) }),
  robotnik: osoba({ telo: '#4b617a', nohy: '#4c4a52', vlasy: '#5b3a24', hlava: 'ciapka', pokryvka: '#6f675e', prava: 'hore' }),
  chlapec1918: dieta({ telo: '#a86b3e', nohy: '#4c4a52', vlasy: '#8a5a2e', hlava: 'ciapka', pokryvka: '#55606f', prava: 'hore', drzi: noviny }),
  partizan: osoba({ telo: '#6a6a50', nohy: '#54503f', topanky: '#332a26', vlasy: '#4a3222', hlava: 'kulich', pokryvka: '#5b4a3c', opasok: '#3f2a1c', vazny: true }),
  zena1944: osoba({ telo: '#6f5a5a', sukna: '#57474a', vlasy: '#5b3a24', hlava: 'satka', pokryvka: '#a89a8c', vazny: true, prava: 'pred', drzi: (s) => s.tvar('M-7 0C-8 8-5 11 0 11S8 8 7 0Z', s.bok(-7, 7, '#c9c2b4', '#7a7468')).ciara('M-7 0C-5-7 5-7 7 0', '#8a8478', 1.400) }),
  muz1968: osoba({ telo: '#d9d2c2', nohy: '#54606f', topanky: '#33303a', vlasy: '#5b3a24', hlava: 'bruska', golier: '#ffffff', vazny: true }),
  zena1968: osoba({ telo: '#d27a5a', sukna: '#5f7f9a', vlasy: '#3f2a20', dlhe: true, hlava: 'bruska', vazny: true }),
  kluce: osoba({ telo: '#35628f', nohy: '#4a5570', topanky: '#e9e4da', vlasy: '#8a5a2e', dlhe: true, hlava: 'kulich', pokryvka: '#c94f4a', golier: '#f2c14e', prava: 'hore', drzi: klucik }),
  student89: osoba({ telo: '#7a5a8c', nohy: '#3f5a86', topanky: '#e9e4da', vlasy: '#4a3222', okuliare: true, hlava: 'bruska', golier: '#d9d2c2', lava: 'hore', drziVlavo: klucik }),
  dedo89: osoba({ telo: '#6f675e', nohy: '#4c4a52', vlasy: '#cfcac0', hlava: 'kapa', pokryvka: '#4a5a4a', golier: '#a33a34', prava: 'hore', drzi: klucik }),
  cestovatel: osoba({ telo: '#3f9a8a', nohy: '#35508c', topanky: '#f2f2ee', vlasy: '#5b3a24', hlava: 'bruska', lava: 'hore', prava: 'dole', drzi: (s) => s.obd(-7, 6, 14, 17, s.bok(-7, 7, '#ffb44a', '#d9702c'), 3).ciara('M-3 6V0H3V6', '#55606f', 1.600) }, 54),
  cestovatelka: osoba({ telo: '#f0b23c', nohy: '#4a5570', topanky: '#f2f2ee', vlasy: '#3a2620', dlhe: true, pokozka: '#d9a074', hlava: 'bruska', prava: 'hore' }),
  moderny: osoba({ telo: '#e8574c', nohy: '#35508c', topanky: '#f2f2ee', vlasy: '#8a5a2e', hlava: 'bruska' }),
  babka: osoba({ telo: '#8c6a9a', sukna: '#6a5a72', vlasy: '#d9d4cc', hlava: 'bruska', okuliare: true, zastera: '#f0d9b0' }),
  jazdec: { w: 104, h: 116, k: (s) => {
    kon(s, { farba: '#e8e2d8', hriva: '#b9b0a4', sedlo: '#35628f' })
    s.sk(-3, -28, () => clovek(s, { telo: '#9fabba', nohy: '#8f9aa8', hlava: 'prilba', plast: '#b5332c', prava: 'pred', drzi: (q) => q.ciara('M0 24V-44', '#7b5332', 2.600).tvar('M-3-43 0-54 3-43Z', '#dfe6ec') }))
    // Noha v strmeni a pokrývka zakryjú postavičke nohy, aby v sedle naozaj sedela.
    s.tvar('M-20-53C-8-50 4-50 15-53L17-33C6-28-12-28-22-33Z', s.dole(-53, -28, '#5b93c4', '#2f5f8c')).ciara('M-22-33C-12-28 6-28 17-33', '#f0cf7a', 1.800)
    s.ciara('M-1-51C2-42 2-36 1-27', '#6a7684', 8.600).ciara('M-1-51C2-42 2-36 1-27', '#aab6c2', 6.800).tvar('M-3-27H5C9-26 11-24 11-20H-3Z', '#3a2c28').ciara('M-4-19H11', '#d9a93c', 1.800)
  } },
  ohnisko: { w: 46, h: 44, k: (s) => void s.tien(38).tvar('M-16 0-10-6 14 0 10 3ZM16 0 10-6-14 0-10 3Z', '#6d4828').oval(-15, 0, 5, 3.500, '#a79c8c').oval(15, 0, 5, 3.500, '#7f7468').oval(0, 2, 6, 3.200, '#948a7c'), z: (s, t) => plamen(s, t, 0, -2, 1.4) },
} satisfies Record<string, Vec>
