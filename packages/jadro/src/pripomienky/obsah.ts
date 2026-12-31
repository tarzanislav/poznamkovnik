// SPDX-License-Identifier: MPL-2.0
//
// Čo je v balíku upozornenia (0009 B1) a podľa čoho sa pozná, že ho server už má.

import { type Bajty, DLZKA_TEXTU_UPOZORNENIA, type IdBudika, type IdHex, naHex, textNaBajty } from '@poznamkovnik/protokol'
import type { Cas, TextUpozornenia, TextyUpozorneni, Upozornenie } from '../rozhranie'
import { hmac } from '../sifrovanie/primitiva'
import type { Odber } from '../ucet/dokument'
import { jeTiche, kamVedie } from './plan'

/** Kľúč zvončeka nákupu (0019). Ten istý balík zvoní viackrát, preto sa naň pomocný skript pozerá inak než na pripomienku. */
export const NAKUP = 'nakup'
/** Kľúč zvončeka pridelenej pripomienky (0022); správa sa rovnako. */
export const PRIDELENE = 'pridelene'
/** Kľúč výzvy „Otvor Poznámkovník“; v zázname o tom, čo zaznelo, nič neznamená. */
export const VYZVA = 'vyzva'
/** Tvar deklaratívneho Web Push: iPhone ho ukáže, aj keď pomocný skript zlyhá. */
const DEKLARATIVNY = 8030
/** Dlhší názov by sa v upozornení aj tak neukázal celý. */
const [NADPIS, TEXT] = [120, 240]

/** Jedna vec na zozname servera; bez `u` je to výzva. */
export interface Budik {
  readonly id: IdBudika
  readonly kedy: Cas
  readonly u?: Upozornenie
}

/**
 * Id závisí len od toho, čoho sa upozornenie týka a komu ide, nie od slov, ktoré z toho aplikácia poskladá: dve
 * zariadenia s rôznou verziou by si inak zoznam prepisovali dookola. Bez kľúča účtu z neho nikto nič nevyčíta.
 */
export function budik(kluc: Uint8Array, zariadenie: IdHex, odber: Pick<Odber, 'adresa' | 'od' | 'jazyk'>, skryty: boolean, kedy: Cas, u: Upozornenie | undefined): Budik {
  const veci = u?.polozky.map((p) => [
    p.co, p.zaznam.id, skryty ? '' : p.zaznam.nazov, p.vyskyt.datum, p.vyskyt.cas ?? '',
    // Z týchto údajov sa skladá veta o narodeninách; po ich zmene treba nový balík.
    ...(p.co === 'den' ? [p.zaznam.druh, p.zaznam.ticho, ...(skryty ? [] : [p.zaznam.rok ?? 0, p.zaznam.maDarcek])] : []),
  ])
  const co = JSON.stringify([1, zariadenie, odber.adresa, odber.od, odber.jazyk, skryty, kedy, u?.kluc ?? VYZVA, u?.uroven ?? 1, veci ?? []])
  return { id: naHex(hmac(kluc, textNaBajty(co)).subarray(0, 8)), kedy, ...(u === undefined ? {} : { u }) }
}

/** Text balíka; dlhý názov sa skráti tak, aby sa balík zmestil do pevnej dĺžky. */
export function obsahBalika(b: Budik, odber: Pick<Odber, 'povod' | 'jazyk' | 'pasmo'>, skryty: boolean, texty: Omit<TextyUpozorneni, 'telefon'>): Bajty {
  const { nadpis, text } = b.u === undefined ? texty.vyzva : texty.upozornenie(b.u, { pasmo: odber.pasmo, skryty })
  const casti = kamVedie(b.u)
  const kam = casti.length === 0 ? '' : `#/${casti.join('/')}`
  const ticho = b.u !== undefined && jeTiche(b.u)
  const poskladaj = (n: number, t: number): Bajty =>
    textNaBajty(JSON.stringify({
      web_push: DEKLARATIVNY,
      // Na iPhone ho smie pred ukázaním prevziať pomocný skript: doplní „Zmeškané“ a zapamätá si, čo zaznelo.
      mutable: true,
      notification: {
        title: skrat(nadpis, n), body: skrat(text, t), lang: odber.jazyk, navigate: `${odber.povod}/${kam}`, tag: b.u?.kluc ?? VYZVA,
        ...(ticho ? { silent: true } : {}),
        data: { kluc: b.u?.kluc ?? VYZVA, kedy: b.kedy, zmeskane: texty.zmeskane },
      },
    }))
  for (let [n, t] = [NADPIS, TEXT]; ; [n, t] = [n - (t < 20 ? 10 : 0), Math.max(0, t - 20)]) {
    const von = poskladaj(n, t)
    if (von.length < DLZKA_TEXTU_UPOZORNENIA) return von
  }
}

/** Zvonček; bez času, lebo server ho odovzdá, až keď niekto niečo pridá alebo pridelí. `kam` je obrazovka, ktorú otvorí. */
export const obsahZvonceka = (odber: Pick<Odber, 'povod' | 'jazyk'>, { nadpis, text }: TextUpozornenia, { kluc, kam }: { readonly kluc: string; readonly kam: string }): Bajty =>
  textNaBajty(JSON.stringify({
    web_push: DEKLARATIVNY,
    mutable: true,
    notification: { title: skrat(nadpis, NADPIS), body: skrat(text, TEXT), lang: odber.jazyk, navigate: `${odber.povod}/#/${kam}`, tag: kluc, renotify: true, data: { kluc } },
  }))

function skrat(text: string, najviac: number): string {
  const znaky = [...text]
  return znaky.length <= najviac ? text : `${znaky.slice(0, Math.max(0, najviac - 1)).join('').trimEnd()}…`
}
