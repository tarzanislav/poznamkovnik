// SPDX-License-Identifier: MPL-2.0
// Hotové stavby na začiatok. Písmená dielov sú v logika.ts, riadok je rad políčok odzadu dopredu.

import { type Sada, type Stavba, zMapy } from './logika'

export interface Predloha {
  readonly id: 'hradok' | 'vodny' | 'straz' | 'domcek' | 'mrakodrap' | 'ulica'
  readonly stavba: Stavba
}

export const PREDLOHY: Readonly<Record<Sada, readonly Predloha[]>> = {
  hrad: [
    {
      id: 'hradok',
      stavba: zMapy('hrad', [
        '.   .     .    .     .     .     .    .     t   .',
        '.   vvvcs mmc  mmc   moc   mmc   mmc  vvvcs .   t',
        't   mmc   .    .     .     .     .    mmc   .   .',
        '.   mmc   .    hohos hohos .     .    mmc   .   .',
        '.   moc   .    hohohs hohhcs .   .    moc   .   .',
        '.   mmc   .    .     .     .     t    mmc   .   .',
        '.   mmc   t    .     .     .     .    mmc   .   .',
        '.   vvvcs mmc  mmcf  bmc   mmcf  mmc  vvvcs .   .',
        '.   .     .    f     .     f     .    .     .   t',
        't   .     .    .     .     .     t    .     .   .',
      ]),
    },
    {
      id: 'vodny',
      stavba: zMapy('hrad', [
        't  .     .     .    .     .    .     .     .  t',
        '.  p     p     p    p     p    p     p     p  .',
        '.  p     vvvvs mmc  moc   mmc  vvvvs p     .  .',
        '.  p     mmc   .    .     .    mmc   p     .  .',
        '.  p     moc   .    hohohcs .  moc   p     .  .',
        '.  p     mmc   t    .     .    mmc   p     .  .',
        '.  p     vvvs  mmc  bmcf  mmc  vvvs  p     .  t',
        '.  p     p     p    pw    p    p     p     .  .',
        't  .     .     f    .     f    .     .     .  .',
        '.  t     .     .    .     .    .     t     .  .',
      ]),
    },
    {
      id: 'straz',
      stavba: zMapy('hrad', [
        '.  .  .  .  .       .     .  .  .  .',
        '.  t  .  .  .       .     .  .  t  .',
        '.  .  .  .  .       .     .  .  .  .',
        '.  .  .  hm mmc     mmc   .  .  .  .',
        '.  .  f  mmc vovovcs moc  f  .  .  .',
        '.  .  .  mc  bmc    mc    .  .  .  .',
        '.  .  .  .  .       .     .  .  .  .',
        '.  .  t  .  .       .     .  .  t  .',
        '.  .  .  .  .       .     .  .  .  .',
        '.  .  .  .  .       .     .  .  .  .',
      ]),
    },
  ],
  mesto: [
    {
      id: 'domcek',
      stavba: zMapy('mesto', [
        't  .  .  .   .   .   .  .  t  .',
        '.  .  .  .   .   .   .  .  .  .',
        '.  t  .  .   .   .   .  .  .  .',
        '.  .  .  iiz iil iil .  t  .  .',
        '.  .  .  iia iiz iz  .  .  .  .',
        '.  .  .  iz  xzt .   .  .  .  .',
        '.  t  .  .   .   .   k  .  .  .',
        '.  .  .  .   .   .   .  .  .  t',
        'r  r  r  r   r   r   r  r  r  r',
        '.  k  .  .   t   .   .  k  .  .',
      ]),
    },
    {
      id: 'mrakodrap',
      stavba: zMapy('mesto', [
        't   .    .        .         .        .     r  .    .    t',
        '.   eeez eeel     .         .        .     r  .    iiz  .',
        '.   eeea eeez     .         .        k     r  .    iiiz .',
        '.   .    .        ggggggz   gggggggl .     r  .    iiia .',
        't   .    .        ggggggggl ggggggggz .    r  .    iil  .',
        '.   xea  .        ggggggga  gggggggz .     r  .    .    t',
        '.   xez  .        .         .        k     r  k    .    .',
        'r   r    r        r         r        r     r  r    r    r',
        '.   k    .        t         .        t     r  .    xeez .',
        '.   .    t        .         .        .     r  .    xeea .',
      ]),
    },
    {
      id: 'ulica',
      stavba: zMapy('mesto', [
        't  .     .     .    .    .     .     .    .  .',
        '.  xeel  xiiz  xiia xeez xeeel xgggz xgga .  t',
        '.  xeez  xiil  xiiz xeea xeeez xgggl xggz .  .',
        '.  k     .     t    .    k     .     t    k  .',
        'r  r     r     r    r    r     r     r    r  r',
        '.  .     k     .    t    .     k     .    .  .',
        't  .     .     .    .    .     .     iiz  .  .',
        '.  eez   ez    .    t    .     .     iia  t  .',
        '.  ea    .     .    .    t     .     .    .  .',
        '.  .     .     t    .    .     .     .    .  .',
      ]),
    },
  ],
}
