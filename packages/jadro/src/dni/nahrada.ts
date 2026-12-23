// SPDX-License-Identifier: MPL-2.0
// Dôležité dni a darčeky pre náhradu jadra: rovnaké pravidlá (zaznamy.ts), údaje len v pamäti. Mená sú vymyslené.

import { esteNieJe } from '../chyby'
import { KolekciaNahrady, type Prostredie, type PriestorKolekcie, Sklad } from '../nahrada/zaklad'
import { datumZoDna, naMiestny, pasmoZariadenia } from '../pripomienky/cas'
import type { Cas, Darcek, Id, KamUlozit, KolekciaPlanov, Ludia, Novy, Osoba, PlanDarcekov, Prilezitost, StavDarceka, Zaznam, Zmena } from '../rozhranie'
import { overDarcek, overOsobu, overPlan, overPrilezitost } from './zaznamy'

type Over = (z: Readonly<Record<string, unknown>>, nova: boolean) => void

class KolekciaLudi<T extends Zaznam> extends KolekciaNahrady<T> {
  constructor(p: Prostredie, priestor: PriestorKolekcie, readonly over: Over) {
    // Osoby a darčeky sú len v súkromnom priestore, niet ich kam presunúť.
    super(new Sklad(p), priestor, () => {
      throw esteNieJe('Dôležité dni v rodine')
    })
  }
  override async pridaj(n: Novy<T>, kam?: KamUlozit): Promise<T> {
    this.over(n, true)
    return super.pridaj(n, kam)
  }
  override async uprav(id: Id, zmena: Zmena<T>): Promise<void> {
    this.over(zmena, false)
    await super.uprav(id, zmena)
  }
}

class PlanyNahrady extends KolekciaLudi<PlanDarcekov> implements KolekciaPlanov {
  zmenOsoby(id: Id, zmena: Readonly<Record<Id, StavDarceka | 'bez' | null>>): Promise<void> {
    return this.sklad.p.zapis(() => {
      const osoby = Object.entries({ ...this.sklad.najdi(id).osoby, ...zmena }).filter((x): x is [Id, StavDarceka | 'bez'] => x[1] !== null)
      this.sklad.zmen(id, { osoby: Object.fromEntries(osoby) })
    })
  }
}

export class LudiaNahrady implements Ludia {
  readonly osoby: KolekciaNahrady<Osoba>
  readonly prilezitosti: KolekciaNahrady<Prilezitost>
  readonly darceky: KolekciaNahrady<Darcek>
  readonly plany: PlanyNahrady

  constructor(p: Prostredie, priestor: PriestorKolekcie) {
    this.osoby = new KolekciaLudi(p, priestor, overOsobu)
    this.prilezitosti = new KolekciaLudi(p, priestor, overPrilezitost)
    this.darceky = new KolekciaLudi(p, priestor, overDarcek)
    this.plany = new PlanyNahrady(p, priestor, overPlan)
  }
}

export function naplnLudi(l: LudiaNahrady, teraz: Cas): void {
  const dnes = naMiestny(pasmoZariadenia(), teraz).den
  const den = (o: number): string => datumZoDna(dnes + o).slice(5)
  const rok = Number(datumZoDna(dnes).slice(0, 4))
  const pridaj = <T extends Zaznam>(k: KolekciaNahrady<T>, n: Novy<T>): Id => {
    const z = k.novy(n)
    k.sklad.uloz({ ...z, vytvorene: teraz - 90 * 86_400_000 })
    return z.id
  }
  const katka = pridaj(l.osoby, { meno: 'Katka', vztah: 'sestra', narodeniny: den(1), rok_narodenia: rok - 41, krajina_menin: 'SK', meniny: '11-25', velkosti: 'topánky 38, tričko M' })
  const peter = pridaj(l.osoby, { meno: 'Peter', vztah: 'brat', narodeniny: den(23), rok_narodenia: rok + (den(23) < den(0) ? 1 : 0) - 50, krajina_menin: 'SK', meniny: '06-29' })
  const eva = pridaj(l.osoby, { meno: 'Eva', vztah: 'kolegyňa', krajina_menin: 'SK', meniny: '12-24' })
  pridaj(l.osoby, { meno: 'Stará mama', narodeniny: den(9), pamiatka: true })
  pridaj(l.prilezitosti, { druh: 'vyrocie', nazov: 'Výročie svadby', den: den(41), rok: rok + (den(41) < den(0) ? 1 : 0) - 15 })
  const minuly = pridaj(l.plany, { sezona: `Vianoce ${rok - 1}`, osoby: { [katka]: 'bez', [peter]: 'bez', [eva]: 'bez' } })
  const plan = pridaj(l.plany, { sezona: `Vianoce ${rok}`, rozpocet: 30_000, mena: 'EUR', osoby: { [katka]: 'bez', [peter]: 'bez' } })
  pridaj(l.darceky, { osoba: katka, plan: minuly, nazov: 'Kniha o vtákoch', stav: 'odovzdane', rok: rok - 1, cena: 1890, mena: 'EUR' })
  pridaj(l.darceky, { osoba: katka, plan, nazov: 'Teplé papuče', stav: 'kupene', rok, cena: 2490, mena: 'EUR' })
  pridaj(l.darceky, { osoba: katka, nazov: 'Hrnček na čaj', stav: 'napad' })
  pridaj(l.darceky, { osoba: peter, plan, nazov: 'Čelovka', stav: 'napad', cena: 3500, mena: 'EUR' })
}
