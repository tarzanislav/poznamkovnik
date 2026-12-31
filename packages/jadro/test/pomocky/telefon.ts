// SPDX-License-Identifier: MPL-2.0
//
// Telefón s Androidom okolo jadra: drží plán a zvoní podľa neho, aj keď jadro nebeží. Výber v skutočnom telefóne robí
// Rozvrh.kt a skúša ho src-tauri/nastroje/skuska_rozvrhu.kt; tu stačí to najnutnejšie.
import type { BudikTelefonu, BudikyTelefonu, PlanTelefonu, StavTelefonu, UdalostTelefonu } from '../../src/rozhranie'

const PRAZDNY: PlanTelefonu = { zapnute: true, budiky: [], ticho: [], slova: { kanal: '', odlozit: '', zmeskane: '', zmeskaneNadpis: '', zmeskaneText: '' } }

export class SkusobnyTelefon implements BudikyTelefonu {
  teraz: StavTelefonu = { povolenie: 'povolene', presne: true, obmedzene: false }
  odpoved: StavTelefonu['povolenie'] = 'povolene'
  otazok = 0
  odovzdani = 0
  zmazani = 0
  /** Uložený plán sa nedá prečítať; opraví to až nový. */
  pokazeny = false
  /** Len Windows. */
  zmeskane?: () => boolean
  plan = PRAZDNY
  ukazane: BudikTelefonu[] = []
  udalosti: UdalostTelefonu[] = []
  #cislo = 0

  stav = async (): Promise<StavTelefonu> => this.teraz
  opytajSa = async (): Promise<void> => {
    this.otazok++
    this.teraz = { ...this.teraz, povolenie: this.odpoved }
  }
  naplanuj = async (plan: PlanTelefonu, potvrdene: number, zhasni: readonly string[]): Promise<void> => {
    this.odovzdani++
    if (this.pokazeny) [this.pokazeny, this.udalosti, this.#cislo] = [false, [], 0]
    this.plan = plan
    this.udalosti = this.udalosti.filter((u) => u.cislo > potvrdene)
    this.ukazane = this.ukazane.filter((b) => !zhasni.includes(b.kluc))
  }
  zaznelo = async () => {
    if (this.pokazeny) throw new Error('uschova_poskodena')
    return { udalosti: [...this.udalosti], ukazane: this.ukazane.map((b) => b.kluc) }
  }
  zmaz = async (): Promise<void> => {
    this.zmazani++
    this.plan = PRAZDNY
    this.ukazane = []
    this.udalosti = []
  }

  get nazvy(): string[] {
    return this.plan.budiky.map((b) => b.nadpis)
  }
  /** Zazvoní všetko, čo je do chvíle `cas` na rade. */
  zazvon(cas: number): readonly BudikTelefonu[] {
    const naRade = this.plan.budiky.filter((b) => b.kedy <= cas)
    this.plan = { ...this.plan, budiky: this.plan.budiky.filter((b) => b.kedy > cas) }
    this.ukazane.push(...naRade)
    for (const b of naRade) this.#zapis('zaznelo', b, b.kedy)
    return naRade
  }
  tukni(b: BudikTelefonu, kedy: number, dokedy?: number): void {
    this.ukazane = this.ukazane.filter((x) => x !== b)
    this.#zapis(dokedy === undefined ? 'odozva' : 'odlozene', b, kedy, dokedy)
  }
  #zapis(druh: UdalostTelefonu['druh'], b: BudikTelefonu, kedy: number, dokedy = 0): void {
    this.udalosti.push({ cislo: ++this.#cislo, druh, kedy, kluce: b.kluce, zaznam: b.zaznam, dokedy })
  }
}
