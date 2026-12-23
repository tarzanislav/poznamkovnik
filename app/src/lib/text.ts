// SPDX-License-Identifier: MPL-2.0

/** Bez diakritiky, malými písmenami, jedna medzera medzi slovami. V azbuke ё = е, ale й ostáva; nemecké ß = ss. */
export function normalizuj(text: string): string {
  return bezDiakritiky(text).trim().replace(/\s+/g, ' ')
}

const LEN_ASCII = /^[\x00-\x7f]*$/

function bezDiakritiky(text: string): string {
  // Veľká väčšina znakov v hľadanom texte je bez diakritiky; rozklad Unicode by bol pri každom zbytočný.
  if (LEN_ASCII.test(text)) return text.toLowerCase()
  // й je samostatné písmeno (мой, мои), nie и so znamienkom; NFD by ho inak rozdelilo.
  return text.normalize('NFD').replace(/(?<![иИ])\p{M}/gu, '').normalize('NFC').toLowerCase().replaceAll('ß', 'ss')
}

/**
 * Miesta v texte, kde sa nachádza niektoré zo slov dotazu, bez ohľadu na diakritiku.
 * Vracia [začiatok, koniec) v pôvodnom texte, zoradené a bez prekrytia.
 */
export function zhody(text: string, dotaz: string): readonly (readonly [number, number])[] {
  const slova = normalizuj(dotaz).split(' ').filter(Boolean)
  if (slova.length === 0) return []
  // Mapa z normalizovaného textu do pôvodného: jeden znak môže mať po úprave inú dĺžku.
  let holy = ''
  const zaciatky: number[] = []
  const konce: number[] = []
  let i = 0
  for (const znak of text) {
    for (const h of bezDiakritiky(znak)) {
      for (let k = 0; k < h.length; k++) {
        zaciatky.push(i)
        konce.push(i + znak.length)
      }
      holy += h
    }
    i += znak.length
  }
  const najdene: [number, number][] = []
  for (const slovo of slova) {
    for (let od = holy.indexOf(slovo); od !== -1; od = holy.indexOf(slovo, od + slovo.length)) {
      najdene.push([zaciatky[od]!, konce[od + slovo.length - 1]!])
    }
  }
  najdene.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const spojene: [number, number][] = []
  for (const z of najdene) {
    const posledna = spojene.at(-1)
    if (posledna && z[0] <= posledna[1]) posledna[1] = Math.max(posledna[1], z[1])
    else spojene.push(z)
  }
  return spojene
}

export interface Usek {
  readonly text: string
  readonly zhoda: boolean
}

/** Rozdelí text na úseky so zvýraznením. Obrazovka ich vypíše ako text, nikdy ako HTML. */
export function useky(text: string, dotaz: string): readonly Usek[] {
  const v: Usek[] = []
  let kde = 0
  for (const [od, po] of zhody(text, dotaz)) {
    if (od > kde) v.push({ text: text.slice(kde, od), zhoda: false })
    v.push({ text: text.slice(od, po), zhoda: true })
    kde = po
  }
  if (kde < text.length) v.push({ text: text.slice(kde), zhoda: false })
  return v
}

/** Všetky slová dotazu sa v texte nachádzajú (v ľubovoľnom poradí). */
export function obsahuje(text: string, dotaz: string): boolean {
  const holy = normalizuj(text)
  return normalizuj(dotaz)
    .split(' ')
    .every((slovo) => holy.includes(slovo))
}

/** Začiatočné písmeno mena na okrúhly znak člena. */
export function iniciala(meno: string): string {
  return [...meno.trim()][0]?.toLocaleUpperCase('sk') ?? '?'
}

export function velkeZaciatocne(text: string): string {
  const [prvy = '', ...zvysok] = [...text]
  return prvy.toLocaleUpperCase('sk') + zvysok.join('')
}

/** Názov veci ako meno súboru: bez diakritiky a znakov, ktoré systémy nemajú rady. */
export const menoSuboru = (text: string): string => normalizuj(text).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60)
