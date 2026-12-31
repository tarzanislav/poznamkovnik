// SPDX-License-Identifier: MPL-2.0
//
// Čo nové od rodiny povie telefón s Androidom po krátkom zobudení (0020): vec v spoločnom nákupe a pridelenú pripomienku.
// Prehliadaču to povie server zazvonením (0019, 0022); aplikácia zo súboru APK Web Push nemá, a tak sa pozrie sama. Text sa
// skladá v telefóne, preto v ňom na rozdiel od zazvonenia smie byť, o čo ide.

import {
  type Clen, type IdClena, type Jadro, koniecTichychHodin, type NastaveniaUctu, NASTAVENIE_NAKUPU, NASTAVENIE_PRIDELENYCH, pasmoZariadenia, type Polozka, type Pripomienka, type Termin, type VolbaNakupu,
} from '@poznamkovnik/jadro'
import type { Hlasenie, PlochaTelefonu } from '../platforma/rozhranie'
import type { TextyPripomienok } from '../texty/pripomienky/sk'

/** Nastavenie zariadenia: o čom už telefón povedal alebo čo na ňom bolo, kým bola aplikácia otvorená. */
const OHLASENE = 'm12.ohlasene'
const VYPISE = 3

type Uloha = Pripomienka | Termin
export interface Nove {
  readonly nakup: readonly (Polozka & { readonly zoznam: string })[]
  readonly pridelene: readonly Uloha[]
}

/** Čo pridali alebo mi pridelili ostatní a ešte som to nevidel; čo mám vypnuté, v tom nie je. */
async function noveOdRodiny(jadro: Jadro): Promise<Nove> {
  const { nastavenia, nakup } = jadro
  const [{ moduly }, volbaNakupu, volbaPridelenych] = await Promise.all([
    nastavenia.ucet.pripravene(), nastavenia.zariadenie<VolbaNakupu>(NASTAVENIE_NAKUPU, 'raz').pripravene(), nastavenia.zariadenie<VolbaNakupu>(NASTAVENIE_PRIDELENYCH, 'raz').pripravene(),
  ])
  const rodina = await jadro.rodina.priestor.pripravene()
  const moja = (z: Uloha) => z.komu === jadro.ja(z.priestor) && z.pridelil !== undefined && z.pridelil !== z.komu && z.videne === undefined && z.hotovo_kedy === undefined
  return {
    nakup: volbaNakupu === 'nie' || moduly['nakupy'] === false ? [] : (await nakup.nove.pripravene()).flatMap((n) => n.polozky.map((p) => ({ ...p, zoznam: n.zoznam }))),
    pridelene: rodina === undefined || volbaPridelenych === 'nie' || moduly['pripomienky'] === false ? [] : [...(await rodina.pripomienky.vsetky.pripravene()), ...(await rodina.terminy.vsetky.pripravene())].filter(moja),
  }
}

export function zlozHlasenia({ nakup, pridelene }: Nove, clenovia: readonly Clen[], skryte: boolean, t: TextyPripomienok): readonly Hlasenie[] {
  const meno = (id: IdClena | undefined) => clenovia.find((c) => c.id === id)?.meno ?? ''
  const hlasenia: Hlasenie[] = []
  if (nakup.length > 0) {
    const autori = new Set(nakup.map((p) => p.pridal))
    const text = t.nakup.pribudlo(nakup.slice(0, VYPISE).map((p) => p.nazov).join(', '), Math.max(0, nakup.length - VYPISE), autori.size === 1 ? meno(nakup[0]!.pridal) : '')
    hlasenia.push({ kluc: 'nakup', nadpis: t.nakup.balik.nadpis, text: skryte ? t.nakup.balik.text : text, verejny: t.nakup.skryte, kam: `nakupy/${nakup[0]!.zoznam}` })
  }
  const [prva] = pridelene
  if (prva !== undefined) {
    const jedna = pridelene.length === 1
    const nazvy = pridelene.slice(0, VYPISE).map((z) => (meno(z.pridelil) ? `${z.nazov} (${meno(z.pridelil)})` : z.nazov)).join(', ')
    hlasenia.push({
      kluc: 'pridelene', verejny: t.balik.skryte, kam: jedna ? `pripomienky/${prva.id}` : 'pripomienky/',
      ...(skryte ? { nadpis: t.pripomienky, text: t.pridelene.balik }
        : jedna ? { nadpis: prva.nazov, text: meno(prva.pridelil) ? t.komu.od(meno(prva.pridelil)) : t.pridelene.balik }
        : { nadpis: t.balik.viac(pridelene.length), text: `${nazvy}${pridelene.length > VYPISE ? ` ${t.upozornenie.este(pridelene.length - VYPISE)}` : ''}` }),
    })
  }
  return hlasenia
}

const idVsetkych = (n: Nove): readonly string[] => [...n.nakup, ...n.pridelene].map((x) => x.id)
const zapamataj = (jadro: Jadro, ohlasene: readonly string[]): Promise<void> => jadro.nastavenia.nastavZariadenie(OHLASENE, ohlasene)

/** Človek z aplikácie odchádza. Čo v nej bolo, o tom už vie, aj keď sa na to nepozrel; telefón mu to hlásiť nemá. */
export async function uzVie(jadro: Jadro): Promise<void> {
  await zapamataj(jadro, idVsetkych(await noveOdRodiny(jadro)))
}

/**
 * Po zobudení. V tichých hodinách nič nepovie a nič si nezapíše, takže to povie prvé zobudenie po nich. `opakovat` je `false`,
 * keď je od posledného razu krátko a nákup sa ešte pripomínať nemá, ani keď si to človek zapol.
 */
export async function ohlasNaPozadi(jadro: Jadro, plocha: Pick<PlochaTelefonu, 'ohlas'>, t: TextyPripomienok, teraz = Date.now(), opakovat = true): Promise<number> {
  const { tiche_hodiny, skryt_text_upozorneni }: Pick<NastaveniaUctu, 'tiche_hodiny' | 'skryt_text_upozorneni'> = await jadro.nastavenia.ucet.pripravene()
  if (koniecTichychHodin(teraz, tiche_hodiny, pasmoZariadenia()) !== undefined) return 0
  const nove = await noveOdRodiny(jadro)
  const [ohlasene, volba] = await Promise.all([jadro.nastavenia.zariadenie<readonly string[]>(OHLASENE, []).pripravene(), jadro.nastavenia.zariadenie<VolbaNakupu>(NASTAVENIE_NAKUPU, 'raz').pripravene()])
  const uz = new Set(ohlasene)
  const este = <T extends { readonly id: string }>(x: readonly T[]) => (x.some((v) => !uz.has(v.id)) ? x : [])
  // Kým sa človek na nákup nepozrie, pripomína sa pri každom zobudení, len keď si to tak zapol.
  const hlasenia = zlozHlasenia({ nakup: opakovat && volba === 'opakovane' ? nove.nakup : este(nove.nakup), pridelene: este(nove.pridelene) }, jadro.rodina.clenovia.hodnota(), skryt_text_upozorneni, t)
  if (idVsetkych(nove).join() !== ohlasene.join()) await zapamataj(jadro, idVsetkych(nove))
  if (hlasenia.length > 0) await plocha.ohlas({ kanal: t.pridelene.kanal, hlasenia })
  return hlasenia.length
}
