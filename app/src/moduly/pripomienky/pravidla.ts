// SPDX-License-Identifier: MPL-2.0
// Ako sa v piatich jazykoch povie „kedy“. Pravidlo je vzor a to, čo znamená; čo s tým, rieši rozpoznaj.ts.
//
// Vzor sa porovnáva s textom bez diakritiky a malými písmenami. Medzera je aspoň jedna medzera, ~ žiadna alebo viac.
// Značky: {c} počet (číslom aj slovom), {h} hodina radovou číslovkou, {d} deň v týždni, {g} deň po „do, od“,
// {k} deň v opakovaní („montags“), {m} mesiac slovom, {p} poradie v mesiaci, {D} deň, {M} mesiac a {Y} rok číslom,
// {H} hodina, {T} minúty, {=a|b} jedno zo slov. Čísla dostane funkcia v poradí v `n`, slová v `s`.
// Prvé pravidlo, ktoré sedí, text zaberie; presnejšie preto stoja pred všeobecnými. Keď vráti `undefined`, slovám sa
// nerozumie jednoznačne: ostanú v názve a ďalšie pravidlá v nich už nič nehľadajú.
// Obyčajné zátvorky musia byť (?:…), inak by posunuli poradie značiek.

import type { Jazyk } from '../../texty/jazyky'

export type CastDna = 'rano' | 'doobeda' | 'obed' | 'poobede' | 'vecer' | 'noc'
/** Deň, týždeň, mesiac, rok. */
export type Obdobie = 'D' | 'W' | 'M' | 'Y'

export interface Nalez {
  /** O koľko dní, týždňov… odo dneška. */
  readonly posun?: readonly [number, Obdobie]
  /** O koľko minút od tejto chvíle; určuje deň aj čas. */
  readonly minut?: number
  /** Najbližší taký deň v týždni, 0 = pondelok. */
  readonly den?: number
  /** „Budúci pondelok“: jeden povie ten najbližší, druhý ten v ďalšom týždni. */
  readonly buduci?: number
  readonly vikend?: true
  /** Deň, mesiac a rok; bez mesiaca najbližší taký deň, bez roka najbližší rok. */
  readonly datum?: readonly [number, number?, number?]
  /** „3/4“ v angličtine: deň a mesiac v oboch poradiach. */
  readonly lomka?: readonly [number, number, number?]
  readonly cas?: { readonly h: number; readonly m: number; /** 24-hodinový údaj, nie je čo domýšľať. */ readonly presny?: boolean }
  readonly cast?: CastDna
  /** Viac pravidiel = nejasné, vyberie človek. */
  readonly opakovanie?: readonly string[]
  /**
   * Samo osebe nestačí. „O siedmej“ alebo „v 7“ platí, len keď je v texte aj deň alebo keď stojí na kraji vety;
   * „evening“ len hneď pri dni alebo hodine, inak je to napríklad „evening dress“.
   */
  readonly slabe?: true
  /** Koniec obdobia („do piatku“). */
  readonly koniec?: true
  /** Údaj sa použije, ale z názvu sa nevyberie („pred 17:00“). */
  readonly nechaj?: true
}

export type Pravidlo = readonly [vzor: string, coZnamena: (n: readonly number[], s: readonly string[]) => Nalez | undefined]

export interface Slova {
  readonly cisla: Readonly<Record<string, number>>
  readonly hodiny: readonly string[]
  readonly dni: readonly string[]
  readonly dniOdDo: readonly string[]
  readonly dniOpakovane: readonly string[]
  readonly mesiace: readonly string[]
  /** Prvý, druhý, tretí, štvrtý, posledný. */
  readonly poradie: readonly string[]
  /** Čo stojí pred časom a patrí k nemu. */
  readonly predCasom: string
  readonly predDatumom: string
  /** Koniec obdobia. */
  readonly po: string
  /** Pred alebo po niečom: údaj platí, slová ostanú v názve. */
  readonly okolo: string
  /** Začiatok vety, ktorý k veci nepatrí: „pripomeň mi“. */
  readonly uvod: string
  readonly pravidla: readonly Pravidlo[]
}

// ─────────── čo pravidlo znamená ───────────

const DNI = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const
const FREQ: Readonly<Record<Obdobie, string>> = { D: 'DAILY', W: 'WEEKLY', M: 'MONTHLY', Y: 'YEARLY' }

const o = (n: number, co: Obdobie): Nalez => ({ posun: [n, co] })
const minuty = (minut: number): Nalez => ({ minut })
const den = (d: number): Nalez => ({ den: d })
const cas = (h: number, m = 0, presny = false): Nalez => ({ cas: { h, m, presny } })
/** O koľko minút pred celou (záporné) alebo po nej; „pol deviatej“ = 9, −30. */
const okoloCelej = (h: number, minut: number): Nalez => (minut < 0 ? cas(h === 1 ? 12 : h - 1, 60 + minut) : cas(h, minut))
const slabo = (n: Nalez): Nalez => ({ ...n, slabe: true })

export const kazde = (n: number, co: Obdobie, by = ''): string => `FREQ=${FREQ[co]}${n > 1 ? `;INTERVAL=${n}` : ''}${by && `;${by}`}`
export const dniTyzdna = (dni: readonly number[]): string => `BYDAY=${[...new Set(dni)].sort().map((d) => DNI[d]).join(',')}`
const opakuj = (...opakovanie: readonly string[]): Nalez => ({ opakovanie })
const kazdy = (n: number, co: Obdobie): Nalez => opakuj(kazde(n, co))
const vDni = (n: readonly number[]): Nalez => opakuj(kazde(1, 'W', dniTyzdna(n.filter((d) => !Number.isNaN(d)))))
const pracovne = (): Nalez => vDni([0, 1, 2, 3, 4])
const kazdyVMesiaci = (d: number): Nalez => opakuj(kazde(1, 'M', `BYMONTHDAY=${d}`))
const poradim = (p: number, d: number): string => kazde(1, 'M', `BYDAY=${p}${DNI[d]}`)
const tyVMesiaci = (p: number, d: number): Nalez => opakuj(poradim(p, d))
/** „Každý druhý pondelok“ môže byť raz za dva týždne aj druhý pondelok v mesiaci; prvý a posledný len v mesiaci. */
const kazdyNty = (p: number, d: number): Nalez => (p === 1 || p === -1 ? tyVMesiaci(p, d) : opakuj(kazde(p, 'W', dniTyzdna([d])), poradim(p, d)))
const denne = (cast: CastDna): Nalez => ({ ...kazdy(1, 'D'), cast })

const slovnik = (zapis: string): Readonly<Record<string, number>> =>
  Object.fromEntries(zapis.split(' ').flatMap((x) => {
    const [n, slova = ''] = x.split(':')
    return slova.split(',').map((s) => [s, Number(n)])
  }))

// ─────────── slovenčina ───────────

const sk: Slova = {
  cisla: slovnik('1:jeden,jednu,jedno 2:dva,dve 3:tri 4:styri 5:pat 6:sest 7:sedem 8:osem 9:devat 10:desat 11:jedenast 12:dvanast 14:strnast 15:patnast 20:dvadsat 30:tridsat 40:styridsat 45:styridsatpat'),
  hodiny: ['jednej', 'druhej', 'tretej', 'stvrtej', 'piatej', 'siestej', 'siedmej', 'osmej', 'deviatej', 'desiatej', 'jedenastej', 'dvanastej', 'trinastej', 'strnastej', 'patnastej', 'sestnastej', 'sedemnastej', 'osemnastej', 'devatnastej', 'dvadsiatej'],
  dni: ['pondelok', 'utorok', '(?<!dunajska )streda|stredu', '(?<!zeleny )stvrtok', '(?<!(?:velky|cierny) )piatok', '(?<!biela )sobota|sobotu', '(?<!kvetna )nedela|nedelu'],
  dniOdDo: ['pondelk[au]', 'utork[au]', 'stredy', 'stvrtk[au]', 'piatk[au]', 'soboty', 'nedele'],
  dniOpakovane: ['pondelky', 'utorky', 'stredy', 'stvrtky', 'piatky', 'soboty', 'nedele'],
  mesiace: ['januara?|jan', 'februara?|feb', 'marec|marca', 'aprila?|apr', 'maja?', 'juna?', 'jula?', 'augusta?|aug', 'septembr?e?r?a?|sept?', 'oktobr?e?r?a?|okt', 'novembr?e?r?a?|nov', 'decembr?e?r?a?|dec'],
  poradie: ['prv(?:y|u|a)', 'druh(?:y|u|a)', 'treti(?:u|a)?', 'stvrt(?:y|u|a)', 'posledn(?:y|u|a)'],
  predCasom: 'o|od|na|okolo|cca|asi',
  predDatumom: 'dna|v|vo|od|na',
  po: 'do',
  okolo: 'pred|po',
  uvod: 'pripomen(?:ut|te)? mi|pripomenut|nezabudnut|nezabudni',
  pravidla: [
    ['kazdy posledny den(?: v mesiaci| mesiaca)?', () => kazdyVMesiaci(-1)],
    ['(?:v )?posledny den (?:v mesiaci|v kazdom mesiaci|kazdeho mesiaca|mesiaca)', () => kazdyVMesiaci(-1)],
    ['kazd(?:y|u|a) {p} {d} (?:v mesiaci|mesiaca|v kazdom mesiaci)', ([p, d]) => tyVMesiaci(p!, d!)],
    ['(?:(?:v|vo|vzdy|vzdy v) )?{p} {d} (?:v mesiaci|mesiaca|v kazdom mesiaci|kazdy mesiac|kazdeho mesiaca)', ([p, d]) => tyVMesiaci(p!, d!)],
    ['kazd(?:y|u|a) {p} {d}', ([p, d]) => kazdyNty(p!, d!)],
    ['kazd(?:y|u|a) {d}(?:~,~{d})?(?: a (?:kazd(?:y|u) )?{d})?', vDni],
    ['vzdy (?:v|vo) {d}(?: a (?:v |vo )?{d})?', vDni],
    ['(?:v|vo|cez) {k}(?: a (?:v |vo |cez )?{k})?', vDni],
    ['kazdy (?:pracovny|vsedny) den|(?:v|cez) (?:pracovne|vsedne) dni', pracovne],
    ['kazdy {p} den', ([p]) => (p! > 1 ? kazdy(p!, 'D') : undefined)],
    ['kazdy {p} tyzden', ([p]) => (p! > 1 ? kazdy(p!, 'W') : undefined)],
    ['kazdy {p} mesiac', ([p]) => (p! > 1 ? kazdy(p!, 'M') : undefined)],
    ['(?:kazd(?:e|ych)|raz za) {c} dni', ([n]) => kazdy(n!, 'D')],
    ['(?:kazd(?:e|ych)|raz za) {c} tyzdn(?:e|ov)', ([n]) => kazdy(n!, 'W')],
    ['(?:kazd(?:e|ych)|raz za) {c} mesiac(?:e|ov)', ([n]) => kazdy(n!, 'M')],
    ['(?:kazd(?:e|ych)|raz za) {c} rok(?:y|ov)', ([n]) => kazdy(n!, 'Y')],
    ['kazdy mesiac(?: vzdy)? {D}(?:\\.|-?teho)(?!~\\d)', ([d]) => kazdyVMesiaci(d!)],
    ['kazdeho {D}(?:\\.|-?teho)?(?: dna)?(?: v mesiaci)?(?! {m})', ([d]) => kazdyVMesiaci(d!)],
    ['(?:vzdy )?{D}(?:\\.|-?teho)(?: den| dna)? (?:v mesiaci|v kazdom mesiaci|kazdy mesiac|kazdeho mesiaca)', ([d]) => kazdyVMesiaci(d!)],
    ['kazd(?:e|y|u) (?:rano|rana)', () => denne('rano')],
    ['kazdy vecer', () => denne('vecer')],
    ['kazd(?:e|y) poobedie|kazde popoludnie', () => denne('poobede')],
    ['kazdy den|kazdodenne', () => kazdy(1, 'D')],
    ['kazdy tyzden|raz (?:za tyzden|tyzdenne)', () => kazdy(1, 'W')],
    ['kazdy mesiac|raz (?:za mesiac|mesacne)', () => kazdy(1, 'M')],
    ['kazdy rok|kazdorocne|raz (?:za rok|rocne)', () => kazdy(1, 'Y')],
    ['(?<!\\d~?[x×] |\\d~?krat |krat )denne', () => slabo(kazdy(1, 'D'))],

    ['o {c} a pol hodiny', ([n]) => minuty(n! * 60 + 30)],
    ['o hodinu a pol', () => minuty(90)],
    ['o (?:pol ?hodin(?:u|y|ku)|polhodinu)', () => minuty(30)],
    ['o (?:stvrt ?hodin(?:u|y|ku))', () => minuty(15)],
    ['o (?:tri ?stvrte ?hodin(?:u|y|ku))', () => minuty(45)],
    ['o {c} minut(?:y|u)? (?:{c}|{h})', () => undefined],
    ['o {c} min(?:ut|uty|utu|utky|utiek)?', ([n]) => minuty(n!)],
    ['o {c} hodin(?:y|u)?', ([n]) => minuty(n! * 60)],
    ['o hodinu', () => minuty(60)],
    ['o {c} (?:dni|den)(?! (?:neskor|skor))', ([n]) => o(n!, 'D')],
    ['o {c} tyzd(?:ne|nov|en)(?! (?:neskor|skor))', ([n]) => o(n!, 'W')],
    ['o {c} mesiac(?:e|ov)?(?! (?:neskor|skor))', ([n]) => o(n!, 'M')],
    ['o {c} rok(?:y|ov)?(?! (?:neskor|skor))', ([n]) => o(n!, 'Y')],
    ['o pol ?roka', () => o(6, 'M')],
    ['o tyzden(?! (?:neskor|skor))', () => o(1, 'W')],
    ['o mesiac(?! (?:neskor|skor))', () => o(1, 'M')],
    ['o rok(?! (?:neskor|skor))', () => o(1, 'Y')],

    ['(?:(?:na|od) )?(?:dnes|dneska)', () => o(0, 'D')],
    ['(?:(?:na|od) )?pozajtra', () => o(2, 'D')],
    ['(?:(?:na|od) )?zajtra', () => o(1, 'D')],
    ['do zajtra', () => ({ ...o(1, 'D'), koniec: true })],
    ['(?:cez|na|tento|cez tento) vikend', () => ({ vikend: true })],
    ['(?:(?:v|vo|na) )?buduc(?:i|u) {d}', ([d]) => ({ buduci: d! })],
    ['(?:(?:v|vo|na) )?(?:najblizs(?:i|iu)|tento|tuto) {d}', ([d]) => den(d!)],

    ['(?:o )?pol {h}(?: hodine)?', ([h]) => okoloCelej(h!, -30)],
    ['(?:o )?stvrt na {c}', ([h]) => okoloCelej(h!, -45)],
    ['(?:o )?tri ?stvrte na {c}', ([h]) => okoloCelej(h!, -15)],
    ['o {h} hodine', ([h]) => cas(h!)],
    ['o {h}(?! svetovej)', ([h]) => slabo(cas(h!))],
    ['o {H}(?:-?ej)? hod(?:ine|\\.)?', ([h]) => cas(h!)],
    ['o {H}(?:-(?:ej|mej|tej))?', ([h]) => slabo(cas(h!))],
    ['{H} hod\\.?', ([h]) => slabo(cas(h!))],

    ['(?:zavcasu |skoro )?rano', () => ({ cast: 'rano' })],
    ['doobeda|dopoludnia|predpoludnim', () => ({ cast: 'doobeda' })],
    ['na obed|cez obed|na poludnie|napoludnie', () => ({ cast: 'obed' })],
    ['poobede|popoludni|odpoludnia', () => ({ cast: 'poobede' })],
    ['(?<!na )vecer', () => ({ cast: 'vecer' })],
    ['v noci', () => ({ cast: 'noc' })],
  ],
}

// ─────────── čeština ───────────

const cs: Slova = {
  cisla: slovnik('1:jeden,jednu,jedno 2:dva,dve 3:tri 4:ctyri 5:pet 6:sest 7:sedm 8:osm 9:devet 10:deset 11:jedenact 12:dvanact 14:ctrnact 15:patnact 20:dvacet 30:tricet 40:ctyricet 45:petactyricet'),
  hodiny: ['jedne|prvni', 'druhe', 'treti', 'ctvrte', 'pate', 'seste', 'sedme', 'osme', 'devate', 'desate', 'jedenacte', 'dvanacte'],
  dni: ['(?<!(?:velikonocni|cervene) )pondeli', 'utery|uterek', '(?<!popelecni )streda|stredu', '(?<!zeleny )ctvrtek', '(?<!(?:velky|cerny) )patek', '(?<!bila )sobota|sobotu', '(?<!kvetna )nedele|nedeli'],
  dniOdDo: ['pondelka', 'uterka', 'stredy', 'ctvrtk[au]', 'patk[au]', 'soboty', 'nedele'],
  dniOpakovane: ['pondelky', 'uterky', 'stredy', 'ctvrtky', 'patky', 'soboty', 'nedele'],
  mesiace: ['leden|ledna', 'unora?', 'brezen|brezna', 'duben|dubna', 'kveten|kvetna', 'cerven|cervna', 'cervenec|cervence', 'srpen|srpna', 'zari', 'rijen|rijna', 'listopadu?', 'prosinec|prosince'],
  poradie: ['prvni', 'druh(?:y|e|ou|a)', 'treti', 'ctvrt(?:y|e|ou|a)', 'posledni'],
  predCasom: 'v|ve|od|na|kolem|cca|asi|okolo',
  predDatumom: 'dne|v|ve|od|na',
  po: 'do',
  okolo: 'pred|po',
  uvod: 'pripomen(?:out|te)? mi|pripomenout|nezapomen(?:out)?',
  pravidla: [
    ['kazdy posledni den(?: v mesici| mesice)?', () => kazdyVMesiaci(-1)],
    ['posledni den (?:v mesici|v kazdem mesici|kazdeho mesice|mesice)', () => kazdyVMesiaci(-1)],
    ['kazd(?:y|e|ou|a) {p} {d} (?:v mesici|mesice|v kazdem mesici)', ([p, d]) => tyVMesiaci(p!, d!)],
    ['(?:(?:v|ve|vzdy|vzdy v) )?{p} {d} (?:v mesici|mesice|v kazdem mesici|kazdy mesic|kazdeho mesice)', ([p, d]) => tyVMesiaci(p!, d!)],
    ['kazd(?:y|e|ou|a) {p} {d}', ([p, d]) => kazdyNty(p!, d!)],
    ['kazd(?:y|e|ou|a) {d}(?:~,~{d})?(?: a (?:kazd(?:y|e|ou) )?{d})?', vDni],
    ['vzdy (?:v|ve) {d}(?: a (?:v |ve )?{d})?', vDni],
    ['(?:v|ve|o) {k}(?: a (?:v |ve |o )?{k})?', vDni],
    ['kazdy (?:pracovni|vsedni) den|(?:v|ve|o) (?:pracovni|vsedni) dny|ve vsedni dny', pracovne],
    ['kazdy {p} den', ([p]) => (p! > 1 ? kazdy(p!, 'D') : undefined)],
    ['kazdy {p} tyden', ([p]) => (p! > 1 ? kazdy(p!, 'W') : undefined)],
    ['kazdy {p} mesic', ([p]) => (p! > 1 ? kazdy(p!, 'M') : undefined)],
    ['obden', () => kazdy(2, 'D')],
    ['(?:kazd(?:e|ych)|jednou za) {c} (?:dny|dni|dnu)', ([n]) => kazdy(n!, 'D')],
    ['(?:kazd(?:e|ych)|jednou za) {c} tydn(?:y|u)', ([n]) => kazdy(n!, 'W')],
    ['(?:kazd(?:e|ych)|jednou za) {c} mesic(?:e|u)', ([n]) => kazdy(n!, 'M')],
    ['(?:kazd(?:e|ych)|jednou za) {c} (?:roky|let)', ([n]) => kazdy(n!, 'Y')],
    ['kazdy mesic(?: vzdy)? {D}(?:\\.|-?teho)(?!~\\d)', ([d]) => kazdyVMesiaci(d!)],
    ['kazdeho {D}(?:\\.|-?teho)?(?: dne)?(?: v mesici)?(?! {m})', ([d]) => kazdyVMesiaci(d!)],
    ['(?:vzdy )?{D}(?:\\.|-?teho)(?: den| dne)? (?:v mesici|v kazdem mesici|kazdy mesic|kazdeho mesice)', ([d]) => kazdyVMesiaci(d!)],
    ['kazd(?:e|y) rano', () => denne('rano')],
    ['kazdy vecer', () => denne('vecer')],
    ['kazde odpoledne', () => denne('poobede')],
    ['kazdy den|kazdodenne', () => kazdy(1, 'D')],
    ['kazdy tyden|jednou (?:za tyden|tydne)', () => kazdy(1, 'W')],
    ['kazdy mesic|jednou (?:za mesic|mesicne)', () => kazdy(1, 'M')],
    ['kazdy rok|kazdorocne|jednou (?:za rok|rocne)', () => kazdy(1, 'Y')],
    ['(?<!\\d~?[x×] |\\d~?krat |krat )denne', () => slabo(kazdy(1, 'D'))],

    ['za {c} a pul hodiny', ([n]) => minuty(n! * 60 + 30)],
    ['za hodinu a pul', () => minuty(90)],
    ['za pul ?hodin(?:y|u|ky|ku)', () => minuty(30)],
    ['za ctvrt ?hodin(?:y|u|ky|ku)', () => minuty(15)],
    ['za tri ?ctvrte ?hodin(?:y|u|ky|ku)', () => minuty(45)],
    ['za {c} minut(?:y|u)? {c}', () => undefined],
    ['za {c} min(?:ut|uty|utu)?', ([n]) => minuty(n!)],
    ['za {c} hodin(?:y|u)?', ([n]) => minuty(n! * 60)],
    ['za hodinu', () => minuty(60)],
    ['za {c} (?:dny|dni|dnu|den)', ([n]) => o(n!, 'D')],
    ['za {c} tyd(?:ny|nu|en)', ([n]) => o(n!, 'W')],
    ['za {c} mesic(?:e|u)?', ([n]) => o(n!, 'M')],
    ['za {c} (?:roky|rok|let)', ([n]) => o(n!, 'Y')],
    ['za pul ?roku', () => o(6, 'M')],
    ['za tyden', () => o(1, 'W')],
    ['za mesic', () => o(1, 'M')],
    ['za rok', () => o(1, 'Y')],

    ['(?:(?:na|od) )?(?:dnes|dneska)', () => o(0, 'D')],
    ['(?:(?:na|od) )?(?:pozitri|pozejtri)', () => o(2, 'D')],
    ['(?:(?:na|od) )?(?:zitra|zejtra|zitrka)', () => o(1, 'D')],
    ['do zitr(?:a|ka)', () => ({ ...o(1, 'D'), koniec: true })],
    ['o vikendu|(?:pres|na|tento|pres tento) vikend', () => ({ vikend: true })],
    ['(?:(?:v|ve|na) )?pristi {d}', ([d]) => ({ buduci: d! })],
    ['(?:(?:v|ve|na) )?(?:nejblizsi|tento|toto|tuto|tenhle|tohle|tuhle) {d}', ([d]) => den(d!)],

    ['(?:(?:v|ve|o) )?pul {h}', ([h]) => okoloCelej(h!, -30)],
    ['(?:(?:v|ve) )?ctvrt na {c}', ([h]) => okoloCelej(h!, -45)],
    ['(?:(?:v|ve) )?tri ?ctvrte na {c}', ([h]) => okoloCelej(h!, -15)],
    ['(?:v|ve) {c} hod(?:in|iny|inu|\\.)?', ([h]) => cas(h!)],
    ['(?:v|ve) {c}', ([h]) => slabo(cas(h!))],
    ['{H} hod\\.?', ([h]) => slabo(cas(h!))],

    ['(?:brzy )?rano', () => ({ cast: 'rano' })],
    ['dopoledne', () => ({ cast: 'doobeda' })],
    ['v poledne|na obed|pres obed', () => ({ cast: 'obed' })],
    ['odpoledne|odpo', () => ({ cast: 'poobede' })],
    ['(?<!na )vecer', () => ({ cast: 'vecer' })],
    ['v noci', () => ({ cast: 'noc' })],
  ],
}

// ─────────── angličtina ───────────

const en: Slova = {
  cisla: slovnik('1:one,an,a 2:two 3:three 4:four 5:five 6:six 7:seven 8:eight 9:nine 10:ten 11:eleven 12:twelve 14:fourteen 15:fifteen 20:twenty 25:twenty-five 30:thirty 40:forty 45:forty-five'),
  hodiny: ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'],
  dni: ['(?<!(?:easter|cyber) )monday', '(?<!shrove )tuesday', '(?<!ash )wednesday', '(?<!maundy )thursday', '(?<!(?:good|black) )friday', 'saturday', '(?<!(?:easter|palm) )sunday'],
  dniOdDo: ['mon', 'tues?', 'wed', 'thu(?:rs?)?', 'fri', 'sat', 'sun'],
  dniOpakovane: ['mondays', 'tuesdays', 'wednesdays', 'thursdays', 'fridays', 'saturdays', 'sundays'],
  mesiace: ['january|jan', 'february|feb', 'march|mar', 'april|apr', 'may', 'june|jun', 'july|jul', 'august|aug', 'september|sept?', 'october|oct', 'november|nov', 'december|dec'],
  poradie: ['first|1st', 'second|2nd', 'third|3rd', 'fourth|4th', 'last'],
  predCasom: 'at|from|around|about|@',
  predDatumom: 'on|from|this|this coming|for',
  po: 'by|until|till|to',
  okolo: 'before|after',
  uvod: "remind me (?:to|about|that)|remind me|remember to|don['’]?t forget (?:to|about)|don['’]?t forget",
  pravidla: [
    ['(?:on )?(?:(?:the|every|each) )?last day of (?:the|every|each) month', () => kazdyVMesiaci(-1)],
    ['(?:on )?(?:the |every |each )?{p} {d} (?:of|in) (?:the|every|each) month', ([p, d]) => tyVMesiaci(p!, d!)],
    ['(?:every|each) (?:other|alternate) {d}', ([d]) => opakuj(kazde(2, 'W', dniTyzdna([d!])))],
    ['(?:every|each) {p} {d}', ([p, d]) => kazdyNty(p!, d!)],
    ['(?:every|each) (?:{d}|{g})(?:~,~(?:{d}|{g}))?(?:,? (?:and|&) (?:every )?(?:{d}|{g}))?', vDni],
    ['(?:on )?{k}(?:~,~{k})?(?:,? (?:and|&) (?:on )?{k})?', vDni],
    ['(?:every|each) (?:weekday|workday|working day)|on (?:weekdays|workdays)|weekdays', pracovne],
    ['(?:every|each) weekend|(?:at|on) weekends', () => vDni([5, 6])],
    ['every other day', () => kazdy(2, 'D')],
    ['every other week|fortnightly|every fortnight', () => kazdy(2, 'W')],
    ['every other month', () => kazdy(2, 'M')],
    ['every {p} day', ([p]) => (p! > 1 ? kazdy(p!, 'D') : undefined)],
    ['(?:every|once every) {c} days', ([n]) => kazdy(n!, 'D')],
    ['(?:every|once every) {c} weeks', ([n]) => kazdy(n!, 'W')],
    ['(?:every|once every) {c} months', ([n]) => kazdy(n!, 'M')],
    ['(?:every|once every) {c} years', ([n]) => kazdy(n!, 'Y')],
    ['(?:every|each) month on the {D}(?:st|nd|rd|th)?', ([d]) => kazdyVMesiaci(d!)],
    ['(?:on )?(?:the )?{D}(?:st|nd|rd|th) (?:of|in)? ?(?:every|each|the) month', ([d]) => kazdyVMesiaci(d!)],
    ['(?:every|each) {D}(?:st|nd|rd|th)(?! (?:of )?{m})', ([d]) => kazdyVMesiaci(d!)],
    ['(?:every|each) morning', () => denne('rano')],
    ['(?:every|each) afternoon', () => denne('poobede')],
    ['(?:every|each) (?:evening|night)|nightly', () => denne('vecer')],
    ['(?:every|each) day|everyday', () => kazdy(1, 'D')],
    ['(?:every|each|once a) week', () => kazdy(1, 'W')],
    ['(?:every|each|once a) month', () => kazdy(1, 'M')],
    ['(?:every|each|once a) year|annually', () => kazdy(1, 'Y')],
    ['(?<!times |twice )daily', () => slabo(kazdy(1, 'D'))],
    ['(?<!times |twice )weekly', () => slabo(kazdy(1, 'W'))],
    ['(?<!times |twice )monthly', () => slabo(kazdy(1, 'M'))],
    ['(?<!times |twice )yearly', () => slabo(kazdy(1, 'Y'))],

    ['in an hour and a half', () => minuty(90)],
    ['in {c} and a half hours', ([n]) => minuty(n! * 60 + 30)],
    ['in (?:half an hour|half hour|a half hour)', () => minuty(30)],
    ['in (?:a )?quarter of an hour', () => minuty(15)],
    ['in three quarters of an hour', () => minuty(45)],
    ['in {c} min(?:ute)?s?|{c} min(?:ute)?s? from now', (n) => minuty(n.find((x) => x > 0)!)],
    ['in {c} (?:hours?|hrs?)|{c} (?:hours?|hrs?) from now', (n) => minuty(n.find((x) => x > 0)! * 60)],
    ['in {c} days?|{c} days? from now', (n) => o(n.find((x) => x > 0)!, 'D')],
    ['in {c} weeks?|{c} weeks? from (?:now|today)', (n) => o(n.find((x) => x > 0)!, 'W')],
    ['in {c} months?|{c} months? from now', (n) => o(n.find((x) => x > 0)!, 'M')],
    ['in {c} years?|{c} years? from now', (n) => o(n.find((x) => x > 0)!, 'Y')],
    ['in a fortnight', () => o(2, 'W')],
    ['a week (?:from )?tomorrow|tomorrow week', () => o(8, 'D')],
    ['a week (?:from|on) {d}', () => undefined],

    ['(?:for )?(?:today|this day)', () => o(0, 'D')],
    ['(?:for )?(?:the )?day after tomorrow', () => o(2, 'D')],
    ['(?:for )?tomorrow', () => o(1, 'D')],
    ['by tomorrow', () => ({ ...o(1, 'D'), koniec: true })],
    ['tonight', () => ({ ...o(0, 'D'), cast: 'vecer' })],
    ['this morning', () => ({ ...o(0, 'D'), cast: 'rano' })],
    ['this afternoon', () => ({ ...o(0, 'D'), cast: 'poobede' })],
    ['this evening', () => ({ ...o(0, 'D'), cast: 'vecer' })],
    ['(?:this|at the|on the|over the|for the) weekend', () => ({ vikend: true })],
    ['(?:on )?next (?:{d}|{g})', (n) => ({ buduci: n.find((x) => x >= 0)! })],
    ['(?:on|this) {g}', ([d]) => den(d!)],
    ['(?:on )?{m} {D}(?:st|nd|rd|th)?(?:,? {Y})?(?!~%)', ([m, d, y]) => ({ datum: [d!, m!, y!] })],
    ['by {m} {D}(?:st|nd|rd|th)?(?:,? {Y})?', ([m, d, y]) => ({ datum: [d!, m!, y!], koniec: true })],
    ['(?:on )?(?:the )?{D}(?:st|nd|rd|th)?(?: of)? {m}(?:,? {Y})?', ([d, m, y]) => ({ datum: [d!, m!, y!] })],
    ['on the {D}(?:st|nd|rd|th)', ([d]) => ({ datum: [d!] })],
    ['(?:on )?(?!24/7|1/[234](?!\\d)|2/3(?!\\d)|3/4(?!\\d)){D}/{D}(?:/{Y})?', ([a, b, y]) => ({ lomka: [a!, b!, y!] })],

    ['(?:(?:at|from|around|about|by|@) )?{H}(?:[:.]{T})?~(?:a\\.m\\.|am)', ([h, m]) => (h! > 12 ? undefined : cas(h! % 12, m || 0, true))],
    ['(?:(?:at|from|around|about|by|@) )?{H}(?:[:.]{T})?~(?:p\\.m\\.|pm)', ([h, m]) => (h! > 12 ? undefined : cas((h! % 12) + 12, m || 0, true))],
    ['(?:at )?half past {h}', ([h]) => okoloCelej(h!, 30)],
    ['(?:at )?(?:a )?quarter past {h}', ([h]) => okoloCelej(h!, 15)],
    ['(?:at )?(?:a )?quarter to {h}', ([h]) => okoloCelej(h!, -15)],
    ['(?:at )?(?:five|ten|twenty) (?:past|to) {h}', () => undefined],
    ['at half {h}', ([h]) => okoloCelej(h!, 30)],
    ["(?:at )?(?:{H}|{h}) o['’]?clock", (n) => cas(n.find((x) => x > 0)!)],
    ['at {h}', ([h]) => slabo(cas(h!))],
    ['at {H}', ([h]) => slabo(cas(h!))],

    ['(?:at )?(?:noon|midday)|at lunchtime|at lunch', () => ({ cast: 'obed' })],
    ['in the morning', () => ({ cast: 'rano' })],
    ['in the afternoon', () => ({ cast: 'poobede' })],
    ['in the evening|at night', () => ({ cast: 'vecer' })],
    ['(?:early )?morning', () => slabo({ cast: 'rano' })],
    ['afternoon', () => slabo({ cast: 'poobede' })],
    ['evening|night', () => slabo({ cast: 'vecer' })],
  ],
}

// ─────────── nemčina ───────────

const de: Slova = {
  cisla: slovnik('1:ein,eine,einem,einer,einen 2:zwei 3:drei 4:vier 5:funf,fuenf 6:sechs 7:sieben 8:acht 9:neun 10:zehn 11:elf 12:zwolf,zwoelf 14:vierzehn 15:funfzehn,fuenfzehn 20:zwanzig 30:dreissig,dreisig 40:vierzig 45:funfundvierzig'),
  hodiny: ['ein|eins', 'zwei', 'drei', 'vier', 'fue?nf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwoe?lf'],
  dni: ['(?<!(?:rosen|oster|pfingst))montag', 'dienstag', 'mittwoch', '(?<!grun)donnerstag', '(?<!(?:kar|black ))freitag', 'samstag|sonnabend', '(?<!(?:oster|palm|pfingst))sonntag'],
  dniOdDo: ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'],
  dniOpakovane: ['montags', 'dienstags', 'mittwochs', 'donnerstags', 'freitags', 'samstags|sonnabends', 'sonntags'],
  mesiace: ['januar|janner|jan', 'februar|feb', 'mae?rz', 'april|apr', 'mai', 'juni|jun', 'juli|jul', 'august|aug', 'september|sept?', 'oktober|okt', 'november|nov', 'dezember|dez'],
  poradie: ['ersten?', 'zweiten?', 'dritten?', 'vierten?', 'letzten?'],
  predCasom: 'um|ab|gegen|von',
  predDatumom: 'am|den|ab|ab dem|vom|fue?r|fue?r den',
  po: 'bis|bis zum|bis um',
  okolo: 'vor|nach|vor dem|nach dem',
  uvod: 'erinnere? mich (?:an|daran)|erinnere? mich|nicht vergessen:?',
  pravidla: [
    ['(?:am |jeden )?letzten tag (?:im|des|jeden|jedes|eines jeden) monats?', () => kazdyVMesiaci(-1)],
    ['(?:am |jeden )?{p} {d} (?:im|des|jeden|jedes|eines jeden) monats?', ([p, d]) => tyVMesiaci(p!, d!)],
    ['jeden {p} {d}', ([p, d]) => kazdyNty(p!, d!)],
    ['jeden (?:{d}|{g})(?:~,~(?:{d}|{g}))?(?: und (?:jeden )?(?:{d}|{g}))?', vDni],
    ['(?:immer )?{k}(?:~,~{k})?(?: und {k})?', vDni],
    ['immer am {d}', vDni],
    ['jeden (?:werktag|arbeitstag|wochentag)|an (?:werktagen|wochentagen|arbeitstagen)|werktags|wochentags', pracovne],
    ['jedes wochenende|an wochenenden', () => vDni([5, 6])],
    ['jeden {p} tag', ([p]) => (p! > 1 ? kazdy(p!, 'D') : undefined)],
    ['jede zweite woche', () => kazdy(2, 'W')],
    ['jede dritte woche', () => kazdy(3, 'W')],
    ['jeden {p} monat', ([p]) => (p! > 1 ? kazdy(p!, 'M') : undefined)],
    ['alle {c} tage', ([n]) => kazdy(n!, 'D')],
    ['alle {c} wochen', ([n]) => kazdy(n!, 'W')],
    ['alle {c} monate', ([n]) => kazdy(n!, 'M')],
    ['alle {c} jahre', ([n]) => kazdy(n!, 'Y')],
    ['(?:immer )?am {D}\\. (?:jeden|jedes|im|des|eines jeden) monats?', ([d]) => kazdyVMesiaci(d!)],
    ['jeden monat am {D}\\.(?!~\\d)(?! {m})', ([d]) => kazdyVMesiaci(d!)],
    ['jeden {D}\\.(?: (?:im|des) monats?)?(?!~\\d)(?! {m})', ([d]) => kazdyVMesiaci(d!)],
    ['jeden morgen|jeden tag fruh', () => denne('rano')],
    ['jeden vormittag', () => denne('doobeda')],
    ['jeden mittag', () => denne('obed')],
    ['jeden nachmittag', () => denne('poobede')],
    ['jeden abend', () => denne('vecer')],
    ['jeden tag', () => kazdy(1, 'D')],
    ['jede woche|einmal (?:pro|in der) woche', () => kazdy(1, 'W')],
    ['jeden monat|einmal (?:pro|im) monat', () => kazdy(1, 'M')],
    ['jedes jahr|alljahrlich|einmal (?:pro|im) jahr', () => kazdy(1, 'Y')],
    ['(?<!mal )tae?glich', () => slabo(kazdy(1, 'D'))],
    ['(?<!mal )woe?chentlich', () => slabo(kazdy(1, 'W'))],
    ['(?<!mal )monatlich', () => slabo(kazdy(1, 'M'))],
    ['(?<!mal )jae?hrlich', () => slabo(kazdy(1, 'Y'))],

    ['in (?:anderthalb|eineinhalb) stunden', () => minuty(90)],
    ['in {c}einhalb stunden', ([n]) => minuty(n! * 60 + 30)],
    ['in einer halben stunde', () => minuty(30)],
    ['in einer viertel ?stunde', () => minuty(15)],
    ['in einer dreiviertel ?stunde', () => minuty(45)],
    ['in {c} min(?:ute|uten)?\\.?', ([n]) => minuty(n!)],
    ['in {c} (?:stunden?|std\\.?)', ([n]) => minuty(n! * 60)],
    ['heute in {c} wochen?', ([n]) => o(n!, 'W')],
    ['heute in {c} tagen', ([n]) => o(n!, 'D')],
    ['in {c} tag(?:en|e)?', ([n]) => o(n!, 'D')],
    ['in {c} wochen?', ([n]) => o(n!, 'W')],
    ['in {c} monat(?:en|e)?', ([n]) => o(n!, 'M')],
    ['in {c} jahr(?:en|e)?', ([n]) => o(n!, 'Y')],
    ['in einem halben jahr', () => o(6, 'M')],

    ['heute (?:morgen|frue?h)', () => ({ ...o(0, 'D'), cast: 'rano' })],
    ['(?:fue?r )?heute', () => o(0, 'D')],
    ['(?:fue?r )?ue?bermorgen', () => o(2, 'D')],
    ['bis (?:morgen)', () => ({ ...o(1, 'D'), koniec: true })],
    ['(?:am|frue?h am) morgen|morgens', () => ({ cast: 'rano' })],
    ['(?<!guten )(?:fue?r )?morgen', () => o(1, 'D')],
    ['(?:am|dieses|ue?bers|fue?rs) wochenende', () => ({ vikend: true })],
    ['(?:am )?nae?chsten (?:{d}|{g})', (n) => ({ buduci: n.find((x) => x >= 0)! })],
    ['(?:am )?(?:diesen|kommenden) {d}', ([d]) => den(d!)],
    ['am {g}\\.?', ([d]) => den(d!)],
    ['(?:am )?{d}(?:morgen| morgen| fruh| frueh)', ([d]) => ({ den: d!, cast: 'rano' })],
    ['(?:am )?{d}vormittag', ([d]) => ({ den: d!, cast: 'doobeda' })],
    ['(?:am )?{d}mittag', ([d]) => ({ den: d!, cast: 'obed' })],
    ['(?:am )?{d}nachmittag', ([d]) => ({ den: d!, cast: 'poobede' })],
    ['(?:am )?{d}abend', ([d]) => ({ den: d!, cast: 'vecer' })],

    ['(?:um )?halb {h}', ([h]) => okoloCelej(h!, -30)],
    ['(?:um )?viertel nach {h}', ([h]) => okoloCelej(h!, 15)],
    ['(?:um )?viertel vor {h}', ([h]) => okoloCelej(h!, -15)],
    ['(?:um )?dreiviertel {h}', ([h]) => okoloCelej(h!, -15)],
    ['(?:um )?(?:fue?nf|zehn|zwanzig) (?:vor|nach) (?:halb )?{h}', () => undefined],
    ['(?:(?:um|ab|gegen|von) )?{H} uhr {T}', ([h, m]) => cas(h!, m!, true)],
    ['(?:(?:um|ab|gegen|von) )?(?:{H}|{h}) uhr', (n) => cas(n.find((x) => x >= 0)!)],
    ['bis (?:um )?{H} uhr', ([h]) => ({ ...cas(h!), koniec: true })],
    ['(?:um|gegen) {h}', ([h]) => slabo(cas(h!))],
    ['(?:um|gegen|ab) {H}', ([h]) => slabo(cas(h!))],

    ['am vormittag|vormittags', () => ({ cast: 'doobeda' })],
    ['am nachmittag|nachmittags', () => ({ cast: 'poobede' })],
    ['(?:am|zu) mittag|mittags', () => ({ cast: 'obed' })],
    ['am abend|abends', () => ({ cast: 'vecer' })],
    ['in der nacht|nachts', () => ({ cast: 'noc' })],
    ['vormittag', () => slabo({ cast: 'doobeda' })],
    ['nachmittag', () => slabo({ cast: 'poobede' })],
    ['mittag', () => slabo({ cast: 'obed' })],
    ['abend', () => slabo({ cast: 'vecer' })],
    ['frue?h', () => slabo({ cast: 'rano' })],
  ],
}

// ─────────── ruština ───────────

const ru: Slova = {
  cisla: slovnik('1:один,одну 2:два,две 3:три 4:четыре 5:пять 6:шесть 7:семь 8:восемь 9:девять 10:десять 11:одиннадцать 12:двенадцать 14:четырнадцать 15:пятнадцать 20:двадцать 30:тридцать 40:сорок 45:сорок пять'),
  hodiny: ['первого', 'второго', 'третьего', 'четвертого', 'пятого', 'шестого', 'седьмого', 'восьмого', 'девятого', 'десятого', 'одиннадцатого', 'двенадцатого'],
  dni: ['понедельник', 'вторник', 'среду', '(?<!чистый )четверг', '(?<!черная )пятница|(?<!черную )пятницу', 'суббота|субботу', '(?<!вербное )воскресенье'],
  dniOdDo: ['понедельник[ау]', 'вторник[ау]', 'сред[ые]', 'четверг[ау]', 'пятниц[ые]', 'суббот[ые]', 'воскресень[яю]'],
  dniOpakovane: ['понедельникам', 'вторникам', 'средам', 'четвергам', 'пятницам', 'субботам', 'воскресеньям'],
  mesiace: ['января|янв', 'февраля|фев', 'марта', 'апреля|апр', 'мая', 'июня', 'июля', 'августа|авг', 'сентября|сент?', 'октября|окт', 'ноября|ноя', 'декабря|дек'],
  poradie: ['перв(?:ый|ую|ое|ая)', 'втор(?:ой|ую|ое|ая)', 'трет(?:ий|ью|ье|ья)', 'четверт(?:ый|ую|ое|ая)', 'последн(?:ий|юю|ее|яя)'],
  predCasom: 'в|во|с|на|к|около',
  predDatumom: 'в|во|с|со|на',
  po: 'до|по',
  okolo: 'перед|после',
  uvod: 'напомни(?:ть)? мне|напомни(?:ть)?|не забыть|не забудь',
  pravidla: [
    ['(?:(?:в|каждый) )?последний день (?:каждого )?месяца|каждый последний день', () => kazdyVMesiaci(-1)],
    ['(?:(?:в|во) )?(?:кажд(?:ый|ую|ое) )?{p} {d} (?:каждого )?месяца|{p} {d} в месяце', (n) => tyVMesiaci(...(n.filter((x) => !Number.isNaN(x)) as [number, number]))],
    ['кажд(?:ый|ую|ое|ая) {p} {d}', ([p, d]) => kazdyNty(p!, d!)],
    ['кажд(?:ый|ую|ое|ая) (?:{d}|среда)(?:~,~{d})?(?: и (?:кажд(?:ый|ую|ое) )?{d})?', (n) => vDni(n.every(Number.isNaN) ? [2] : n)],
    ['по {k}(?:~,~{k})?(?: и (?:по )?{k})?', vDni],
    ['по будням|каждый (?:будний|рабочий) день|в будни|по будним дням|по рабочим дням', pracovne],
    ['по выходным|каждые выходные', () => vDni([5, 6])],
    ['каждый {p} день', ([p]) => (p! > 1 ? kazdy(p!, 'D') : undefined)],
    ['каждую {p} неделю', ([p]) => (p! > 1 ? kazdy(p!, 'W') : undefined)],
    ['каждый {p} месяц', ([p]) => (p! > 1 ? kazdy(p!, 'M') : undefined)],
    ['(?:каждые|раз в) {c} (?:дня|дней)', ([n]) => kazdy(n!, 'D')],
    ['(?:каждые|раз в) {c} недел[иь]', ([n]) => kazdy(n!, 'W')],
    ['(?:каждые|раз в) {c} месяц(?:а|ев)', ([n]) => kazdy(n!, 'M')],
    ['(?:каждые|раз в) {c} (?:года|лет)', ([n]) => kazdy(n!, 'Y')],
    ['(?:каждое )?{D}(?:-?(?:го|е))?(?: числ[ао])? каждого месяца|каждое {D}(?:-?е)? число|каждого {D}(?:-?го)?(?: числа)?|каждый месяц {D}(?:-?го)?(?: числа)?(?!~[.:]?\\d)(?! {m})', (n) => kazdyVMesiaci(n.find((x) => x > 0)!)],
    ['каждое утро|по утрам', () => denne('rano')],
    ['каждый вечер|по вечерам', () => denne('vecer')],
    ['каждый день|ежедневно', () => kazdy(1, 'D')],
    ['каждую неделю|еженедельно|раз в неделю', () => kazdy(1, 'W')],
    ['каждый месяц|ежемесячно|раз в месяц', () => kazdy(1, 'M')],
    ['каждый год|ежегодно|раз в год', () => kazdy(1, 'Y')],

    ['через полтора часа', () => minuty(90)],
    ['через пол ?часа', () => minuty(30)],
    ['через четверть часа', () => minuty(15)],
    ['через {c} (?:мин|минут[уы]?)', ([n]) => minuty(n!)],
    ['через {c} (?:ч|час(?:а|ов)?)', ([n]) => minuty(n! * 60)],
    ['через час', () => minuty(60)],
    ['через {c} (?:день|дня|дней)', ([n]) => o(n!, 'D')],
    ['через {c} недел[юиь]', ([n]) => o(n!, 'W')],
    ['через {c} месяц(?:а|ев)?', ([n]) => o(n!, 'M')],
    ['через {c} (?:год|года|лет)', ([n]) => o(n!, 'Y')],
    ['через полгода', () => o(6, 'M')],
    ['через неделю', () => o(1, 'W')],
    ['через месяц', () => o(1, 'M')],
    ['через год', () => o(1, 'Y')],

    ['(?:на )?сегодня', () => o(0, 'D')],
    ['(?:на )?послезавтра', () => o(2, 'D')],
    ['до завтра', () => ({ ...o(1, 'D'), koniec: true })],
    ['(?:на )?завтра', () => o(1, 'D')],
    ['(?:в|на|в эти|на этих) выходны[ех]', () => ({ vikend: true })],
    ['(?:(?:в|во|на) )?следующ(?:ий|ую|ее) {d}', ([d]) => ({ buduci: d! })],
    ['(?:(?:в|во|на) )?(?:эт(?:от|у|о)|ближайш(?:ий|ую|ее)) {d}', ([d]) => den(d!)],
    ['к {g}', ([d]) => ({ den: d!, koniec: true })],
    ['(?:до )?{D}(?:-?го)?(?: числа)? {m}(?: {Y})?(?: г(?:ода|\\.)?)?', ([d, m, y]) => ({ datum: [d!, m!, y!] })],
    ['{D}(?:-?го)? числа|{D}-?го', (n) => ({ datum: [n.find((x) => x > 0)!] })],

    ['(?:(?:в|во) )?(?:половине|пол ?){h}|в половине {h}', (n) => okoloCelej(n.find((x) => x > 0)!, -30)],
    ['(?:(?:в|во) )?четверть {h}', ([h]) => okoloCelej(h!, -45)],
    ['без четверти {c}', ([h]) => okoloCelej(h!, -15)],
    ['без (?:пяти|десяти|двадцати) {c}', () => undefined],
    ['(?:(?:в|к|с) )?{c}(?: час(?:а|ов)?)? {=утра|дня|вечера|ночи}', ([h], [s]) => (h! > 12 ? undefined : cas(s === 'вечера' || s === 'дня' ? (h! % 12) + 12 : h! % 12, 0, true))],
    ['в час {=дня|ночи}', (_, [s]) => cas(s === 'дня' ? 13 : 1, 0, true)],
    ['(?:в|к|с) {c} час(?:а|ов)?', ([h]) => cas(h!)],
    ['в {c}', ([h]) => slabo(cas(h!))],

    ['(?:рано )?утром', () => ({ cast: 'rano' })],
    ['в обед|в полдень', () => ({ cast: 'obed' })],
    ['после обеда|(?<!(?:с|перед) )днем(?! (?:рождения|свадьбы))', () => ({ cast: 'poobede' })],
    ['вечером', () => ({ cast: 'vecer' })],
    ['ночью', () => ({ cast: 'noc' })],
  ],
}

export const SLOVA: Readonly<Record<Jazyk, Slova>> = { sk, cs, en, de, ru }
