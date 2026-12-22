// SPDX-License-Identifier: MPL-2.0
//
// Vkladanie zo schránky. Z cudzieho HTML sa berie LEN text, nadpisy, odrážky, zaškrtávanie, tučné
// a kurzíva; všetko ostatné (skripty, obrázky, štýly, odkazy, formuláre) sa zahodí.
// Vstup sa číta v odpojenom dokumente a nikdy sa nevykresľuje – výsledkom sú uzly editora.

import { Fragment, Slice, type Mark, type Node } from 'prosemirror-model'
import { jeVZozname, NAJVIAC_ODSADENIE, schema, type DruhBloku } from './schema'

const ZAHODIT = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'HEAD', 'TITLE', 'META', 'LINK', 'BUTTON', 'SELECT', 'TEXTAREA', 'AUDIO', 'VIDEO', 'CANVAS'])
const BLOKOVE = new Set(['P', 'DIV', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'MAIN', 'ASIDE', 'NAV', 'BLOCKQUOTE', 'PRE', 'TABLE', 'TR', 'UL', 'OL', 'LI', 'DL', 'DT', 'DD', 'FIGURE', 'FIGCAPTION', 'ADDRESS', 'HR', 'FORM', 'BODY'])
const TUCNE = new Set(['B', 'STRONG'])
const KURZIVA = new Set(['I', 'EM'])

/** Poistka proti obrovskej stránke: toľko blokov sa vloží najviac. */
const NAJVIAC_BLOKOV = 5000

interface Rozpisany {
  druh: DruhBloku
  vlastnosti: Record<string, unknown>
  text: Node[]
}

/** Neviditeľné a riadiace znaky, ktorými sa dá pomiešať smer alebo skryť text. */
export function ocistiText(text: string): string {
  return text
    .replace(/\u00a0/g, ' ')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff\ufffc]/g, '')
}

export function blokyZHtml(koren: ParentNode & { readonly childNodes: NodeListOf<ChildNode> }): Node[] {
  const hotove: Node[] = []
  let blok: Rozpisany | undefined

  const uzavri = () => {
    if (!blok) return
    const b = blok
    blok = undefined
    // Medzery na krajoch vznikajú z odsadenia v zdrojovom HTML.
    const text = orezKraje(b.text)
    if (text.length > 0 && hotove.length < NAJVIAC_BLOKOV) hotove.push(schema.nodes[b.druh]!.create(b.vlastnosti, text))
  }
  const zacni = (druh: DruhBloku, vlastnosti: Record<string, unknown> = {}) => {
    uzavri()
    blok = { druh, vlastnosti, text: [] }
  }

  const chod = (uzol: ChildNode, znacky: readonly Mark[], hlbka: number, zanorenie: number): void => {
    if (hotove.length >= NAJVIAC_BLOKOV || zanorenie > 200) return
    if (uzol.nodeType === 3) {
      const text = ocistiText(uzol.nodeValue ?? '').replace(/\s+/g, ' ')
      if (!text || (!blok && !text.trim())) return
      blok ??= { druh: 'odsek', vlastnosti: {}, text: [] }
      const povolene = blok.druh === 'nadpis' ? znacky.filter((z) => z.type !== schema.marks.tucne) : znacky
      blok.text.push(schema.text(text, povolene))
      return
    }
    if (uzol.nodeType !== 1) return
    const prvok = uzol as Element
    const meno = prvok.tagName.toUpperCase()
    if (ZAHODIT.has(meno)) return
    if (meno === 'BR') {
      const b = blok
      uzavri()
      if (b) blok = { druh: b.druh === 'nadpis' ? 'odsek' : b.druh, vlastnosti: { ...b.vlastnosti }, text: [] }
      return
    }
    if (meno === 'INPUT') {
      if (prvok.getAttribute('type') === 'checkbox' && blok && jeVZozname(blok.druh)) {
        blok.druh = 'uloha'
        blok.vlastnosti = { odsadenie: blok.vlastnosti.odsadenie ?? 0, hotovo: prvok.hasAttribute('checked') }
      }
      return
    }
    let vnutri = znacky
    // Dokumenty Google obaľujú celý obsah do <b style="font-weight:normal">.
    if (TUCNE.has(meno) && !/font-weight:\s*(normal|[1-4]00)/i.test(prvok.getAttribute('style') ?? '')) vnutri = schema.marks.tucne!.create().addToSet(vnutri)
    if (KURZIVA.has(meno)) vnutri = schema.marks.kurziva!.create().addToSet(vnutri)

    // Riadok skopírovaný z inej poznámky (tvar z schema.ts).
    const vlastny = meno === 'DIV' ? /^(bod|cislo|uloha)$/.exec(prvok.getAttribute('class') ?? '')?.[1] : undefined

    const nadpis = /^H([1-6])$/.exec(meno)
    let dalej = hlbka
    if (vlastny) {
      const odsadenie = Math.min(NAJVIAC_ODSADENIE, Math.max(0, Number(prvok.getAttribute('data-o')) || 0))
      zacni(vlastny as DruhBloku, vlastny === 'uloha' ? { odsadenie, hotovo: prvok.getAttribute('data-hotovo') === 'true' } : { odsadenie })
    } else if (nadpis) zacni('nadpis', { uroven: nadpis[1] === '1' || nadpis[1] === '2' ? 1 : 2 })
    else if (meno === 'UL' || meno === 'OL') {
      uzavri()
      dalej = hlbka + 1
    } else if (meno === 'LI') {
      const odsadenie = Math.min(NAJVIAC_ODSADENIE, Math.max(0, hlbka - 1))
      const zaskrtnute = prvok.getAttribute('aria-checked') ?? prvok.getAttribute('data-checked')
      if (zaskrtnute === 'true' || zaskrtnute === 'false') zacni('uloha', { odsadenie, hotovo: zaskrtnute === 'true' })
      else zacni(prvok.parentElement?.tagName.toUpperCase() === 'OL' ? 'cislo' : 'bod', { odsadenie })
    } else if (BLOKOVE.has(meno) && !(blok && jeVZozname(blok.druh) && blok.text.length === 0)) {
      // <li><p>…</p></li>: odsek vnútri prázdnej odrážky patrí do nej.
      uzavri()
    } else if ((meno === 'TD' || meno === 'TH') && blok?.text.length) {
      blok.text.push(schema.text(' '))
    }
    for (const d of prvok.childNodes) chod(d, vnutri, dalej, zanorenie + 1)
    if (nadpis || BLOKOVE.has(meno)) uzavri()
  }

  for (const d of koren.childNodes) chod(d, [], 0, 0)
  uzavri()
  return hotove
}

function orezKraje(text: readonly Node[]): Node[] {
  const v = [...text]
  while (v[0] && !v[0].text!.trim()) v.shift()
  while (v.at(-1) && !v.at(-1)!.text!.trim()) v.pop()
  const prvy = v[0]
  if (prvy) v[0] = schema.text(prvy.text!.trimStart(), prvy.marks)
  const posledny = v.at(-1)
  if (posledny) v[v.length - 1] = schema.text(posledny.text!.trimEnd(), posledny.marks)
  return v
}

/** Čistý text: riadok na blok, zo značiek na začiatku riadka vzniknú odrážky a úlohy. */
export function blokyZTextu(text: string): Node[] {
  return ocistiText(text.replace(/\r\n?/g, '\n'))
    .split('\n')
    .slice(0, NAJVIAC_BLOKOV)
    .map((riadok) => {
      const m = /^([ \t]*)(?:(#{1,6}) |[-*+•] \[([ xX])\] |([☐☑])\s?|([-*+•–]) |(\d{1,3})[.)] )(\S.*)$/u.exec(riadok)
      const obsah = (t: string) => (t ? [schema.text(t)] : [])
      if (!m) return schema.nodes.odsek!.create(null, obsah(riadok.trimEnd()))
      const [, medzery = '', mriezky, zaskrtnute, stvorcek, , cislo, zvysok = ''] = m
      const odsadenie = Math.min(NAJVIAC_ODSADENIE, Math.floor(medzery.replace(/\t/g, '  ').length / 2))
      if (mriezky) return schema.nodes.nadpis!.create({ uroven: mriezky.length === 1 ? 1 : 2 }, obsah(zvysok))
      if (zaskrtnute !== undefined || stvorcek) return schema.nodes.uloha!.create({ odsadenie, hotovo: zaskrtnute === 'x' || zaskrtnute === 'X' || stvorcek === '☑' }, obsah(zvysok))
      return schema.nodes[cislo ? 'cislo' : 'bod']!.create({ odsadenie }, obsah(zvysok))
    })
}

/**
 * Jeden obyčajný odsek sa vlepí do rozpísaného riadka, viac blokov začne na novom.
 * Prvý aj posledný blok sú „otvorené“, len ak sú to obyčajné odseky.
 */
export function rez(bloky: readonly Node[]): Slice {
  if (bloky.length === 0) return Slice.empty
  const obsah = Fragment.from([...bloky])
  const otvoreny = (n: Node | undefined) => (n?.type === schema.nodes.odsek ? 1 : 0)
  if (bloky.length === 1) return new Slice(obsah, otvoreny(bloky[0]), otvoreny(bloky[0]))
  return new Slice(obsah, otvoreny(bloky[0]), otvoreny(bloky.at(-1)))
}
