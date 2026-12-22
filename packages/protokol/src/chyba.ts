// SPDX-License-Identifier: MPL-2.0

/**
 * Prečo dekodér údaj odmietol:
 * - `poskodene`: nezmyselné alebo nadbytočné bajty, zlý typ poľa, neznáme pole;
 * - `velke`: prekročený limit z `konstanty.ts`;
 * - `verzia`: údaj je z novšej verzie (neznáma `verzia` alebo `druh`); klient ho odloží (0002 §7);
 * - `neznamy_typ`: neznámy typ správy; prijímateľ ho ignoruje a spojenie nezatvára (0002 §7).
 */
export type DovodOdmietnutia = 'poskodene' | 'velke' | 'verzia' | 'neznamy_typ'

export class ChybaProtokolu extends Error {
  readonly dovod: DovodOdmietnutia
  constructor(dovod: DovodOdmietnutia, sprava: string) {
    // Do textu chyby nikdy nejde obsah správy, len názov poľa.
    super(sprava)
    this.name = 'ChybaProtokolu'
    this.dovod = dovod
  }
}

export const poskodene = (co: string): ChybaProtokolu => new ChybaProtokolu('poskodene', co)
export const velke = (co: string): ChybaProtokolu => new ChybaProtokolu('velke', co)
