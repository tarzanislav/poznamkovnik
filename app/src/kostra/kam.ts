// SPDX-License-Identifier: MPL-2.0
// Kam patrí to, čo človek napísal do rýchleho zápisu. Čistá funkcia nad rozoznávaniami, ktoré majú moduly; nič neukladá.
//
// Zásada: návrh je predvybraný štítok, ťuknutím sa zmení. Keď to nie je isté, je to poznámka: v nej sa nič nestratí.

import { KATEGORIE_ROZPOCTU, type KategoriaRozpoctu, OSTATNE } from '@poznamkovnik/jadro'
import { odkazZTextu } from '../lib/dlazdice'
import { normalizuj } from '../lib/text'
import { rozpoznajRiadok } from '../moduly/dni/rozpoznaj'
import { SLOVA_DNI } from '../moduly/dni/slova'
import { rozober } from '../moduly/nakupy/logika'
import { najdiHeslo, oddeleniePodlaNazvu } from '../moduly/nakupy/slovnik'
import { holyText, rozpoznaj, type Rozpoznane } from '../moduly/pripomienky/rozpoznaj'
import { rozpoznajZapis } from '../moduly/rozpocet/rozpoznaj'
import type { Jazyk } from '../texty/jazyky'

/** V tomto poradí sú aj na obrazovke. */
export const CIELE = ['poznamka', 'pripomienka', 'nakup', 'nastenka', 'napad', 'den', 'vydavok'] as const
export type Kam = (typeof CIELE)[number]

export interface OkolieNavrhu {
  readonly jazyk: Jazyk
  readonly teraz: Date
  /** „3/12“ je v Spojených štátoch 12. marca. */
  readonly mesiacPrvy?: boolean
  readonly jeMeno: (slovo: string) => boolean
}

interface Slova {
  /** Na začiatku: „nápad: …“. */
  readonly napad: string
  /** Na začiatku: „kúpiť …“. */
  readonly kup: string
  /** Na konci: „… do nákupu“, nemecky aj „Milch kaufen“. */
  readonly doNakupu: string
  /** Ešte sa to len má stať, preto to nie je zápis do rozpočtu: „zaplatiť nájom 550 €“. */
  readonly treba: string
  /** Pri týchto slovách je číslo označenie, nie cena: „tričko veľkosť 140“. */
  readonly oznacenie: string
  readonly a: string
}

const SLOVA: Readonly<Record<Jazyk, Slova>> = {
  sk: { napad: 'napady?', kup: '(?:treba |musim |este |nezabudnut )*(?:kup|kupit|kupte|kupime|nakupit|dokupit|nakup|do nakupu)', doNakupu: 'do nakupu|na nakup|na nakupny zoznam|treba kupit|kupit', treba: 'treba|musim|zaplatit|uhradit|poslat|vratit|vybrat|pozicat|usetrit|nezabudnut|objednat|zistit|stoji|cena', oznacenie: 'cislo|velkost|strana|kapitola|cast|dvere|izba|byt|linka|trieda', a: 'a|aj' },
  cs: { napad: 'napady?', kup: '(?:treba |musim |jeste |nezapomenout )*(?:kup|koupit|kupte|koupime|nakoupit|dokoupit|nakup|do nakupu)', doNakupu: 'do nakupu|na nakup|na nakupni seznam|koupit', treba: 'treba|musim|zaplatit|uhradit|poslat|vratit|vybrat|pujcit|usetrit|nezapomenout|objednat|zjistit|stoji|cena', oznacenie: 'cislo|velikost|strana|kapitola|cast|dvere|pokoj|byt|linka|trida', a: 'a|i' },
  en: { napad: 'ideas?', kup: '(?:need to |must |have to |remember to )*(?:buy|shopping|shopping list)', doNakupu: 'to the shopping list|to shopping', treba: 'need|must|have to|pay|send|return|borrow|save|order|remember|costs?|price', oznacenie: 'number|size|page|chapter|part|room|flat|line|class', a: 'and' },
  de: { napad: 'ideen?', kup: '(?:noch )?(?:kauf|kaufe|kaufen|einkaufen|einkauf|einkaufsliste)', doNakupu: 'auf die einkaufsliste|(?:ein)?kaufen|besorgen', treba: 'muss|mussen|zahlen|bezahlen|uberweisen|schicken|zuruckgeben|leihen|sparen|bestellen|kostet|preis', oznacenie: 'nummer|grosse|seite|kapitel|teil|zimmer|wohnung|linie|klasse', a: 'und' },
  ru: { napad: 'иде[яи]', kup: '(?:надо |нужно |еще )*(?:купи|купить|купите|докупить|в покупки|покупки)', doNakupu: 'в покупки|в список покупок|купить', treba: 'надо|нужно|заплатить|оплатить|отправить|вернуть|одолжить|накопить|заказать|узнать|стоит|цена', oznacenie: 'номер|размер|страница|глава|часть|комната|квартира|линия|класс', a: 'и' },
}

const zaciatok = (slova: string): RegExp => new RegExp(String.raw`^[\s–—-]*(?:${slova})(?![\p{L}\p{N}])[\s:,.–—-]*`, 'u')
const koniec = (slova: string): RegExp => new RegExp(String.raw`[\s,–—-]+(?:${slova})[\s.!]*$`, 'u')
const slovo = (slova: string): RegExp => new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${slova})(?![\p{L}\p{N}])`, 'u')
const slov = (text: string): number => text.split(/\s+/).filter(Boolean).length

/** Vystrihne z textu miesto nájdené v jeho holom tvare. */
function bez(text: string, vzor: RegExp): string | undefined {
  const { holy, miesta } = holyText(text)
  const m = vzor.exec(holy)
  return m ? text.slice(0, miesta[m.index]) + text.slice(miesta[m.index + m[0].length]) : undefined
}

/** „Nápad: záhradka“ → „záhradka“. Bez slova na začiatku ostane text, aký je. */
export const textNapadu = (text: string, jazyk: Jazyk): string => bez(text, zaciatok(SLOVA[jazyk].napad))?.trim() || text.trim()

/** Text bez „kúpiť“ a „do nákupu“; veci spojené spojkou sa rozdelia, len keď obe poznáme: „mlieko a chlieb“, nie „soľ a korenie“. */
export function textNakupu(text: string, jazyk: Jazyk): string {
  const s = SLOVA[jazyk]
  const [pred, za] = [zaciatok(s.kup), koniec(s.doNakupu)]
  const cisty = text
    .split('\n')
    .map((r) => {
      const v = bez(r, pred) ?? r
      return (bez(v, za) ?? v).trim()
    })
    .filter(Boolean)
    .join('\n')
  const spojka = new RegExp(String.raw`\s+(?:${s.a})\s+`, 'iu')
  if (!cisty) return text.trim()
  return cisty
    .split(/(\n|;|,(?!\d))/)
    .map((cast) => {
      const veci = cast.split(spojka)
      return veci.length > 1 && veci.every((v) => rozober(v, jazyk).every((p) => najdiHeslo(p.nazov))) ? veci.join(', ') : cast
    })
    .join('')
    .trim()
}

/** Dlhšie rozprávanie, v ktorom je deň len spomenutý, je poznámka. */
const NAJDLHSIA_VETA = 160
const NAJVIAC_SLOV = 18

const kategorie: readonly KategoriaRozpoctu[] = Object.entries(KATEGORIE_ROZPOCTU).map(([id, druh]) => ({ id, nazov: '', druh, vytvorene: 0, upravene: 0, vytvoril: '', priestor: '', okruh: 'vsetci' }))

/** Koľko slov má najviac zápis do rozpočtu; dlhšia veta s cenou je skôr poznámka. */
const NAJVIAC_PRI_SUME = 7

function jeVydavok(text: string, holy: string, r: Rozpoznane, o: OkolieNavrhu): boolean {
  if (slov(text) > NAJVIAC_PRI_SUME || r.cas || r.opakovanie || slovo(SLOVA[o.jazyk].treba).test(holy)) return false
  const v = rozpoznajZapis(text, { jazyk: o.jazyk, dnes: o.teraz, kategorie, nazov: (k) => k.id, zapisy: [], ...(o.mesiacPrvy === undefined ? {} : { mesiacPrvy: o.mesiacPrvy }) })
  const dnes = [o.teraz.getFullYear(), o.teraz.getMonth() + 1, o.teraz.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
  if (v.suma === undefined || v.datum > dnes) return false
  const znama = v.kategoria !== OSTATNE.vydavok && v.kategoria !== OSTATNE.prijem
  const sDesatinnymi = /(?<![\d.,])\d+[.,]\d{2}(?![\d.,]|\s?(?:kg|g|l|ml|м|кг|г|л|km|m)(?!\p{L}))/u.test(holy)
  // „12.10 zubár“ je deň, „12.10 coffee“ suma: bodkou sa dni po anglicky nepíšu.
  if (v.mena !== undefined || /^\s*\+\s?\d/.test(text)) return true
  if (sDesatinnymi) return !(r.datum && /(?<![\d.,])\d{1,2}\.\d{1,2}(?![\d.,])/.test(holy))
  // Celé číslo môže byť čokoľvek; suma je to len na kraji pri slove z rozpočtu, a nie pri veci na nákup: „nájom 550“ áno, „mlieko 2“ nie.
  const naKraji = /^\s*\d[\d\s.,’']*(?=\s\p{L})|\s\d[\d\s.,’']*$/u.exec(holy)
  return znama && naKraji !== null && v.suma >= 1000 && slov(holy.replace(naKraji[0], ' ')) <= 3 && !r.datum && !slovo(SLOVA[o.jazyk].oznacenie).test(holy) && !rozober(text, o.jazyk).some((p) => najdiHeslo(p.nazov))
}

function jeDen(text: string, holy: string, r: Rozpoznane, o: OkolieNavrhu): boolean {
  if (r.cas || r.opakovanie || slov(text) > 9) return false
  const v = rozpoznajRiadok(text, { jazyk: o.jazyk, dnes: o.teraz, jeMeno: o.jeMeno, ...(o.mesiacPrvy === undefined ? {} : { mesiacPrvy: o.mesiacPrvy }) })
  const s = SLOVA_DNI[o.jazyk]
  if (v.co === 'den') return v.den !== undefined && v.nazov !== ''
  if ((v.narodeniny ?? v.meniny) === undefined || v.meno === '') return false
  // Je to naozaj človek? Meno z kalendára, oslovenie („stará mama“) alebo vzťah.
  const slovaMena = [v.meno, v.priezvisko ?? ''].join(' ').split(/\s+/).filter(Boolean)
  const jeVztah = v.vztah !== undefined && new RegExp(`^(?:${s.vztahy})(?: \\p{L}+)?$`, 'u').test(normalizuj(v.vztah))
  const jeClovek = slovaMena.length <= 3 && (slovaMena.some((x) => o.jeMeno(x)) || new RegExp(`^(?:${s.oslovenia})(?![\\p{L}\\p{N}])`, 'u').test(normalizuj(v.meno)))
  if (!jeClovek && !(jeVztah && slovaMena.length <= 2)) return false
  // „Katka 12. 3.“ môže byť aj schôdzka; narodeniny to sú s rokom, so vzťahom alebo keď sú pomenované.
  return v.rok !== undefined || jeVztah || slovo(`${s.narodenie}|${s.meniny}`).test(holy)
}

/** Viac vecí oddelených čiarkou alebo riadkom, z ktorých väčšinu poznáme, alebo jedna známa vec. */
function jeZoznam(text: string, jazyk: Jazyk): boolean {
  const veci = rozober(textNakupu(text, jazyk), jazyk)
  if (veci.length === 0 || veci.some((v) => slov(v.nazov) > 4)) return false
  const zname = veci.filter((v) => najdiHeslo(v.nazov)).length
  if (veci.length === 1) return zname === 1
  return zname * 2 >= veci.length && veci.filter((v) => najdiHeslo(v.nazov) || oddeleniePodlaNazvu(v.nazov) !== 'ostatne').length * 3 >= veci.length * 2
}

/** Kam to patrí; prvé z možných miest, ktoré človek má zapnuté. */
export function kamPatri(text: string, o: OkolieNavrhu, zapnute: (k: Kam) => boolean = () => true): Kam {
  const cisty = text.trim()
  const { holy } = holyText(cisty)
  const s = SLOVA[o.jazyk]
  if (!cisty || cisty.length > 5000) return 'poznamka'
  if (zapnute('napad') && zaciatok(s.napad).test(holy)) return 'napad'
  // Samotná stránka alebo odkaz s názvom patrí na nástenku, odkaz uprostred dlhšieho textu do poznámky.
  if (/https?:\/\/|www\./u.test(holy)) return zapnute('nastenka') && slov(cisty) <= NAJVIAC_SLOV && odkazZTextu(cisty) ? 'nastenka' : 'poznamka'
  if (cisty.includes('\n')) return zapnute('nakup') && (zaciatok(s.kup).test(holy) || jeZoznam(cisty, o.jazyk)) ? 'nakup' : 'poznamka'

  const kratky = cisty.length <= NAJDLHSIA_VETA && slov(cisty) <= NAJVIAC_SLOV
  const r = kratky ? rozpoznaj(cisty, o.jazyk, o.teraz) : {}
  const maKupit = kratky && (zaciatok(s.kup).test(holy) || koniec(s.doNakupu).test(holy))
  if (kratky && !maKupit && zapnute('den') && jeDen(cisty, holy, r, o)) return 'den'
  if (kratky && !maKupit && zapnute('vydavok') && jeVydavok(cisty, holy, r, o)) return 'vydavok'
  if (zapnute('pripomienka') && (r.datum || r.cas || r.opakovanie)) return 'pripomienka'
  if (zapnute('nakup') && (maKupit || jeZoznam(cisty, o.jazyk))) return 'nakup'
  return 'poznamka'
}
