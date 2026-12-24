// SPDX-License-Identifier: MPL-2.0
// Čísla a miery v receptoch. Rozumieme všetkým piatim jazykom naraz, lebo recept sa dá prilepiť odkiaľkoľvek.

import { normalizuj } from '../../lib/text'

/** Id mier sa ukladajú do receptov, preto sa nemenia. Bez miery sú kusy. */
const ZAPISY = {
  g: 'g gr gram gramy gramov gramu gramů grams gramm г гр грамм грамма граммов',
  dkg: 'dkg dag deka deko dekov даг',
  kg: 'kg kilo kila kil kilos kilogram kilogramy kilogramov kilograms kilogramm кг кило килограмм килограмма килограммов',
  ml: 'ml mililiter mililitre mililitrov millilitres milliliters milliliter мл миллилитр миллилитра миллилитров',
  cl: 'cl сл',
  dl: 'dl дл deci decka deciliter decilitre decilitrov',
  l: 'l ltr liter litre litrov litra litr litry litru litrů liters litres litern л литр литра литров',
  lyzica:
    'pl lyž. lž. lyžica lyžice lyžíc lyžicu lyžici|polievková lyžica|polievkové lyžice|polievkových lyžíc|polievkovú lyžicu|pol. lyžica|pol. lyžice|lžíce lžic lžíci|polévková lžíce|polévkové lžíce|polévkových lžic|tbsp tbsps tbs tablespoon tablespoons|el esslöffel eßlöffel|ст. л.|ст.л.|ст л|столовая ложка|столовые ложки|столовых ложек|ложка ложки ложек|ст. ложка|ст. ложки',
  lyzicka:
    'čl kl lyžič. lžič. lyžička lyžičky lyžičiek lyžičku|čajová lyžička|čajové lyžičky|čajových lyžičiek|čajovú lyžičku|kávová lyžička|kávové lyžičky|kávových lyžičiek|kávovú lyžičku|lžička lžičky lžiček lžičku|čajová lžička|čajové lžičky|čajových lžiček|kávová lžička|kávové lžičky|tsp tsps teaspoon teaspoons|tl teelöffel|ч. л.|ч.л.|ч л|чайная ложка|чайные ложки|чайных ложек|ч. ложка|ч. ложки',
  hrncek: 'hrnček hrnčeky hrnčekov hrnčeka hrnčeku hrnek hrnky hrnků hrnku šálka šálky šálok šálku šálek šálků cup cups tasse tassen стакан стакана стаканов чашка чашки чашек',
  pohar: 'pohár poháre pohárov pohára sklenice sklenic sklenička glass glasses glas gläser бокал бокала бокалов',
  stipka: 'štipka štipky štipiek štipku štipka špetka špetky špetku špetek pinch pinches prise prisen щепотка щепотки щепоток щепотку',
  hrst: 'hrsť hrste hrstí hrst hrsti handful handfuls handvoll горсть горсти горстей',
  strucik: 'strúčik strúčiky strúčikov strúčika strúček strúčky stroužek stroužky stroužků stroužku clove cloves zehe zehen зубчик зубчика зубчиков зубок',
  platok: 'plátok plátky plátkov plátka plátek plátků plátku slice slices scheibe scheiben ломтик ломтика ломтиков',
  kocka: 'kocka kocky kociek kostka kostky kostek cube cubes würfel кубик кубика кубиков',
  vetvicka: 'vetvička vetvičky vetvičiek snítka snítky snítek sprig sprigs zweig zweige веточка веточки веточек',
  zvazok: 'zväzok zväzky zväzkov zväzku svazek svazky svazků svazku bunch bunches bund пучок пучка пучков',
  konzerva: 'konzerva konzervy konzerv plechovka plechovky plechoviek plechovek can cans tin tins dose dosen банка банки банок',
  bal: 'bal balík balíky balíkov balíček balíčky balíčkov balíčka balíčku balíčků balenie balenia balení vrecko vrecká vreciek vrecúško sáčok sáčky sáčkov sáček sáčků pack packs packet packets pkt pkg sachet sachets pck päckchen packung packungen пакетик пакетика пакетиков пачка пачки пачек упаковка упаковки упаковок',
  oz: 'oz ounce ounces унция унции унций|унц.',
  lb: 'lb lbs pound pounds фунт фунта фунтов',
} as const
export type JednotkaReceptu = keyof typeof ZAPISY
export const JEDNOTKY = Object.keys(ZAPISY) as readonly JednotkaReceptu[]
export const jeJednotka = (j: string | undefined): j is JednotkaReceptu => j !== undefined && Object.hasOwn(ZAPISY, j)

/** Slová pre kusy sa len preskočia: „3 ks vajec“ sú tri vajcia. */
const KUSY = 'ks kus kusy kusov kusů pc pcs piece pieces st stk stück stücke шт штука штуки штук x × х'.split(' ').map(normalizuj)

/** Miery bez čísla: „štipka soli“, „hrsť orechov“. Skratky a „pohár“ s nadpisom by sa pomýlili s názvom. */
const BEZ_CISLA: ReadonlySet<JednotkaReceptu> = new Set(['lyzica', 'lyzicka', 'hrncek', 'stipka', 'hrst', 'strucik', 'platok', 'kocka', 'vetvicka', 'zvazok', 'konzerva', 'bal'])

const PODLA_SLOVA = new Map<string, JednotkaReceptu | undefined>(KUSY.map((k) => [k, undefined]))
for (const j of JEDNOTKY) for (const skupina of ZAPISY[j].split('|')) for (const s of /[ .]/.test(skupina) && jeSlovneSpojenie(skupina) ? [skupina] : skupina.split(' ')) for (const zapis of [s, s.replace(/\.$/, '')]) PODLA_SLOVA.set(normalizuj(zapis), j)
/** „polievková lyžica“ a „ст. л.“ patria k sebe; ostatné skupiny sú zoznamy slov oddelené medzerou. */
function jeSlovneSpojenie(s: string): boolean {
  return /^(pol\S*|čajov\S*|kávov\S*|polévkov\S*|столов\S*|чайн\S*|ст\.?|ч\.?) /.test(s) || /^(ст|ч)\.\S+$/.test(s)
}
const NAJDLHSIE = 3

/**
 * Miera na začiatku textu a to, čo je za ňou. `undefined` = text sa mierou nezačína. `sCislom`: pred textom bolo číslo,
 * takže aj „l“ alebo „pl“ je miera, nie slovo.
 */
export function mieraNaZaciatku(text: string, sCislom: boolean): { readonly jednotka: JednotkaReceptu | undefined; readonly zvysok: string } | undefined {
  const slova = [...text.matchAll(/\S+/gu)].slice(0, NAJDLHSIE)
  for (let n = slova.length; n > 0; n--) {
    const koniec = slova[n - 1]!.index + slova[n - 1]![0].length
    const cele = text.slice(0, koniec)
    const kluc = [cele, cele.replace(/[.,:]+$/, '')].map(normalizuj).find((k) => PODLA_SLOVA.has(k))
    if (kluc === undefined) continue
    // „ČL“ je čajová lyžička, „cl“ centiliter; bez mäkčeňa sú to tie isté písmená.
    const jednotka = kluc === 'cl' ? (/^(?:č|CL)/iu.test(cele) && cele.slice(0, 2) !== 'cl' ? 'lyzicka' : 'cl') : PODLA_SLOVA.get(kluc)
    const skratka = kluc.replace(/[. ]/g, '').length < 4
    if (!sCislom && (jednotka === undefined || skratka || !BEZ_CISLA.has(jednotka))) continue
    return { jednotka, zvysok: text.slice(koniec).trim() }
  }
  return undefined
}

// ─────────── čísla ───────────

const ZLOMKY: Readonly<Record<string, number>> = { '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8, '⅕': 1 / 5 }
const ZNAKY = Object.keys(ZLOMKY).join('')
/** Číslo tak, ako ho ľudia píšu do receptu: 200, 1,5, 1/2, 1 1/2, 1½, ½. */
export const CISLO = String.raw`(?:\d{1,4}\s?[${ZNAKY}]|[${ZNAKY}]|\d{1,3}\s(?:(?:a|and|und|и)\s)?\d\s?[/⁄]\s?\d{1,2}|\d{1,2}\s?[/⁄]\s?\d{1,2}|\d{1,5}(?:[.,]\d{1,3})?)`

export function hodnotaCisla(zapis: string): number {
  const t = zapis.trim().replace('⁄', '/')
  const znak = [...t].at(-1)!
  if (znak in ZLOMKY) return Number(t.slice(0, -1).trim() || 0) + ZLOMKY[znak]!
  const [, cele, hore, dole] = /^(?:(\d+)\s(?:\p{L}+\s)?)?(\d+)\s?\/\s?(\d+)$/u.exec(t) ?? []
  if (hore) return Number(cele ?? 0) + Number(hore) / (Number(dole) || 1)
  return Number(t.replace(',', '.'))
}

/** Slovo namiesto čísla: „pol hrnčeka“, „half a cup“, „tri štvrte litra“. */
const SLOVOM: readonly (readonly [RegExp, number])[] = [
  [/^(?:tri štvrte|tři čtvrtě|trištvrte|three quarters(?: of)?(?: an?)?|drei ?viertel|три четверти)(?=\s)/iu, 3 / 4],
  [/^(?:štvrť|čtvrt|a quarter(?: of)?(?: an?)?|quarter(?: of)?(?: an?)?|ein viertel|viertel|четверть)(?=\s)/iu, 1 / 4],
  [/^(?:pol|půl|half an?|half|eine? halbe[rs]?|ein halb|halbe[rs]?|пол|половина|половину)(?=\s)/iu, 1 / 2],
  [/^(?:poldruha|poldruhej|jeden a pol|jedna a pol|jeden a půl|jedna a půl|one and a half|anderthalb|eineinhalb|полтора|полторы)(?=\s)/iu, 3 / 2],
  [/^(?:one|eine?|einen|один|одна|одну|jeden|jedna|jedno|jednu)(?=\s)/iu, 1],
]

export interface CisloVTexte {
  readonly od: number
  /** Horný okraj rozsahu „2 – 3“. */
  readonly do: number | undefined
  readonly zvysok: string
}
const NA_ZACIATKU = new RegExp(String.raw`^(${CISLO})(?:\s?(?:[-–—]|až|az|to|or|bis|oder|alebo|nebo|до|или)\s?(${CISLO}))?(?![\d/])`, 'iu')

export function cisloNaZaciatku(text: string): CisloVTexte | undefined {
  const m = NA_ZACIATKU.exec(text)
  if (m) {
    const [od, do_] = [hodnotaCisla(m[1]!), m[2] === undefined ? undefined : hodnotaCisla(m[2])]
    if (!(od > 0)) return undefined
    return { od, do: do_ !== undefined && do_ > od ? do_ : undefined, zvysok: text.slice(m[0].length) }
  }
  for (const [vzor, od] of SLOVOM) {
    const s = vzor.exec(text)
    if (s) return { od, do: undefined, zvysok: text.slice(s[0].length) }
  }
  return undefined
}

/** Číslo do dát: najviac tri desatinné miesta. */
export const naText = (n: number): string => String(Math.round(n * 1000) / 1000)

// ─────────── zobrazenie ───────────

const METRICKE: ReadonlySet<string> = new Set(['g', 'dkg', 'kg', 'ml', 'cl', 'dl', 'l', 'oz'])
const PEKNE = [[1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾'], [1 / 8, '⅛']] as const

/** Gramy a litre desatinným číslom, lyžice, hrnčeky a kusy zlomkom, ako v kuchárke. */
export function cisloSlovom(n: number, jednotka: string | undefined, kod: string): string {
  const cele = Math.floor(n + 0.01)
  const zvysok = n - cele
  if (!METRICKE.has(jednotka ?? '')) {
    if (Math.abs(zvysok) <= 0.01) return String(cele)
    const zlomok = PEKNE.find(([h]) => Math.abs(zvysok - h) <= 0.01)
    if (zlomok) return `${cele || ''}${zlomok[1]}`
  }
  return new Intl.NumberFormat(kod, { useGrouping: false, maximumFractionDigits: 2 }).format(n)
}

/**
 * Tvar miery podľa čísla. Slovanské jazyky majú štyri: „lyžica|lyžice|lyžíc|lyžice“ (1, 2 – 4, 5 a viac, zlomok),
 * angličtina a nemčina dva, skratka jeden.
 */
export function tvarJednotky(n: number, tvary: string, kod: string): string {
  const t = tvary.split('|')
  if (t.length < 4) return t[n <= 1 ? 0 : t.length - 1]!
  if (!Number.isInteger(n)) return t[3]!
  const druh = new Intl.PluralRules(kod).select(n)
  return t[druh === 'one' ? 0 : druh === 'few' ? 1 : 2]!
}

export type NazvyJednotiek = Readonly<Record<JednotkaReceptu, string>>
type Mnozstvo = { readonly mnozstvo?: string | undefined; readonly mnozstvo_do?: string | undefined; readonly jednotka?: string | undefined }

/** „200 g“, „1½ lyžice“, „2 – 3 strúčiky“, „štipka“, „4“; prázdne, keď množstvo nie je. */
export function textMiery(s: Mnozstvo, nazvy: NazvyJednotiek, kod: string): string {
  const od = Number(s.mnozstvo)
  const nazov = (n: number) => (s.jednotka === undefined ? '' : jeJednotka(s.jednotka) ? tvarJednotky(n, nazvy[s.jednotka], kod) : s.jednotka)
  if (!s.mnozstvo || !Number.isFinite(od)) return nazov(1)
  const do_ = Number(s.mnozstvo_do)
  const rozsah = s.mnozstvo_do !== undefined && do_ > od
  return [`${cisloSlovom(od, s.jednotka, kod)}${rozsah ? ` – ${cisloSlovom(do_, s.jednotka, kod)}` : ''}`, nazov(rozsah ? do_ : od)].filter(Boolean).join(' ')
}
