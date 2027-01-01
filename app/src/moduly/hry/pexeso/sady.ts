// SPDX-License-Identifier: MPL-2.0
// Obrázky do pexesa. Poradie je v uložených hrách, preto sa len dopĺňa na koniec.

export const SADY = {
  zvierata: ['clen-liska', 'clen-medved', 'clen-sova', 'clen-zajac', 'clen-jelen', 'clen-macka', 'clen-pes', 'clen-ovecka', 'clen-zabka', 'clen-jezko', 'clen-tucniak', 'clen-drak', 'symbol-panda', 'symbol-slonik', 'symbol-dinosaurus', 'symbol-kon', 'symbol-vcielka', 'symbol-lienka'],
  jedla: ['kresba-cast-sladke', 'kresba-cast-polievky', 'kresba-cast-ranajky', 'kresba-cast-prilohy', 'kresba-cast-s-masom', 'kresba-cast-olovrant', 'kresba-cast-pecivo', 'kresba-cast-bez-masa', 'kresba-nakup-ovocie', 'kresba-nakup-sladke', 'kresba-nakup-mliecne', 'kresba-nakup-napoje', 'kresba-nakup-maso', 'symbol-restauracia', 'symbol-kakao', 'symbol-kino', 'symbol-kaviaren', 'kresba-den-narodeniny'],
  symboly: ['symbol-duha', 'symbol-raketa', 'symbol-lietadlo', 'symbol-autobus', 'symbol-vlak', 'symbol-stan', 'symbol-plaz', 'symbol-kufor', 'symbol-bicykel', 'symbol-divadlo', 'symbol-pletenie', 'symbol-zahrada', 'symbol-hubarcenie', 'symbol-moda', 'pochvala-srdiecka', 'pochvala-super', 'pochvala-hviezdy', 'kresba-den-vianoce', 'kresba-rozpocet-darceky', 'kresba-rozpocet-sporenie'],
  skola: ['symbol-matematika', 'symbol-informatika', 'symbol-cudzi-jazyk', 'symbol-jazyk', 'symbol-biologia', 'symbol-chemia', 'symbol-fyzika', 'symbol-dejepis', 'symbol-hudobna', 'symbol-vytvarna', 'symbol-telesna', 'symbol-rozvrh', 'symbol-kocky', 'symbol-sach', 'pochvala-ziak', 'kresba-rozpocet-skola'],
} as const
export type Sada = keyof typeof SADY
