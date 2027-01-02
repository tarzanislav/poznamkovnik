// SPDX-License-Identifier: MPL-2.0
// Do ktorej časti zoznamu recept patrí (0012, „Časti“). Pri zbierke to hovoria jej údaje, pri vlastnom recepte voľba človeka
// a bez nej odhad z názvu a surovín. Odhad nič neukladá: keď sa recept zmení, zmení sa s ním.

import type { Recept } from '@poznamkovnik/jadro'
import { normalizuj } from '../../lib/text'
import { druhVlastneho, KONIEC, SALAT, slova } from './obrazok'

/** V poradí, v akom idú na obrazovke. `ine` majú len vlastné recepty, pri ktorých sa nedá povedať nič. */
export const CASTI = ['polievky', 's_masom', 'bez_masa', 'prilohy', 'ranajky', 'pecivo', 'sladke', 'ine'] as const
export type Cast = (typeof CASTI)[number]
export const jeCast = (x: string | undefined): x is Cast => (CASTI as readonly (string | undefined)[]).includes(x)

// ───────── Voľba človeka v poli `stitky` ─────────

/** Predpona necháva v poli miesto aj iným štítkom; cudzie sa pri zmene časti nestratia. */
const PREDPONA = 'cast:'
/** Dvaja naraz bez internetu mohli zvoliť rôzne; potom platí na všetkých zariadeniach tá, ktorá je v zozname skôr. */
export const zvolenaCast = (stitky: readonly string[]): Cast | undefined => CASTI.find((c) => stitky.includes(PREDPONA + c))
export const sCastou = (stitky: readonly string[], cast: Cast | undefined): readonly string[] => [...stitky.filter((s) => !s.startsWith(PREDPONA)), ...(cast ? [PREDPONA + cast] : [])]

// ───────── Odhad ─────────
// Začiatky slov ako v obrazok.ts: všetkých päť jazykov, malými písmenami a bez diakritiky; nemecké aj uprostred slova.

const POLIEVKA = slova(
  'polievk', 'polievoc', 'polevk', 'vyvar', 'kapustnic', 'zelnack', 'kulajd', 'cesnack', 'cesnecka', 'drstk', 'gulasovk', 'demikat', 'borsc', 'gazpach', 'minestron', 'ramen',
  'soup', 'broth', 'chowder', '\\p{L}*suppe', '\\p{L}*bruhe', '\\p{L}*eintopf', 'суп', 'борщ', `щи${KONIEC}`, `уха${KONIEC}`, 'бульон', 'солянк', 'окрошк', 'рассольник', 'свекольник', 'харчо',
)
const RANAJKY = slova(
  'prazenic', 'omelet', 'volsk\\p{L} ok', 'hemenex', 'natierk', 'pomazank', 'hummus', 'ovsen', 'ovesn', 'krupicov', 'musli', 'granol', 'toast', 'hriank', 'topink', 'sendvic', 'chlebic', 'chl(?:ie|e)b v[oe] v[ae]j', 'michan\\p{L}* v[ae]j', 'tortill\\p{L} s[oe] syr',
  'scrambled', 'porridge', 'oatmeal', 'overnight oats', 'sandwich', 'fried egg', 'french toast', '\\p{L}*ruhrei', 'spiegelei', '\\p{L}*aufstrich', 'haferbrei', 'haferflock', 'griessbrei', 'яичниц', 'омлет', 'бутерброд', 'овсян', 'манн', 'каша', 'паштет', 'гренк',
  // Slané muffiny sú k desiate, nie k sladkému.
  '(?:slan|syrov|vaj[ei]\\p{L})\\p{L}* (?:syrov\\p{L}* )?muffin', 'cheese muffin', 'egg muffin',
  'smoothie', 'lassi', 'jogurtov\\p{L}* pohar', '(?:chrumkav|krupav)\\p{L}* (?:cicer|cizrn)',
)
const PRILOHA = slova(
  'zemiakova kas', 'bramborova kas', 'pyre', 'pire', 'hranolk', 'knedl', '(?:pecen|varen|opekan|chrumkav|krupav)\\p{L}* (?:zemiak|brambor)', 'dusen\\p{L}* (?:kys\\p{L}* )?(?:kapust|zel|ryz)', 'ryz[ae]\\s*$', 'tzatzik', 'tatarsk\\p{L} omack', 'loks[ei]', 'coleslaw',
  'mashed', 'fries', 'roast(?:ed)? potato', 'pommes', 'rosti', 'rotkohl', 'sauerkraut\\s*$', '\\p{L}*knodel', '\\p{L}*klosse', '\\p{L}*puree', 'пюре', 'картофель фри', 'гарнир', 'рис\\s*$', 'гречк', 'винегрет',
)
/** Názov, ktorý znie ako príloha, ale je sladký: ovocné knedle. */
const S_OVOCIM = slova('ovoc', 'sliv', 'svest', 'jahod', 'marhul', 'merun', 'cucoried', 'boruv', 'visn', 'tvaroh', 'fruit', 'plum', 'zwetschg', 'pflaum', 'marill', 'obst', 'фрукт')
const SLADKE = slova(
  'pecen\\p{L}* jabl[ck]', 'baked apple', 'bratapfel', 'opekanc', 'bobalk', 'zemlovk', 'sulan[ck]', 'skubank', 'baranok', 'beranek', 'rozteky', '(?:vanilkov|kokosov)\\p{L}* (?:rozk|rohl)', 'banan\\p{L}* chleb', 'vafl', 'kremes', 'kremrol', 'karamel', 'pusink', 'de[sz]+ert', 'lekvar', 'rezy', 'ryzov\\p{L}* nakyp',
  'banana bread', 'crumble', 'waff(?:le|el)', 'creme br', 'crepe', 'gingerbread', 'donut', 'scone', 'bananenbrot', 'milchreis', 'nachtisch', 'lebkuchen', 'вафл', 'пряник', 'десерт', 'шарлотк', 'безе', 'сырник',
)
const PECIVO = slova('vianock', 'vanock', 'tycink')
const MASO = slova(
  `mas[oae]${KONIEC}`, 'mas[oe]m', 'masov', 'kura(?!g)', 'kurc', 'kure(?!n)', 'kurat', 'kuri', 'slep[ai]c(?!\\p{L}* v[ae]j)', 'hydin', 'drubez', 'morac', 'morc', 'kruti', 'kac[ai]c', 'kach[ne]', 'husac', 'husi', 'bravc', 'veprov', 'hovad', 'hovez', 'tel[ae]c', 'jahn[ae]c', 'jehnec', 'jelen', 'divi?[ao]c', 'kralic', 'kralik', 'zverin', 'slanin', 'sunk', 'salam', 'klobas', 'jaternic', 'jitrnic', 'par[oe]k', 'park[yo]', 'spek(?!ul)',
  '(?:ud|uz)en\\p{L}*(?!\\p{L})(?! (?:syr|tofu|paprik|ostiep))', 'pecienk', 'jatr', 'krkovic', 'plieck', 'plec', 'panenk', 'rebr[aoi]', 'rebierk', 'zebir?[ek]', 'koleno', 'kare(?!n)', 'steak', 'stejk', 'chorizo', 'prosciut', 'pancet', 'kebab', 'gyros',
  'ryb', 'losos', 'pstruh', 'kap[or]?r', 'kapor', 'tresk', 'tuni?ak', 'makrel', 'sardin', 'ancovic', 'krevet', 'zubac', 'candat',
  `meat${KONIEC}`, 'chicken', 'beef', 'pork', `ham${KONIEC}`, 'bacon', 'sausage', 'turkey', 'duck', 'lamb', 'veal', `mince${KONIEC}`, 'ribs', 'pepperoni', 'fish', 'salmon', 'tuna', 'trout', `cod${KONIEC}`, 'shrimp', 'prawn', 'anchov',
  '\\p{L}*fleisch', 'hahnchen', 'huhn(?!erei)', 'pute', `ente${KONIEC}`, 'gans', 'rind', '\\p{L}*schwein', 'kalb', 'lamm', '\\p{L}*speck', '\\p{L}*schinken', '\\p{L}*wurst', `hack${KONIEC}`, 'sauerbraten', '\\p{L}*lachs', '\\p{L}*fisch', 'forelle', 'garnele', 'eisbein',
  'мяс', 'куриц', 'курин(?!\\p{L}* яй)', 'говя', 'свин', 'баран(?!к)', 'телят', 'индей', 'индюш', 'утк', 'фарш', 'ветчин', 'колбас', 'сосис', 'бекон', 'шашлык', 'пельмен', 'голубц', 'печенк', 'рыб', 'лосос', 'семг', 'тун(?:ец|ц)', 'треск', 'сельд', 'скумбри', 'кревет',
)
/** Rezeň môže byť aj z karfiolu a guláš z fazule: keď sú suroviny napísané, rozhodnú ony. */
const Z_MASA = slova('gulas', 'rezn', 'rezen', 'riz[ek]', 'fasirk', 'karbanat', 'sekana', 'svie?ckov', 'kotlet', 'burger', 'hamburger', 'bolon', 'biftek', 'goulash', '\\p{L}*schnitzel', '\\p{L}*gulasch', 'frikadell', 'bulett', 'гуляш', 'котлет')
const V_SUROVINACH = slova('rezn', 'rezen', 'riz[ek]', 'svie?ckov', 'kotlet', 'biftek', 'котлет')
const BEZ_MASA = slova('(?:bez|without|ohne|без) (?:mas|meat|fleisch|мяс)', 'vegan', 'vegetar', 'веган', 'вегетар')

function jeZMasa(nazov: string, suroviny: Recept['suroviny']): boolean {
  if (BEZ_MASA.test(nazov)) return false
  return MASO.test(nazov) || (suroviny.length === 0 && Z_MASA.test(nazov)) || suroviny.map((s) => normalizuj(s.nazov)).some((s) => MASO.test(s) || V_SUROVINACH.test(s))
}

export function odhadniCast(r: Pick<Recept, 'nazov' | 'suroviny'>): Cast {
  const n = normalizuj(r.nazov)
  if (POLIEVKA.test(n)) return 'polievky'
  if (SLADKE.test(n)) return 'sladke'
  if (RANAJKY.test(n)) return 'ranajky'
  if (PECIVO.test(n)) return 'pecivo'
  const maso = jeZMasa(n, r.suroviny)
  const priloha = SALAT.test(n) || PRILOHA.test(n)
  if (priloha) return S_OVOCIM.test(n) ? 'sladke' : maso ? 's_masom' : 'prilohy'
  const druh = druhVlastneho(r)
  if (druh === 'vlastny-sladke') return 'sladke'
  if (druh === 'vlastny-pecivo') return 'pecivo'
  if (maso) return 's_masom'
  // Bez surovín sa nevie, či v jedle mäso je; tvrdiť, že nie je, by mohla byť nepravda.
  return r.suroviny.length === 0 ? 'ine' : 'bez_masa'
}

export const castVlastneho = (r: Pick<Recept, 'nazov' | 'suroviny' | 'stitky'>): Cast => zvolenaCast(r.stitky) ?? odhadniCast(r)

// ───────── Rozdelenie zoznamu ─────────

export interface CastZoznamu<T> {
  readonly cast: Cast
  readonly recepty: readonly T[]
}
/** Každý recept práve raz, časti v poradí `CASTI`, prázdne vynechané. Poradie receptov v časti ostáva. */
export function rozdelNaCasti<T>(recepty: readonly T[], castReceptu: (r: T) => Cast): readonly CastZoznamu<T>[] {
  const podla = new Map<Cast, T[]>()
  for (const r of recepty) {
    const c = castReceptu(r)
    podla.get(c)?.push(r) ?? podla.set(c, [r])
  }
  return CASTI.flatMap((cast) => {
    const v = podla.get(cast)
    return v ? [{ cast, recepty: v }] : []
  })
}
