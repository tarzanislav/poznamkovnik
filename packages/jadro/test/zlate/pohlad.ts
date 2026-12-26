// SPDX-License-Identifier: MPL-2.0
//
// Všetko, čo človek v aplikácii vidí, prečítané len cez verejné rozhranie jadra. Porovnáva sa s tým, čo bolo
// vidieť v staršej verzii. Zámerne sa nečíta vnútro dokumentov: premenované pole by v nich vyzeralo v poriadku.

import { naHex } from '@poznamkovnik/protokol'
import type { JadroImpl } from '../../src/jadro'
import type { PriestorJadra } from '../../src/moduly/priestor'
import { sha256 } from '../../src/sifrovanie/primitiva'
import { pockaj } from '../pomocky/cas'

export type Pohlad = Readonly<Record<string, unknown>>

const podlaId = <T extends { readonly id: string }>(x: readonly T[]): Record<string, T> => Object.fromEntries([...x].sort((a, b) => (a.id < b.id ? -1 : 1)).map((y) => [y.id, y]))

/** Rozpočet; kto naň nemá právo, nemá ani kľúč v pohľade. */
async function pohladRozpoctu(p: PriestorJadra): Promise<Pohlad | undefined> {
  const [h] = await pockaj(p.rozpocty.vsetky.pripravene())
  if (h === undefined) return undefined
  const r = p.rozpocty.otvor(h.id)
  return {
    hlavicka: h,
    // Vstavanú kategóriu nikto nevytvoril; ukážu sa len tie, ktoré človek zmenil.
    kategorie: podlaId((await pockaj(r.kategorie.vsetky.pripravene())).filter((k) => k.upravene > 0)),
    platby: podlaId(await pockaj(r.pravidelne.vsetky.pripravene())),
    transakcie: podlaId([...(await pockaj(r.transakcie('2000-01-01', '2099-12-31').pripravene())), ...(await pockaj(r.kosTransakcii.pripravene()))]),
  }
}

async function pohladPriestoru(j: JadroImpl, p: PriestorJadra): Promise<Pohlad> {
  const poznamky: Record<string, unknown> = {}
  for (const n of [...(await pockaj(p.poznamky.hlavicky.pripravene())), ...(await pockaj(p.poznamky.kos.pripravene()))]) {
    const prilohy: Record<string, unknown> = {}
    for (const f of n.prilohy) {
      const [obsah, nahlad] = [await pockaj(j.prilohy.obsah(f)), await pockaj(j.prilohy.nahlad(f))]
      const opis = async (b: Blob | undefined): Promise<unknown> => (b === undefined ? 'inde' : { typ: b.type, velkost: b.size, odtlacok: naHex(sha256(new Uint8Array(await b.arrayBuffer()))) })
      prilohy[f] = { info: await pockaj(j.prilohy.info(f).pripravene()), obsah: await opis(obsah), nahlad: await opis(nahlad) }
    }
    poznamky[n.id] = { ...n, text: await pockaj(p.poznamky.text(n.id)), prilohy }
  }
  const zoznamy: Record<string, unknown> = {}
  for (const z of await pockaj(p.zoznamy.hlavicky.vsetky.pripravene())) zoznamy[z.id] = { ...z, polozky: podlaId(await pockaj(p.zoznamy.polozky(z.id).pripravene())) }
  return {
    info: p.info.hodnota(),
    predvoleny: p.zoznamy.predvoleny.hodnota(),
    zosity: podlaId(await pockaj(p.poznamky.zosity.vsetky.pripravene())),
    stitky: podlaId(await pockaj(p.poznamky.stitky.vsetky.pripravene())),
    poznamky,
    zoznamy,
    kategorie: podlaId(await pockaj(p.zoznamy.kategorie.vsetky.pripravene())),
    obchody: podlaId(await pockaj(p.zoznamy.obchody.vsetky.pripravene())),
    pamat: Object.fromEntries([...(await pockaj(p.zoznamy.pamat.pripravene()))].sort(([a], [b]) => (a < b ? -1 : 1))),
    pripomienky: podlaId([...(await pockaj(p.pripomienky.vsetky.pripravene())), ...(await pockaj(p.pripomienky.kos.pripravene()))]),
    terminy: podlaId([...(await pockaj(p.terminy.vsetky.pripravene())), ...(await pockaj(p.terminy.kos.pripravene()))]),
    recepty: podlaId([...(await pockaj(p.recepty.vlastne.pripravene())), ...(await pockaj(p.recepty.kos.pripravene()))]),
    jedalnicek: Object.fromEntries((await pockaj(p.recepty.vsetkyJedla())).map((x) => [`${x.datum}|${x.jedlo}`, x])),
    rozpocet: await pohladRozpoctu(p),
    ...(p.mojeNapady === undefined ? {} : { napady: podlaId([...(await pockaj(p.mojeNapady.vsetky.pripravene())), ...(await pockaj(p.mojeNapady.kos.pripravene()))]) }),
  }
}

export async function pohlad(j: JadroImpl): Promise<Pohlad> {
  const rodina = j.rodina.priestor.hodnota() as PriestorJadra | undefined
  return JSON.parse(
    JSON.stringify({
      sukromny: j.sukromny === undefined ? null : await pohladPriestoru(j, j.sukromny),
      rodina: rodina === undefined ? null : await pohladPriestoru(j, rodina),
      clenovia: podlaId(await pockaj(j.rodina.clenovia.pripravene())),
      profil: await pockaj(j.ucet.profil.pripravene()),
      // Posledné spojenie a zablokovanie hovorí server pri každom spojení, v zariadení sa neukladajú.
      zariadenia: podlaId((await pockaj(j.ucet.zariadenia.pripravene())).map(({ naposledyVidene: _v, zablokovane: _z, ...x }) => x)),
      nastavenia: await pockaj(j.nastavenia.ucet.pripravene()),
      zariadenie: await pockaj(j.nastavenia.zariadenie('skuska', 'nič').pripravene()),
      odkazy: podlaId(await pockaj(j.odkazy.moje.pripravene())),
      odLudi: podlaId((await (j.odkazy.autor && pockaj(j.odkazy.autor.zoznam.pripravene()))) ?? []),
      kodOdlozeny: await pockaj(j.ucet.kodJeOdlozeny.pripravene()),
      zachrannyKod: j.sukromny === undefined ? null : await pockaj(j.ucet.zachrannyKod()),
    }),
  ) as Pohlad
}

/**
 * Čo z očakávaného chýba alebo je iné. Pole navyše nevadí (nová verzia smie pridať), menej alebo inak nie.
 * Zoznamy hodnôt sa porovnávajú celé, preto sa záznamy držia podľa Id.
 */
export function rozdiely(ocakavane: unknown, je: unknown, kde = ''): string[] {
  if (typeof ocakavane === 'object' && ocakavane !== null && !Array.isArray(ocakavane)) {
    if (typeof je !== 'object' || je === null || Array.isArray(je)) return [`${kde}: chýba ${JSON.stringify(ocakavane).slice(0, 200)}`]
    return Object.entries(ocakavane).flatMap(([k, v]) => rozdiely(v, (je as Record<string, unknown>)[k], kde === '' ? k : `${kde}.${k}`))
  }
  return JSON.stringify(ocakavane) === JSON.stringify(je) ? [] : [`${kde}: má byť ${JSON.stringify(ocakavane)}, je ${JSON.stringify(je)}`]
}

/**
 * Zošity Rodina, Škola a Ja zakladalo jadro samo do 23. 12. 2026, pred prvým nasadením; odvtedy len Domov (rozhodol
 * vlastník). Prázdne a nepremenované smú zmiznúť. Poznámka v nich ostane a je bez zošita.
 */
export function bezZrusenychZositov(vidno: Pohlad): Pohlad {
  const v = structuredClone(vidno) as Record<string, { zosity: Record<string, { nazov: string }> } | null>
  for (const kde of ['sukromny', 'rodina'])
    for (const id of ['zosit-rodina', 'zosit-skola', 'zosit-ja']) if (v[kde]?.zosity[id]?.nazov === '') delete v[kde].zosity[id]
  return v
}
