// SPDX-License-Identifier: MPL-2.0
//
// Prehliadač a aplikácia okolo jadra pre skúšky upozornení: povolenie, odber a slová. Nikam nič neposiela.
import type { ObalUpozorneni, OdberPrehliadaca as Odber, TextyUpozorneni } from '../../src/rozhranie'
import { novyOdber, type OdberPrehliadaca } from './prehliadac'
import type { Zariadenie } from './zariadenie'

export const texty = (jazyk: string): TextyUpozorneni => ({
  upozornenie: (u, { skryty }) => ({ nadpis: skryty ? `skryté ${jazyk}` : u.polozky.map((p) => p.zaznam.nazov).join(' + '), text: `${u.druh} ${u.polozky.map((p) => `${p.vyskyt.datum} ${p.vyskyt.cas ?? ''}`.trim()).join(', ')}` }),
  vyzva: { nadpis: 'Poznámkovník', text: `výzva ${jazyk}` },
  nakup: (skryty) => ({ nadpis: skryty ? `skryté ${jazyk}` : `Nákup ${jazyk}`, text: 'Pribudlo niečo nové' }),
  pridelene: (skryty) => ({ nadpis: skryty ? `skryté ${jazyk}` : `Pripomienky ${jazyk}`, text: skryty ? '' : 'Niekto ti pridelil pripomienku' }),
  zmeskane: `zmeškané ${jazyk}`,
  telefon: { kanal: `kanál ${jazyk}`, odlozit: 'o hodinu', zmeskaneNadpis: 'zmeškané', zmeskaneText: 'otvor' },
})

export class SkusobnyPush {
  stav: 'povolene' | 'mozno' | 'odmietnute' | 'plocha' | 'nevie'
  /** Čo človek odpovie na otázku prehliadača. */
  odpoved: 'povolene' | 'odmietnute' = 'povolene'
  otazok = 0
  jazyk = 'sk'
  hostitel = 'fcm.googleapis.com'
  aktualny: OdberPrehliadaca | undefined
  /** Všetky odbery, ktoré kedy boli; starý balík otvorí len ten, pre ktorý vznikol. */
  readonly odbery: OdberPrehliadaca[] = []
  constructor(stav: SkusobnyPush['stav'] = 'povolene') {
    this.stav = stav
  }
  readonly obal: ObalUpozorneni = {
    jazyk: () => this.jazyk,
    texty: async (jazyk) => texty(jazyk),
    push: {
      povod: 'https://app.example',
      povolenie: () => this.stav,
      opytajSa: async () => {
        this.otazok++
        if (this.stav === 'mozno') this.stav = this.odpoved
      },
      odber: async (): Promise<Odber | undefined> => this.aktualny,
      prihlas: async (kluc) => {
        this.aktualny = await novyOdber(kluc, this.hostitel)
        this.odbery.push(this.aktualny)
        return this.aktualny
      },
      zrus: async () => void (this.aktualny = undefined),
    },
  }
  pripoj(z: Zariadenie): this {
    z.jadro.upozornenia.dorucovanie.pripoj(this.obal)
    return this
  }
  /** Otvorí, čo prišlo na niektorý z odberov tohto prehliadača. */
  async otvor(d: { readonly adresa: string; readonly balik: Uint8Array }): Promise<{ readonly title: string; readonly body: string; readonly tag: string; readonly navigate: string; readonly lang: string; readonly data: { readonly kluc: string; readonly kedy: number; readonly zmeskane: string } }> {
    const o = this.odbery.find((x) => x.adresa === d.adresa)
    if (o === undefined) throw new Error('cudzí odber')
    return (JSON.parse(await o.otvor(d.balik)) as { notification: never }).notification
  }
}
