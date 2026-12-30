// SPDX-License-Identifier: MPL-2.0
import { sPoctom, tvar } from '../mnozne'
import type { TextyFotiek } from './sk'

export const cs: TextyFotiek = {
  vidiRodina: 'Rodina uvidí zmenšenou fotku. Větší zůstává jen v tomto zařízení.',
  vidiaDospeli: 'Dospělí uvidí zmenšenou fotku. Větší zůstává jen v tomto zařízení.',
  vidimJa: 'Na tvých dalších zařízeních bude zmenšená fotka. Větší zůstává jen v tomto.',
  zmensena: 'Tohle je zmenšená fotka. Větší je v zařízení, kde vznikla.',
  lenTu: 'Tahle fotka je jen v tomto zařízení. Nikdo jiný ji nevidí.',
  bezMiesta: 'Tahle fotka je zatím jen tady, místo na fotky je plné. Až se uvolní, odejde sama.',
  neprisla: 'Fotka sem ještě nedorazila.',
  inde: 'Fotka je uložená jen v zařízení, kde vznikla.',

  otvorit: (n, spolu) => (spolu === 1 ? 'Otevřít fotku' : `Otevřít fotku ${n} z ${spolu}`),
  poradie: (n, spolu) => (spolu === 1 ? 'Fotka' : `Fotka ${n} z ${spolu}`),
  priblizit: 'Přiblížit',
  oddialit: 'Oddálit',
  otocit: 'Otočit doprava',
  ulozit: 'Uložit fotku',
  ulozena: 'Fotka je uložená',
  dalsia: 'Další fotka',
  predosla: 'Předchozí fotka',
  poslatRodine: 'Ukázat i rodině',
  poslatDospelym: 'Ukázat i dospělým',
  poslatMne: 'Poslat i na moje zařízení',
  poslana: 'Fotka se posílá ostatním',

  odstranit: 'Odstranit fotku',
  odstranitOtazka: 'Odstranit fotku?',
  odstranitText: 'Zmizí i ostatním a nejde vrátit.',

  fotkaReceptu: 'Fotka receptu',
  pridat: 'Přidat fotku',
  vybrat: 'Vybrat fotku',
  odfotitInu: 'Vyfotit jinou',
  vybratInu: 'Vybrat jinou',
  vymenitOtazka: 'Vyměnit fotku?',
  vymenitText: 'Dosavadní zmizí i ostatním a nejde vrátit.',
  vymenit: 'Vyměnit',

  neotvorila: 'Fotku se nepovedlo otevřít. Zkus ji znovu vyfotit nebo vyber jinou.',
  naraz: (n) => `Najednou ${tvar(n, 'jde', 'jdou', 'jde')} přidat nejvýš ${sPoctom(n, 'fotka', 'fotky', 'fotek')}. Zbylé přidej potom.`,
  vPoznamke: (n) => `V poznámce může být nejvýš ${sPoctom(n, 'fotka', 'fotky', 'fotek')}.`,
  lenObrazky: 'Sem jdou přidat jen fotky a obrázky.',
  plno: 'Místo na fotky je plné. Fotka zůstala v tomto zařízení a ostatním odejde, až se místo uvolní.',
  plnoRada: 'Pomůže odstranit staré fotky z poznámek a receptů. Místo se uvolní po 30 dnech.',
}
