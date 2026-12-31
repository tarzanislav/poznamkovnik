// SPDX-License-Identifier: MPL-2.0
//
// Maľované symboly k odkazom, súborom a kartičkám (docs/rozhodnutia/0024). Obrázky sú v aplikácii; ukladá a prenáša sa len
// meno a číslo farby, preto sa mená nikdy nemenia ani nemažú (docs/nemenne-hodnoty.md). Logá firiem tu nie sú.

/** Bielosivé, dostanú zvolenú farbu. */
export const SYMBOLY_NA_ZAFARBENIE = [
  'balik', 'balon', 'banka-sklo', 'blesk', 'bublina', 'ceruzka', 'ciapka', 'diamant', 'dokument', 'film', 'fotoaparat', 'glob', 'hodiny', 'hudba',
  'hviezda', 'kalendar', 'kalkulacka', 'kluc', 'kniha', 'koleso', 'koruna', 'korytnacka', 'kvet', 'list', 'lupa', 'macka', 'mapa', 'maslicka', 'mesiac',
  'miesto', 'mikrofon', 'mikroskop', 'motyl', 'mozog', 'mrak', 'obalka', 'obrazok', 'pes', 'pocitac', 'prezentacia', 'priecinok', 'pripinacik',
  'puzzle', 'rybka', 'slnko', 'sluchadla', 'sova', 'srdce', 'stit', 'strom', 'tabula', 'tabulka', 'telefon', 'vlajka', 'vtacik', 'zajac', 'zalozka',
  'zamok', 'ziarovka', 'zvoncek',
] as const
export const SYMBOLY_FAREBNE = [
  'autobus', 'banka', 'bicykel', 'biologia', 'chemia', 'cudzi-jazyk', 'cvicenie', 'dejepis', 'dinosaurus', 'divadlo', 'duha', 'fyzika', 'hry',
  'hubarcenie', 'hudobna', 'informatika', 'internet', 'jazyk', 'jezko', 'kakao', 'kaviaren', 'kino', 'kocky', 'kon', 'kozmetika', 'kuchyna', 'kufor',
  'lekaren', 'lienka', 'lietadlo', 'liska', 'matematika', 'medved', 'moda', 'naradie', 'noviny', 'odpad', 'panda', 'plaz', 'pletenie', 'pocasie',
  'pranie', 'raketa', 'restauracia', 'rozvrh', 'rybarcenie', 'sach', 'slonik', 'stan', 'tanec', 'telesna', 'televizia', 'tucniak', 'upratovanie',
  'urad', 'vcielka', 'vlak', 'vytvarna', 'zahrada', 'zasielka',
] as const
export type MenoSymbolu = (typeof SYMBOLY_NA_ZAFARBENIE)[number] | (typeof SYMBOLY_FAREBNE)[number]

const zafarbene: ReadonlySet<string> = new Set(SYMBOLY_NA_ZAFARBENIE)
const vsetky: ReadonlySet<string> = new Set([...SYMBOLY_NA_ZAFARBENIE, ...SYMBOLY_FAREBNE])
export const jeNaZafarbenie = (meno: string): boolean => zafarbene.has(meno)
export const jeSymbol = (meno: unknown): meno is MenoSymbolu => typeof meno === 'string' && vsetky.has(meno)

/** Začiatky slov bez diakritiky; prvý riadok, v ktorom sa niektoré nájde, vyhráva. Čo má bodku, hľadá sa kdekoľvek. */
const SLOVA: readonly (readonly [MenoSymbolu, string])[] = [
  ['rozvrh', 'rozvrh stundenplan timetable edupage bakalari raspisan'],
  ['matematika', 'matemat math geogebra'],
  ['informatika', 'informat scratch program python microbit robot'],
  ['cudzi-jazyk', 'anglict nemcin nemcina francuz spaniel english deutsch duolingo slovick slovnik'],
  ['jazyk', 'sloven cestin citank jazyk pravopis gramat diktat'],
  ['biologia', 'biolog prirodoved prirodopis'],
  ['chemia', 'chemi'],
  ['fyzika', 'fyzik physik physic'],
  ['dejepis', 'dejep histor geschicht'],
  ['glob', 'geograf zemepis vlastived erdkund'],
  ['hudobna', 'hudobn hudebn'],
  ['vytvarna', 'vytvarn kresl malov kunst drawing'],
  ['telesna', 'telesn sport futbal fotbal hokej turnen'],
  ['mapa', 'mapy mapa maps karte trasa route'],
  ['hry', 'kahoot kviz quiz hra hry game spiel'],
  ['film', 'youtube youtu.be video film vimeo netflix'],
  ['televizia', 'televiz rtvs stvr.sk'],
  ['kino', 'kino cinema'],
  ['hudba', 'spotify hudba pesnick music musik lied'],
  ['mikrofon', 'podcast radio'],
  ['prezentacia', 'prezent present prasent powerpoint slides canva'],
  ['tabulka', 'tabulk tabell excel sheet'],
  ['kalendar', 'kalendar kalender calendar termin'],
  ['obalka', 'gmail email mail outlook mailto'],
  ['zasielka', 'zasielk zasilk packeta balik kurier paket parcel'],
  ['banka', 'bank banka sporitel sparkasse'],
  ['lekaren', 'lekar nemocnic ordinac arzt doctor apothek'],
  ['urad', 'urad slovensko.sk ministerstv rathaus'],
  ['restauracia', 'restaur pizz obed jedaln jidelna lunch'],
  ['kaviaren', 'kaviar kavarn kaffee coffee cafe'],
  ['kuchyna', 'recept varen vareni kuchar rezept recipe'],
  ['vlak', 'vlak zssk train bahn'],
  ['autobus', 'autobus bus cp.sk idos'],
  ['lietadlo', 'letenk ryanair flug flight'],
  ['kufor', 'dovolen booking hotel urlaub cestov travel'],
  ['pocasie', 'pocas shmu wetter weather'],
  ['noviny', 'novin dennik aktualit spravy news nachrichten'],
  ['bicykel', 'bicykl fahrrad bike'],
  ['zahrada', 'zahrad garten garden'],
  ['naradie', 'naradi dielna oprav werkzeug'],
  ['kniha', 'kniha knihy knizn buch book wikipedia'],
  ['fotoaparat', 'foto fotk photo'],
  ['internet', 'wifi router internet'],
  ['pocitac', 'pocitac computer notebook'],
  ['telefon', 'telefon mobil phone tel'],
  ['kluc', 'heslo kluc passwor'],
]
const bezDiakritiky = (t: string): string => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Symbol, ktorý odkaz dostane sám podľa názvu a adresy; zmeniť sa dá vždy. */
export function symbolOdkazu(nazov: string, adresa = ''): MenoSymbolu {
  const hladaj = (text: string): MenoSymbolu | undefined => {
    const holy = bezDiakritiky(text)
    const slova = holy.replace(/-/gu, '').split(/[^\p{L}\p{N}]+/u)
    // Slovo do troch písmen musí sedieť celé, „bus“ nie je v „business“.
    const sedi = (s: string): boolean => (s.includes('.') ? holy.includes(s) : slova.some((x) => (s.length < 4 ? x === s : x.startsWith(s))))
    return SLOVA.find(([, z]) => z.split(' ').some(sedi))?.[0]
  }
  return hladaj(nazov) ?? hladaj(adresa) ?? 'glob'
}

const PRIPONY: readonly (readonly [MenoSymbolu, number, string])[] = [
  ['dokument', 0, 'pdf'],
  ['dokument', 4, 'doc docx docm odt rtf txt md'],
  ['tabulka', 3, 'xls xlsx xlsm ods csv'],
  ['prezentacia', 1, 'ppt pptx pptm pps ppsx odp'],
  ['obrazok', 5, 'jpg jpeg png gif webp bmp heic tif tiff'],
  ['film', 4, 'mp4 mkv avi mov wmv webm m4v'],
  ['hudba', 5, 'mp3 wav m4a flac ogg wma aac'],
  ['balik', 1, 'zip 7z rar'],
]
/** Symbol a farba súboru podľa prípony; prázdna je priečinok. */
export function symbolSuboru(pripona: string): { readonly symbol: MenoSymbolu; readonly farba: number } {
  if (pripona === '') return { symbol: 'priecinok', farba: 2 }
  const p = PRIPONY.find(([, , z]) => z.split(' ').includes(pripona.toLowerCase()))
  return { symbol: p?.[0] ?? 'dokument', farba: p?.[1] ?? 7 }
}

/** Tá istá stránka má vždy tú istú farbu, rôzne stránky väčšinou rôznu. */
export function farbaPodla(text: string): number {
  let n = 0
  for (const z of text) n = (n * 31 + z.codePointAt(0)!) >>> 0
  return n % 7
}
