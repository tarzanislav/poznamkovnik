// SPDX-License-Identifier: MPL-2.0
// Celý skopírovaný recept → názov, porcie, suroviny a postup. Každý riadok niekam patrí; čo sa zaradiť nedá, je v postupe.

import { velkeZaciatocne } from '../../lib/text'
import { nadpisCasti, rozoberSurovinu } from './suroviny'

export interface RozdelenyText {
  readonly nazov: string
  readonly porcie?: number
  /** Riadky tak, ako sú v texte. */
  readonly suroviny: readonly string[]
  readonly kroky: readonly string[]
  readonly odkaz?: string
}

const SUROVINY = /^(?:(?:na )?(?:suroviny|ingrediencie|prísady)|(?:budeme |bude )?potrebujeme|budeme potrebovať|čo potrebujeme|ingredience|přísady|(?:budeme |co )?potřebujeme|(?:the )?ingredients|you(?:’|')?ll need|you will need|(?:die )?zutaten|ингредиенты|продукты|состав|(?:нам )?понадобится)(?=$|[\s:(–-])/iu
const POSTUP = /^(?:(?:pracovný |výrobný )?postup(?: prípravy| přípravy)?|príprava|návod|ako na to|příprava|jak na to|method|directions|instructions|preparation|steps|how to make(?: it)?|(?:die )?zubereitung|anleitung|so geht(?:’|')?s|приготовление|(?:способ|рецепт) приготовления|как (?:при)?готовить)(?=$|[\s:(–-])/iu

const SLOVO_PORCII = String.raw`(?:porci[ae]?|porce|porcií|porcí|osob[ay]?|osôb|ľudí|lidí|servings?|people|persons?|portion(?:en)?|personen|порци[яию]|порций|персон[ы]?|человек)`
const PORCIE = [new RegExp(String.raw`(?<!\d)(\d{1,3})(?:\s?[-–]\s?\d{1,3})?\s*${SLOVO_PORCII}(?!\p{L})`, 'iu'), new RegExp(String.raw`(?:${SLOVO_PORCII}|serves|makes|yields?)\s*[:=–-]?\s*(\d{1,3})(?!\d|\s*(?:g|kg|ml|l|min)(?!\p{L}))`, 'iu')]
const NAJDLHSI_UDAJ = 45

const CISLO_KROKU = /^(?:(?:krok|step|schritt|шаг)\s*)?\d{1,2}\s*[.):–-]\s*(?!\d)/iu
const bezCisla = (r: string): string => r.replace(CISLO_KROKU, '').replace(/^[\-–—•*·▪●○]+\s*/u, '').trim()

export function pocetPorcii(riadok: string): number | undefined {
  for (const p of PORCIE) {
    const n = Number(p.exec(riadok)?.[1])
    if (n > 0) return n
  }
  return undefined
}

const maMnozstvo = (r: string): boolean => {
  const s = rozoberSurovinu(r)
  return s?.mnozstvo !== undefined || s?.jednotka !== undefined
}
/** Veta postupu: číslovaný krok, alebo viac slov s bodkou na konci. „Múka — 3 ст. л.“ má bodku, ale vetou nie je. */
const jeVeta = (r: string): boolean => (CISLO_KROKU.test(r) && !maMnozstvo(r)) || (/[.!?]$/.test(r) && r.split(/\s+/).length >= (maMnozstvo(r) ? 6 : 4)) || r.length > 90
const jeOdkaz = (r: string): string | undefined => /^(?:\p{L}+\s*:\s*)?(https?:\/\/\S+)$/iu.exec(r)?.[1]

/** Jeden dlhý odsek sa pri varení číta zle, preto je krokom každá veta. Skratka a číslo s bodkou vetu nekončia. */
export function rozdelOdsek(odsek: string): readonly string[] {
  return odsek.split(/(?<=\p{L}{3}[.!?]|\)[.!?])\s+(?=\p{Lu})/u).map((x) => x.trim()).filter(Boolean)
}

/** Riadok, ktorý je len nadpisom postupu: „Postup:“, „Príprava“. */
export const jeNadpisPostupu = (r: string): boolean => /^[^\p{L}\d]*$/u.test(r.slice(POSTUP.exec(r)?.[0].length ?? 0))

export function rozdelText(text: string): RozdelenyText {
  const riadky = text.split(/\r?\n/).map((r) => r.replace(/[\s\u00a0]+/g, ' ').trim()).filter((r) => r !== '')
  let porcie: number | undefined
  let odkaz: string | undefined
  let nazov = ''
  const suroviny: string[] = []
  const nezaradene: string[] = []
  const kroky: string[] = []
  const maNadpis = riadky.some((r) => SUROVINY.test(r) && !maMnozstvo(r))
  let kde: 'zaciatok' | 'suroviny' | 'postup' = 'zaciatok'

  for (const r of riadky) {
    // Samotné číslo je číslo kroku, ktorého text je na ďalšom riadku.
    if (/^\d{1,2}[.)]?$/.test(r)) continue
    const url = jeOdkaz(r)
    if (url && odkaz === undefined) {
      odkaz = url
      continue
    }
    const nadpis = SUROVINY.exec(r) ?? undefined
    const nadpisPostupu = nadpis ? undefined : (POSTUP.exec(r) ?? undefined)
    const zaNadpisom = r.slice((nadpis ?? nadpisPostupu)?.[0].length ?? 0).replace(/^\s*(?:\([^)]*\))?\s*[:–-]?\s*/, '')
    // „Príprava: 20 minút“ je údaj, nie nadpis postupu; „Prísady sypeme do…“ je veta.
    // „Ingrediencie na cesto“ je nadpis aj meno časti.
    const kratky = /^[^\d.,!?]+$/u.test(r) && r.split(' ').length <= 4
    const jeNadpis = (nadpis || nadpisPostupu) && (zaNadpisom === '' || kratky || (/^[^:]*:/.test(r) && !/^\d+\s?\p{L}+\.?$/u.test(zaNadpisom)) || pocetPorcii(r) !== undefined)
    if (jeNadpis) {
      porcie ??= pocetPorcii(r)
      kde = nadpis ? 'suroviny' : 'postup'
      if (zaNadpisom === '' || (nadpis && pocetPorcii(r) !== undefined && !zaNadpisom.includes(','))) continue
      if (kratky && !r.includes(': ')) {
        if (nadpis) suroviny.push(`${velkeZaciatocne(zaNadpisom.replace(/:$/, ''))}:`)
      } else if (nadpis) suroviny.push(...zaNadpisom.split(/[,;](?!\d)\s*/).filter(Boolean))
      else kroky.push(zaNadpisom)
      continue
    }
    if (porcie === undefined && r.length <= NAJDLHSI_UDAJ && kde !== 'postup') {
      porcie = pocetPorcii(r)
      if (porcie !== undefined) continue
    }
    if (nazov === '' && kde === 'zaciatok' && r.length <= 80 && !maMnozstvo(r) && !/[.:]$/.test(r)) {
      nazov = r
      continue
    }
    if (kde === 'suroviny') {
      if (!jeVeta(r)) {
        suroviny.push(r)
        continue
      }
      kde = 'postup'
    } else if (kde === 'zaciatok') {
      if (!maNadpis && (maMnozstvo(r) || nadpisCasti(r) !== undefined)) {
        kde = 'suroviny'
        suroviny.push(r)
      } else nezaradene.push(r)
      continue
    }
    kroky.push(r)
  }
  const postup = kroky.length === 1 && kroky[0]!.length > 160 ? rozdelOdsek(kroky[0]!) : kroky
  return {
    nazov: nazov || '',
    ...(porcie === undefined ? {} : { porcie }),
    suroviny,
    kroky: [...nezaradene, ...postup].map(bezCisla).filter(Boolean),
    ...(odkaz === undefined ? {} : { odkaz }),
  }
}

/** Postup z poľa: každý neprázdny riadok je krok. */
export const krokyZTextu = (text: string): readonly string[] => text.split(/\r?\n/).map((r) => bezCisla(r.trim())).filter(Boolean)

/** Je prilepený text celý recept? Vtedy sa rozdelí sám, inak ostane tam, kam ho človek vložil. */
export function jeCelyRecept(text: string): boolean {
  if (text.split(/\r?\n/).filter((r) => r.trim() !== '').length < 4) return false
  const r = rozdelText(text)
  return r.suroviny.length >= 2 && r.kroky.length >= 1
}
