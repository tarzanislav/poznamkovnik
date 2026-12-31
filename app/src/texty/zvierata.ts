// SPDX-License-Identifier: MPL-2.0
// Mená zvieratiek pri výbere v Rodine. Mimo hlavných textov, aby nepredlžovali prvé otvorenie aplikácie.

import type { Zviera } from '../lib/zvierata'
import type { Jazyk } from './jazyky'

export interface TextyZvierat {
  readonly nadpis: string
  readonly ziadne: string
  readonly mena: Readonly<Record<Zviera, string>>
}

export const TEXTY_ZVIERAT: Readonly<Record<Jazyk, TextyZvierat>> = {
  sk: { nadpis: 'Zvieratko', ziadne: 'Žiadne', mena: { liska: 'Líška', medved: 'Medveď', sova: 'Sova', zajac: 'Zajac', jelen: 'Jeleň', macka: 'Mačka', pes: 'Pes', ovecka: 'Ovečka', zabka: 'Žabka', jezko: 'Ježko', tucniak: 'Tučniak', drak: 'Drak' } },
  cs: { nadpis: 'Zvířátko', ziadne: 'Žádné', mena: { liska: 'Liška', medved: 'Medvěd', sova: 'Sova', zajac: 'Zajíc', jelen: 'Jelen', macka: 'Kočka', pes: 'Pes', ovecka: 'Ovečka', zabka: 'Žabka', jezko: 'Ježek', tucniak: 'Tučňák', drak: 'Drak' } },
  en: { nadpis: 'Animal', ziadne: 'None', mena: { liska: 'Fox', medved: 'Bear', sova: 'Owl', zajac: 'Hare', jelen: 'Deer', macka: 'Cat', pes: 'Dog', ovecka: 'Sheep', zabka: 'Frog', jezko: 'Hedgehog', tucniak: 'Penguin', drak: 'Dragon' } },
  de: { nadpis: 'Tier', ziadne: 'Keins', mena: { liska: 'Fuchs', medved: 'Bär', sova: 'Eule', zajac: 'Hase', jelen: 'Hirsch', macka: 'Katze', pes: 'Hund', ovecka: 'Schaf', zabka: 'Frosch', jezko: 'Igel', tucniak: 'Pinguin', drak: 'Drache' } },
  ru: { nadpis: 'Зверёк', ziadne: 'Нет', mena: { liska: 'Лиса', medved: 'Медведь', sova: 'Сова', zajac: 'Заяц', jelen: 'Олень', macka: 'Кошка', pes: 'Собака', ovecka: 'Овечка', zabka: 'Лягушка', jezko: 'Ёжик', tucniak: 'Пингвин', drak: 'Дракон' } },
}
