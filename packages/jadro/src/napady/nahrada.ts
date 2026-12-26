// SPDX-License-Identifier: MPL-2.0
// Nápady pre náhradu jadra: rovnaké pravidlá (zaznamy.ts), údaje len v pamäti.

import { esteNieJe } from '../chyby'
import { KolekciaNahrady, type PriestorKolekcie, type Prostredie, Sklad } from '../nahrada/zaklad'
import type { Cas, Id, KamUlozit, Napad, Novy, Zmena } from '../rozhranie'
import { overNapad } from './zaznamy'

export class NapadyNahrady extends KolekciaNahrady<Napad> {
  constructor(p: Prostredie, priestor: PriestorKolekcie) {
    super(new Sklad(p), priestor, () => {
      throw esteNieJe('Nápady v rodine')
    })
  }
  override async pridaj(n: Novy<Napad>, kam?: KamUlozit): Promise<Napad> {
    overNapad(n, true)
    return super.pridaj(n, kam)
  }
  override async uprav(id: Id, zmena: Zmena<Napad>): Promise<void> {
    overNapad(zmena, false)
    await super.uprav(id, zmena)
  }
}

export function naplnNapady(k: NapadyNahrady, teraz: Cas): void {
  const DEN = 86_400_000
  const pridaj = (preddnami: number, n: Novy<Napad>): void => k.sklad.uloz({ ...k.novy(n), vytvorene: teraz - preddnami * DEN })
  pridaj(1, { text: 'Urobiť z balkóna malú záhradku: bylinky, jahody a jedna rajčina', stav: 'novy' })
  pridaj(9, { text: 'Na výročie zájsť do hvezdárne', stav: 'novy', pripomenut: teraz + 20 * DEN })
  pridaj(12, { text: 'Fotky z chaty dať do jednej knihy pre starých rodičov', stav: 'rozpracovany' })
  pridaj(47, { text: 'Naučiť sa piecť kváskový chlieb', stav: 'novy', prezrety: teraz - 40 * DEN })
  pridaj(60, { text: 'Cez leto požičať karavan a prejsť Oravu', stav: 'novy', prezrety: teraz - 50 * DEN })
  pridaj(80, { text: 'Výmena hračiek so susedmi', stav: 'hotovy' })
}
