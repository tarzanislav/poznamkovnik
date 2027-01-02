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
  sk: { nadpis: 'Zvieratko', ziadne: 'Žiadne', mena: { liska: 'Líška', medved: 'Medveď', sova: 'Sova', zajac: 'Zajac', jelen: 'Jeleň', macka: 'Mačka', pes: 'Pes', ovecka: 'Ovečka', zabka: 'Žabka', jezko: 'Ježko', tucniak: 'Tučniak', drak: 'Drak', lev: 'Lev', tiger: 'Tiger', panda: 'Panda', koala: 'Koala', jednorozec: 'Jednorožec', konik: 'Koník', korytnacka: 'Korytnačka', delfin: 'Delfín', veverica: 'Veverička', vcielka: 'Včielka', dinosaurus: 'Dinosaurus', robot: 'Robot' } },
  cs: { nadpis: 'Zvířátko', ziadne: 'Žádné', mena: { liska: 'Liška', medved: 'Medvěd', sova: 'Sova', zajac: 'Zajíc', jelen: 'Jelen', macka: 'Kočka', pes: 'Pes', ovecka: 'Ovečka', zabka: 'Žabka', jezko: 'Ježek', tucniak: 'Tučňák', drak: 'Drak', lev: 'Lev', tiger: 'Tygr', panda: 'Panda', koala: 'Koala', jednorozec: 'Jednorožec', konik: 'Koník', korytnacka: 'Želva', delfin: 'Delfín', veverica: 'Veverka', vcielka: 'Včelka', dinosaurus: 'Dinosaurus', robot: 'Robot' } },
  en: { nadpis: 'Animal', ziadne: 'None', mena: { liska: 'Fox', medved: 'Bear', sova: 'Owl', zajac: 'Hare', jelen: 'Deer', macka: 'Cat', pes: 'Dog', ovecka: 'Sheep', zabka: 'Frog', jezko: 'Hedgehog', tucniak: 'Penguin', drak: 'Dragon', lev: 'Lion', tiger: 'Tiger', panda: 'Panda', koala: 'Koala', jednorozec: 'Unicorn', konik: 'Horse', korytnacka: 'Turtle', delfin: 'Dolphin', veverica: 'Squirrel', vcielka: 'Bee', dinosaurus: 'Dinosaur', robot: 'Robot' } },
  de: { nadpis: 'Tier', ziadne: 'Keins', mena: { liska: 'Fuchs', medved: 'Bär', sova: 'Eule', zajac: 'Hase', jelen: 'Hirsch', macka: 'Katze', pes: 'Hund', ovecka: 'Schaf', zabka: 'Frosch', jezko: 'Igel', tucniak: 'Pinguin', drak: 'Drache', lev: 'Löwe', tiger: 'Tiger', panda: 'Panda', koala: 'Koala', jednorozec: 'Einhorn', konik: 'Pferd', korytnacka: 'Schildkröte', delfin: 'Delfin', veverica: 'Eichhörnchen', vcielka: 'Biene', dinosaurus: 'Dinosaurier', robot: 'Roboter' } },
  ru: { nadpis: 'Зверёк', ziadne: 'Нет', mena: { liska: 'Лиса', medved: 'Медведь', sova: 'Сова', zajac: 'Заяц', jelen: 'Олень', macka: 'Кошка', pes: 'Собака', ovecka: 'Овечка', zabka: 'Лягушка', jezko: 'Ёжик', tucniak: 'Пингвин', drak: 'Дракон', lev: 'Лев', tiger: 'Тигр', panda: 'Панда', koala: 'Коала', jednorozec: 'Единорог', konik: 'Лошадка', korytnacka: 'Черепаха', delfin: 'Дельфин', veverica: 'Белка', vcielka: 'Пчёлка', dinosaurus: 'Динозавр', robot: 'Робот' } },
}
