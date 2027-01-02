// SPDX-License-Identifier: MPL-2.0
// Strop veľkosti zostavy. Appka má ísť aj na lacnom telefóne s pomalým internetom; bez stropu by nenápadne rástla
// po pár kilobajtoch. Kto ho prekročí, najprv hľadá, čo sa dá načítať neskôr (moduly/register.ts, lib/vopred.ts)
// alebo vynechať. Strop sa zvyšuje až potom a vedome, s dôvodom v správe commitu.

import { brotliCompressSync, constants } from 'node:zlib'

export interface Cast {
  readonly nazov: string
  readonly patri: (subor: string, vstupne: ReadonlySet<string>) => boolean
  /** Najviac toľkoto kB (1 kB = 1000 bajtov) po stlačení, spolu za všetky súbory časti. */
  readonly strop: number
}

const JEDLO = /(^|\/)jedlo-[^/]*\.webp$/
const KRESBA = /(^|\/)kresba-[^/]*\.webp$/
const SYMBOL = /(^|\/)symbol-[^/]*\.webp$/
const RODINA = /(^|\/)(clen|pochvala|vyzva)-[^/]*\.webp$/
/** Kód, štýly a texty hier (`menoSuboruHry` v zasuvka.ts) a ich obrázky. */
const HRY = /^assets\/hry-[^/]*\.(js|css)$/
const OBRAZOK_HRY = /(^|\/)(hra|karta)-[^/]*\.webp$/
const ZNAK_CASTI = /(^|\/)(menu|blok)-[^/]*\.(webp|svg)$/

/** Merané 23. 12. 2026 (docs/kontroly/2026-12-23-prve-otvorenie.md), strop je asi o desatinu vyššie. */
export const CASTI: readonly Cast[] = [
  // Bez tohto sa neukáže nič. Na „pomalom 3G“ je každých 40 kB sekunda čakania navyše.
  // Ostrá zostava má navyše kľúč na upozornenia (asi 100 bajtov), skúšobná nie; strop počíta s ním.
  { nazov: 'prvá obrazovka (kód a štýly)', patri: (s, vstupne) => vstupne.has(s), strop: 96 },
  // Pripomienky s jazykovými pravidlami pridali asi 60 kB, Prehľad s textami, kalendármi menín a počasím 30 kB, Dôležité dni
  // s textami piatich jazykov a zdrobneninami 50 kB, Recepty a jedálniček s mierami a časmi v piatich jazykoch 45 kB,
  // zbierka 104 receptov v dvoch jazykoch s čítaním nahlas 51 kB (sťahuje sa len jeden jazyk), Rozpočet so slovníkom kategórií
  // v piatich jazykoch 45 kB, Nápady a ciele rýchleho zápisu s textami v piatich jazykoch 33 kB, časť pre
  // učiteľov s údajmi školského roka v dvoch jazykoch 28 kB (kým si ju niekto nezapne, nespustí sa), fotky
  // s celou obrazovkou a s textami v piatich jazykoch 14 kB; prvá obrazovka na ne nečaká a zbierka sa číta, až keď ju
  // niekto otvorí. Zoznam 216 obrázkov jedál s odhadom, ktorý patrí ku ktorému receptu, má 7 kB a číta sa s receptami.
  // Vlastná fotka receptu, zvonček pridelenej pripomienky a nákup na ploche telefónu pridali spolu 7 kB. Odkazy pri poznámke
  // s textami v piatich jazykoch, zoznam 120 symbolov s ich slovami a jadro Nástenky 8 kB, jej obrazovky, premietanie a texty 17 kB.
  // Časti zoznamu receptov s odhadom kategórie v piatich jazykoch 5 kB; prvej obrazovke nepridali nič.
  // Farebné znaky pri nadpisoch a blokoch, hĺbka kariet, pozdrav, nástroje v Nastaveniach a vzhľad
  // Krajina 6 kB; kreslený Východ slnka (1 kB) sem prišiel z prvej obrazovky, číta ho len ten, kto ho má.
  // Zvieratká členov a pochvaly s textami v piatich jazykoch 11 kB; prvej obrazovke tiež nič. Text 24 ďalších receptov 7 kB.
  // „Kam to dáme?“ (0025): výber s náhľadom, čítanie kódov z obrázka, schránka, pretiahnutie a texty v piatich jazykoch 20 kB;
  // sťahuje sa po otvorení aplikácie na pozadí, prvej obrazovke pridalo menej než pol kB.
  // Výzvy na nástenke (kartička, cestička, výber, záver, riadok na Prehľade) s textami okna v piatich jazykoch 26 kB; prvej
  // obrazovke nič. Znenie úloh je v samostatných súboroch nižšie.
  // Záhradka (0030): záznamy v jadre so zálohou, riadok na Prehľade a stopa nákupu 3 kB; prvej obrazovke nič.
  // Druhá sada kľúčov a podpisov (0026) s oknom a textami 16 kB; je v časti s jadrom, na ktorú prvá obrazovka nečaká.
  // Ktorákoľvek obrazovka na nástenke a na ploche, premietanie na televízor a striedanie (0033) 12 kB: výber, okno premietania,
  // kartička a ich texty v piatich jazykoch; sťahuje sa, až keď si človek takú kartičku vyberá alebo ju má. Prvej obrazovke nič.
  { nazov: 'jadro, ostatné obrazovky, editor a texty', patri: (s, vstupne) => /\.(js|css)$/.test(s) && s.startsWith('assets/') && !vstupne.has(s) && !HRY.test(s), strop: 935 },
  // Úvod s textami v piatich jazykoch má každý, samotné hry sa stiahnu, až keď ich niekto otvorí, každá zvlášť.
  // Rám, had, mahjong, sudoku a pexeso 53 kB; šach, dáma, piškvorky, štyri v rade, pasians, pavúk, voľné polia, prší a sedma so
  // spoločnou doskou a dvoma druhmi kariet kreslenými v kóde 60 kB; texty všetkých hier v piatich jazykoch 25 kB. Jedna hra
  // je 5 až 20 kB a človek si stiahne len tú, ktorú otvorí, a texty len svojho jazyka.
  // Záhradka má 29 kB aj s textami v piatich jazykoch: celú scénu si maľuje kódom, namiesto obrázkov pozadia.
  // Dielňa má vlastnú fyziku, dvadsať levelov, všetky súčiastky aj stenu kreslené v kóde a texty v piatich jazykoch, spolu
  // 29 kB; ten, kto ju neotvorí, z nej stiahne len texty svojho jazyka (1 kB) a kresbu titulku.
  // Ovocný sad 11 kB, Krtkovia 12 kB a Potrubie 12 kB s textami aj titulkami: všetko je kreslené v kóde, žiadny nový obrázok.
  // Hudba 10 kB: nástroje, mriežka a zápis pesničky do súboru.
  // Pyramída s riešičom, Mlyn so súperom a doskou kreslenou v kóde a Kocky v priestore s textami v piatich
  // jazykoch 24 kB; kto ich neotvorí, nič z toho nesťahuje.
  // Mandaly a Omaľovánky 23 kB: kreslenie, desať mandál vypočítaných z čísel, pastelky a titulky 15 kB, texty v piatich jazykoch 8 kB.
  // Obrázky k nim nie sú žiadne. Prvej obrazovke nič.
  // Go (15 kB, s počítačom, ktorý si dohráva partie), Uhádni slovo (11 kB, väčšinu z toho sú vlastné slová piatich jazykov),
  // osemsmerovka (8 kB, tiež so slovami) a Reversi (6 kB); ich texty v piatich jazykoch pridali 13 kB.
  // Staviteľ kreslí v kóde dve sady dielov, oblohu, tiene aj nočné svetlá a má šesť predlôh: 18 kB a k tomu texty v piatich jazykoch.
  // Elektrotechnik 14 kB: výpočet obvodu, pätnásť úloh, desať súčiastok kreslených dvoma spôsobmi a texty v piatich jazykoch.
  // Hydraulika 12 kB: výpočet tlaku a prietoku, deväť úloh, kresby zariadení; spoločný rám náučných aktivít 5 kB.
  // Genetik 28 kB aj s textami v piatich jazykoch: zvieratko a lúka kreslené v kóde, dedičnosť, oprava DNA; k tomu spoločný kvíz.
  // Astronóm 32 kB aj s textami: poloha Slnka, Mesiaca a planét, 130 hviezd, kresba oblohy a planét v kóde.
  // Prvá pomoc a Praktické rady 54 kB: 232 kresieb krokov v kóde (postavy, uzly, kravaty, skladanie látky), metronóm a krátke texty
  // v piatich jazykoch. Dlhý text krokov je zvlášť v obsahu (obj-), stiahne sa len v zvolenom jazyku.
  // Vykopávky 65 kB aj s textami v piatich jazykoch: dvadsaťsedem nálezov, šesť kostier, päť živých zvierat, pätnásť krajín, zem, piesok aj skala sú kreslené v kóde;
  // ako obrázky by mali niekoľko stoviek kB a kosti by sa nedali rozobrať. Stiahne ich, len kto aktivitu otvorí.
  // Robot 43 kB: ostrovy, robot a veci kreslené v kóde, kocky, písanie a vlastný malý Python, 46 úloh s riešeniami; texty v piatich
  // jazykoch asi 10 kB. Kto ho neotvorí, stiahne z neho len texty svojho jazyka.
  // Meteorológ 30 kB aj s textami: krajina s počasím, oblaky počítané zo šumu, predpovedanie.
  // Remeselník 38 kB aj s textami: hrnčiarsky kruh s osvetlením bod po bode, krosná, vyhňa a dvanásť nástrojov.
  // Historik 60 kB aj s textami: 150 stavieb, postáv a predmetov, rieka so sedemnástimi zastávkami a šesť výjavov kreslených v kóde
  // namiesto obrázkov; stiahne ho len ten, kto ho otvorí.
  // Rastliny a huby 66 kB aj s textami v piatich jazykoch: dvadsať rastlín, listy, kôra a plody ôsmich stromov, desať húb a dvadsať podôb
  // krajiny sú kreslené v kóde; ako obrázky by mali vyše 1 MB. Stiahne ich, len kto aktivitu otvorí.
  // Ornitológ 50 kB aj s textami v piatich jazykoch: stavba 24 vtákov s pierkami, päť krajín v štyroch obdobiach, pohyb a hlasy sú
  // v kóde; ako obrázky by mali vyše megabajtu a vtáky by sa nehýbali. Stiahne ho, len kto aktivitu otvorí.
  // Návrh izby 68 kB, z toho 12 kB texty v piatich jazykoch: 95 kusov nábytku ako priestorové tvary, drevo, látky, tapety a podlahy
  // vo vzorcoch a vlastné skladanie obrazu so svetlom a tieňmi. Ako obrázky zo štyroch strán a v šiestich farbách by mal nábytok
  // desiatky megabajtov. Stiahne ho len ten, kto ho otvorí.
  // Pohľadnice 57 kB a texty v piatich jazykoch 13 kB: vyše deväťdesiat nálepiek, trinásť kvetov, desať vetvičiek, papiere a
  // štítky kreslené v kóde; ako obrázky by mali niekoľko stoviek kB a nedali by sa prefarbiť. Stiahne ich, len kto aktivitu otvorí.
  { nazov: 'hry', patri: (s, vstupne) => HRY.test(s) && !vstupne.has(s), strop: 1140 },
  // 36 obrázkov rastlín a 12 ozdôb Záhradky po 256 bodov má 485 kB; na telefóne sú až 200 bodov široké. Človek stiahne len tie,
  // ktoré v jeho záhrade práve sú.
  // Maľované kroky prvej pomoci (64 obrázkov) a praktických rád (60) pridali asi 4 MB; kto ich neotvorí, nič z nich nestiahne.
  { nazov: 'obrázky hier', patri: (s) => OBRAZOK_HRY.test(s), strop: 8600 },
  { nazov: 'jadro dokumentov (WebAssembly)', patri: (s) => s.endsWith('.wasm'), strop: 1050 },
  { nazov: 'písmo', patri: (s) => s.endsWith('.woff2'), strop: 140 },
  // Z obrázkov počasia (250 kB) sa sťahujú len tie, ktoré sú práve v predpovedi, a len tomu, kto si počasie zapol.
  // Krajina v štyroch ročných obdobiach vo dne a v noci pridala 195 kB; kto si ten vzhľad zvolí, stiahne z nej jeden obrázok.
  { nazov: 'obrázky', patri: (s) => /\.(webp|png|jpe?g|avif|svg)$/.test(s) && !JEDLO.test(s) && !KRESBA.test(s) && !SYMBOL.test(s) && !RODINA.test(s) && !OBRAZOK_HRY.test(s) && !ZNAK_CASTI.test(s), strop: 1010 },
  // Farebné znaky častí v menu, pri nadpisoch a na Prehľade: trinásť maľovaných 96 × 96 (55 kB) a vektorové ako náhrada (8 kB).
  // Menu vidí každý hneď a musí ho mať aj bez internetu, preto sú v základnej inštalácii.
  { nazov: 'znaky častí', patri: (s) => ZNAK_CASTI.test(s), strop: 75 },
  // 152 receptov zbierky a štyri všeobecné, každý v dvoch veľkostiach: malý má najviac 6 kB, veľký 25 kB. Nikto ich
  // nesťahuje dopredu; prídu, až keď ich má človek pred sebou. Strop chráni inštalátor a aplikáciu pre Android.
  { nazov: 'obrázky jedál', patri: (s) => JEDLO.test(s), strop: 4600 },
  // Znaky oddelení, kategórií, dní a termínov a obrázky prázdnych obrazoviek; tiež až keď ich človek vidí.
  // Šesť pozdravov na Prehľade a päť kresieb prvého spustenia, pripojenia, kódu, tabule a jedálnička 273 kB, nástroje
  // v Nastaveniach a prázdny kôš 68 kB, časti receptov a jedlá dňa 55 kB; človek si stiahne len tú, ktorú práve vidí.
  { nazov: 'kresby', patri: (s) => KRESBA.test(s), strop: 1260 },
  // 120 symbolov k odkazom a kartičkám; v prehliadači prídu len tie, ktoré niekto použil alebo si z nich vyberá.
  { nazov: 'symboly', patri: (s) => SYMBOL.test(s), strop: 660 },
  // Dvanásť zvieratiek členov, dvanásť obrázkov pochvál a dvanásť výziev, 128 × 128, každý najviac 10 kB. Sťahujú sa, až keď ich
  // niekto vidí.
  { nazov: 'zvieratká, pochvaly a výzvy', patri: (s) => RODINA.test(s), strop: 360 },
  // 169 úloh v piatich jazykoch; jeden človek stiahne jeden jazyk (6 až 7 kB), a to až keď nejakú výzvu má alebo si ju vyberá.
  { nazov: 'úlohy výziev', patri: (s) => /(^|\/)vyzvy-[^/]*\.json$/.test(s), strop: 36 },
  // Texty náučných aktivít a rád v piatich jazykoch (0031); jeden človek stiahne jeden jazyk tej, ktorú otvorí.
  { nazov: 'obsah objavov a rád', patri: (s) => /(^|\/)obj-[^/]*\.json$/.test(s), strop: 420 },
]

/** Koľko bajtov naozaj príde: text a WebAssembly stlačí Cloudflare (brotli 4), písmo a obrázky už stlačené sú. */
export function poSieti(subor: string, obsah: Uint8Array): number {
  return /\.(woff2|webp|png|jpe?g|avif)$/.test(subor) ? obsah.length : brotliCompressSync(obsah, { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } }).length
}

export interface VelkostCasti {
  readonly nazov: string
  readonly kB: number
  readonly strop: number
}

export function velkosti(subory: ReadonlyMap<string, number>, vstupne: ReadonlySet<string>, casti: readonly Cast[] = CASTI): readonly VelkostCasti[] {
  return casti.map(({ nazov, patri, strop }) => ({
    nazov,
    kB: Math.round([...subory].reduce((n, [s, bajty]) => (patri(s, vstupne) ? n + bajty : n), 0) / 1000),
    strop,
  }))
}

/** Hláška pre toho, komu zostavenie padlo; `undefined` = zmestí sa. */
export function prekroceneStropy(v: readonly VelkostCasti[]): string | undefined {
  const cez = v.filter((c) => c.kB > c.strop)
  if (cez.length === 0) return undefined
  return `Zostava prerástla strop (app/zostavenie/velkost.ts): ${cez.map((c) => `${c.nazov} má ${c.kB} kB, strop je ${c.strop} kB`).join('; ')}. Načítaj novú časť až vtedy, keď ju treba, alebo strop vedome zvýš.`
}
