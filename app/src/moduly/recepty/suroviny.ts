// SPDX-License-Identifier: MPL-2.0
// Riadok suroviny ↔ údaje: „200 g hladkej múky, preosiatej“. Čomu nerozumieme, ostane v názve tak, ako to človek napísal.

import type { Surovina } from '@poznamkovnik/jadro'
import { CISLO, cisloNaZaciatku, hodnotaCisla, mieraNaZaciatku, naText, type NazvyJednotiek, textMiery } from './jednotky'

export type NovaSurovina = Omit<Surovina, 'id'> & { readonly id?: string }

const ASI = /^(?:cca\.?|asi|približne|zhruba|přibližně|about|approx\.?|circa|ca\.|etwa|ungefähr|около|примерно)\s+/iu
/** „podľa chuti“ a podobné patrí za názov, hoci pred tým nie je čiarka. */
const PODLA_CHUTI = /[\s,–—-]*\(?((?:podľa|podle|dle)\s+(?:chuti|potreby|potřeby)|to taste|as needed|optional|nach (?:Geschmack|Belieben|Bedarf)|по вкусу|по желанию)\)?$/iu
/** Za čiarkou bez množstva je poznámka len vtedy, keď tak vyzerá; inak je to vymenovanie: „soľ, korenie, rasca“. */
const POZNAMKA = /^(?:podľa|podle|dle|na |do |zo |z |asi|nakráj|nastrúh|nasek|posek|zmäk|rozpust|preos|umyt|ošúp|izbov|čerstv|mlet|voliteľ|volitel|krájen|strouhan|mlet|rozpuštěn|to taste|for |finely|chopped|diced|melted|softened|at room|optional|nach|zum|fein|gehackt|gerieben|weich|geschmolzen|по |для |мелко|измельч|растопл)/iu

const cislovaneCasti = new RegExp(String.raw`\s*(?:[,;](?!\d)|\s\+)\s*(?=${CISLO}\s?\p{L})`, 'gu')
const DRUHA_MIERA = new RegExp(String.raw`^/\s*(${CISLO})\s*(\p{L}.*)$`, 'u')
const NA_KONCI = new RegExp(String.raw`^(\P{N}+?)(\s*[-–—:…]+\s*|\s*\.{2,}\s*|\s+)(${CISLO})(?:\s?[-–—]\s?(${CISLO}))?\s?(\p{L}[\p{L}. ]{0,20})?$`, 'iu')

const bezOdrazky = (riadok: string): string =>
  riadok
    .replace(/^[\s\-–—•*·▪●○◦‣☐☑✓✔]+(?=\S)/u, '')
    .replace(/^\[[ x]?\]\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()

/** „Na plnku:“ je nadpis časti, nie surovina. */
export const nadpisCasti = (riadok: string): string | undefined => {
  const m = /^([^\d:]{2,60}):$/u.exec(bezOdrazky(riadok))
  return m ? m[1]!.trim() : undefined
}

/** Jeden riadok; prázdny vráti `undefined`. */
export function rozoberSurovinu(riadok: string): NovaSurovina | undefined {
  let t = bezOdrazky(riadok).replace(/[\s.;,]+$/, '').replace(/(\p{L})\/(?=\d)/gu, '$1 / ')
  if (!/[\p{L}\p{N}]/u.test(t)) return undefined
  const poznamky: string[] = []
  const chut = PODLA_CHUTI.exec(t)
  if (chut && chut.index > 0) {
    poznamky.push(chut[1]!)
    t = t.slice(0, chut.index).trim()
  }
  const asi = ASI.exec(t)
  if (asi) {
    t = t.slice(asi[0].length)
    poznamky.unshift(asi[0].trim())
  }

  const naKonci = mnozstvoNaKonci(t)
  const cislo = naKonci ? undefined : cisloNaZaciatku(t)
  // „a pinch of salt“; samotné „a“ je po slovensky spojka.
  if (!naKonci && !cislo && /^an?\s/i.test(t) && mieraNaZaciatku(t.replace(/^an?\s+/i, ''), false)) t = t.replace(/^an?\s+/i, '')
  let zvysok = (naKonci?.nazov ?? cislo?.zvysok ?? t).trim()
  let mnozstvo: { readonly od: number | undefined; readonly do: number | undefined; readonly jednotka: string | undefined } | undefined = naKonci ?? (cislo && { od: cislo.od, do: cislo.do, jednotka: undefined })
  if (!naKonci) {
    const miera = mieraNaZaciatku(zvysok, cislo !== undefined)
    // „200 g“ bez názvu nie je surovina, ale nič sa nestratí: riadok ostane názvom.
    if (miera && miera.zvysok !== '') {
      zvysok = miera.zvysok.replace(/^(?:of|von|z)\s+(?=\S)/i, '')
      // „štipka“ sa neprepočítava, preto pri nej nie je číslo; „hrsť orechov“ je jedna hrsť.
      // „1 lyžica (15 g) masla“, „150 g / 1 hrnček orechov“: druhá miera je poznámka.
      const inak = /^\(([^()]+)\)\s+(?=\p{L})/u.exec(zvysok) ?? DRUHA_MIERA.exec(zvysok)
      if (inak) {
        const slovo = inak[2] === undefined ? undefined : mieraNaZaciatku(inak[2], true)
        const nazov = slovo?.zvysok ?? zvysok.slice(inak[0].length)
        if (nazov !== '') {
          poznamky.unshift((slovo ? zvysok.slice(1, zvysok.length - nazov.length) : inak[1]!).trim())
          zvysok = nazov
        }
      }
      if (/^[\p{P}\p{S}]/u.test(zvysok)) return { nazov: t }
      mnozstvo = { od: cislo?.od ?? (miera.jednotka === 'stipka' ? undefined : 1), do: cislo?.do, jednotka: miera.jednotka }
    } else if (cislo && (zvysok === '' || miera || /^[\p{P}\p{S}]/u.test(zvysok.replace(/^[(]/u, '')))) {
      // „100% džús“, „3-vrstvový“, samotné číslo.
      return { nazov: t }
    }
  }

  const zatvorka = /^(.*\S)\s*\(([^()]+)\)$/u.exec(zvysok)
  if (zatvorka) {
    zvysok = zatvorka[1]!
    poznamky.unshift(zatvorka[2]!.trim())
  }
  const ciarka = zvysok.search(/,(?!\d)/)
  if (ciarka > 0) {
    const za = zvysok.slice(ciarka + 1).trim()
    if (mnozstvo || POZNAMKA.test(za)) {
      if (za) poznamky.unshift(za)
      zvysok = zvysok.slice(0, ciarka).trim()
    }
  }
  const poznamka = poznamky.join(', ')
  return {
    nazov: zvysok.replace(/[\s:–—-]+$/u, '') || t,
    ...(mnozstvo?.od === undefined ? {} : { mnozstvo: naText(mnozstvo.od) }),
    ...(mnozstvo?.do === undefined ? {} : { mnozstvo_do: naText(mnozstvo.do) }),
    ...(mnozstvo?.jednotka === undefined ? {} : { jednotka: mnozstvo.jednotka }),
    ...(poznamka === '' ? {} : { poznamka }),
  }
}

/** „múka 200 g“, „Мука – 200 г“, „vajcia: 3“. Samotné číslo bez oddeľovača je súčasť názvu („múka 00“). */
function mnozstvoNaKonci(t: string): { readonly nazov: string; readonly od: number; readonly do: number | undefined; readonly jednotka: string | undefined } | undefined {
  const m = NA_KONCI.exec(t)
  if (!m) return undefined
  const [, nazov, oddelovac, od, do_, slovo] = m
  const miera = slovo ? mieraNaZaciatku(slovo, true) : undefined
  if (slovo ? miera === undefined || miera.zvysok !== '' : !/[-–—:.…]/u.test(oddelovac!)) return undefined
  return { nazov: nazov!, od: hodnotaCisla(od!), do: do_ === undefined ? undefined : hodnotaCisla(do_), jednotka: miera?.jednotka }
}

/** Všetky riadky; „Na plnku:“ začne novú časť a riadok „2 cibule, 3 strúčiky cesnaku“ sú dve suroviny. */
export function rozoberSuroviny(text: string): readonly NovaSurovina[] {
  const v: NovaSurovina[] = []
  let skupina: string | undefined
  for (const riadok of text.split(/\r?\n/)) {
    const nadpis = nadpisCasti(riadok)
    if (nadpis !== undefined) {
      skupina = nadpis
      continue
    }
    for (const s of rozoberRiadok(bezOdrazky(riadok))) v.push(skupina === undefined ? s : { ...s, skupina })
  }
  return v
}

function rozoberRiadok(riadok: string): readonly NovaSurovina[] {
  const rozober = (casti: readonly string[]) => casti.map(rozoberSurovinu).filter((s) => s !== undefined)
  const cislovane = riadok.split(cislovaneCasti)
  // Celý zoznam v jednom riadku: „200 g ryže, 1 l mlieka, 3 vajcia, soľ“.
  if (cislovane.length > 2) return rozober(riadok.split(/[,;](?!\d)\s*/))
  const veci = rozober(cislovane)
  return veci.every((s) => s.mnozstvo !== undefined) ? veci : rozober([riadok])
}

/** Riadok na úpravu; po rozobratí dá presne tú istú surovinu. */
export function riadokSuroviny(s: Omit<NovaSurovina, 'id'>, nazvy: NazvyJednotiek, kod: string): string {
  const miera = textMiery(s, nazvy, kod)
  return `${miera ? `${miera} ` : ''}${s.nazov}${!s.poznamka ? '' : /[()]/.test(s.poznamka) ? `, ${s.poznamka}` : ` (${s.poznamka})`}`
}

export function textSurovin(suroviny: readonly Omit<NovaSurovina, 'id'>[], nazvy: NazvyJednotiek, kod: string): string {
  let skupina: string | undefined
  return suroviny
    .flatMap((s) => {
      const nadpis = s.skupina !== skupina && s.skupina ? [`${s.skupina}:`] : []
      skupina = s.skupina
      return [...nadpis, riadokSuroviny(s, nazvy, kod)]
    })
    .join('\n')
}

/** Suroviny po častiach receptu, v poradí, v akom sú zapísané. */
export function poCastiach<T extends { readonly skupina?: string }>(suroviny: readonly T[]): readonly { readonly nadpis: string | undefined; readonly suroviny: readonly T[] }[] {
  const v: { nadpis: string | undefined; suroviny: T[] }[] = []
  for (const s of suroviny) {
    if (v.length === 0 || v.at(-1)!.nadpis !== s.skupina) v.push({ nadpis: s.skupina, suroviny: [] })
    v.at(-1)!.suroviny.push(s)
  }
  return v
}

/** Recept ako obyčajný text na poslanie; po prilepení sa dá znova rozdeliť. */
export function receptAkoText(
  r: { readonly nazov: string; readonly suroviny: readonly Omit<NovaSurovina, 'id'>[]; readonly kroky: readonly { readonly text: string }[]; readonly zdroj_odkaz?: string },
  porcie: string,
  t: { readonly zapis: { readonly suroviny: string; readonly postup: string }; readonly jednotky: NazvyJednotiek },
  kod: string,
): string {
  const riadky = textSurovin(r.suroviny, t.jednotky, kod).split('\n').map((x) => (x.endsWith(':') ? x : `- ${x}`))
  return [
    `${r.nazov}\n${porcie}`,
    ...(r.suroviny.length > 0 ? [`${t.zapis.suroviny}:\n${riadky.join('\n')}`] : []),
    ...(r.kroky.length > 0 ? [`${t.zapis.postup}:\n${r.kroky.map((k, i) => `${i + 1}. ${k.text}`).join('\n')}`] : []),
    ...(r.zdroj_odkaz ? [r.zdroj_odkaz] : []),
  ].join('\n\n')
}
