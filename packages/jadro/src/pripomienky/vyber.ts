// SPDX-License-Identifier: MPL-2.0
//
// Čo z plánu jedného zariadenia uložiť na server (0009 B1, „Dosah“). Čistá funkcia len zo synchronizovaných údajov: všetky
// moje zariadenia musia prísť na to isté, inak by si zoznam navzájom prepisovali. Hranice sú preto zaokrúhlené na celé
// dni, aby sa zoznam nemenil s každou hodinou, ale raz za tri alebo sedem dní.

import { BUDIKY } from '@poznamkovnik/protokol'
import type { Cas, Id, IdClena, Pripomienka, Termin, TichyInterval, Upozornenie, Zaznelo, ZaznamyPlanu } from '../rozhranie'
import { DEN, denZDatumu, zMiestneho } from './cas'
import { casTerminu, dalsiVyskyt } from './opakovanie'
import { jePreMna, planUpozorneni, PO_TERMINE } from './plan'
import { koniecTichychHodin } from './ticho'
import { KROKY_PLATBY } from '../rozpocet/platby'

const MINUTA = 60_000
/** Posledný balík je výzva „Otvor Poznámkovník“, a keď netreba, ostane jeho miesto prázdne. */
const NAJVIAC = BUDIKY.naZariadenie - 1
const ZA_DEN = BUDIKY.zaDen - 1
/** Dokedy zoznam siaha, sa posúva po týždňoch: vždy 23 až 29 dní dopredu. */
const TYZDEN = 7
/** Keď je upozornení viac, než sa zmestí, po toľkých dňoch. */
const KROKY = [3, 1] as const

export interface ZariadenieVyberu {
  readonly ja: IdClena
  readonly pasmo: string
  readonly tiche_hodiny: readonly TichyInterval[]
  /** Na čo človek na tom zariadení reagoval; len odozvy, od ktorých závisí, či sa upozornenie zopakuje. */
  readonly odozvy: ReadonlyMap<string, Zaznelo>
  /** Koľko upozornení mu server dnes (UTC) už odovzdal. */
  readonly dnes: number
}

export interface Vyber {
  /** Od najskoršieho, každé v budúcnosti. */
  readonly upozornenia: readonly Upozornenie[]
  /** Kedy vyzvať „Otvor Poznámkovník, aby pripomienky chodili ďalej“; chýba, keď po zozname už nič nenasleduje. */
  readonly vyzva?: Cas
  /** Čo malo prísť v čase, na ktorý zoznam siaha, ale na ten deň je upozornení priveľa. */
  readonly vynechane: readonly Upozornenie[]
  /** Veci, ktoré sa ozvú ešte aj potom. */
  readonly neskor: ReadonlySet<Id>
}

export function vyberNaServer(teraz: Cas, zaznamy: ZaznamyPlanu, z: ZariadenieVyberu): Vyber {
  const dnes = Math.floor(teraz / DEN)
  const koniec = Math.floor((dnes + BUDIKY.dopredu / DEN - 1) / TYZDEN) * TYZDEN * DEN
  const plan = planUpozorneni(teraz, zaznamy, { ja: z.ja, pasmo: z.pasmo, tiche_hodiny: z.tiche_hodiny, zaznelo: z.odozvy, dopredu: BUDIKY.dopredu, lenBuduce: true }).filter((u) => u.kedy > teraz).map(zoradene)

  const zaDen = new Map([[dnes, z.dnes]])
  const vynechane: Upozornenie[] = []
  const vsetky = plan.filter((u) => {
    if (u.kedy >= koniec) return false
    const den = Math.floor(u.kedy / DEN)
    const pocet = zaDen.get(den) ?? 0
    zaDen.set(den, pocet + 1)
    if (pocet < ZA_DEN) return true
    vynechane.push(u)
    return false
  })
  const kolko = pocetDoHranice(vsetky, dnes)
  const dalsie = [...vsetky.slice(kolko), ...plan.filter((u) => u.kedy >= koniec)]
  const upozornenia = vsetky.slice(0, kolko)
  const neskor = new Set([...dalsie.flatMap((u) => u.polozky.map((p) => p.zaznam.id)), ...ozvuSaPo(zaznamy, z.ja, koniec)])
  if (neskor.size === 0) return { upozornenia, vynechane, neskor }
  // Vzdialený termín server ešte nepozná; výzva preto príde aj bez neho, ráno posledného dňa, na ktorý zoznam siaha.
  const rano = zMiestneho(z.pasmo, koniec / DEN, 10 * 60)
  const najneskor = koniecTichychHodin(rano, z.tiche_hodiny, z.pasmo) ?? rano
  return { upozornenia, vynechane, neskor, vyzva: Math.min(dalsie[0]?.kedy ?? Infinity, najneskor, teraz + BUDIKY.dopredu) }
}

/** Záznamy majú na každom zariadení iné poradie; v súhrne musia byť všade rovnako, inak by to boli dve rôzne upozornenia. */
function zoradene(u: Upozornenie): Upozornenie {
  if (u.polozky.length === 1) return u
  return { ...u, polozky: [...u.polozky].sort((a, b) => casTerminu(a.vyskyt) - casTerminu(b.vyskyt) || (a.zaznam.id < b.zaznam.id ? -1 : 1)) }
}

function pocetDoHranice(vsetky: readonly Upozornenie[], dnes: number): number {
  if (vsetky.length <= NAJVIAC) return vsetky.length
  for (const krok of KROKY) {
    const hranica = Math.floor(vsetky[NAJVIAC]!.kedy / DEN / krok) * krok
    const pocet = vsetky.findIndex((u) => u.kedy >= hranica * DEN)
    if (hranica > dnes && pocet > 0) return pocet
  }
  return NAJVIAC
}

/** Moje veci, na ktoré sa má upozorniť aj po čase `od`. */
export function ozvuSaPo(zaznamy: ZaznamyPlanu, ja: IdClena, od: Cas): readonly Id[] {
  const pripomienka = (p: Pripomienka): boolean => {
    if (p.stav === 'hotova' || p.stav === 'zrusena') return false
    const posledne = casTerminu(p.termin) - (p.predstihy.length === 0 ? 0 : Math.min(...p.predstihy)) * MINUTA
    if ((p.odlozene_do ?? 0) >= od || posledne >= od) return true
    return p.opakovanie !== undefined && dalsiVyskyt(p.termin, p.opakovanie, od) !== undefined
  }
  const termin = (t: Termin): boolean => t.hotovo_kedy === undefined && (denZDatumu(t.do) ?? 0) + PO_TERMINE >= od / DEN
  // Narodeniny sú každý rok a nájom každý mesiac, takže po každom dni ešte nejaké prídu.
  const dni = (zaznamy.dni ?? []).filter((d) => d.kroky.length > 0)
  const platby = (zaznamy.platby ?? []).filter((p) => (p.kroky ?? KROKY_PLATBY).length > 0)
  const napady = (zaznamy.napady ?? []).filter((n) => n.kedy >= od)
  return [...zaznamy.pripomienky.filter((p) => jePreMna(p, ja) && pripomienka(p)), ...zaznamy.terminy.filter((t) => jePreMna(t, ja) && termin(t)), ...dni, ...platby, ...napady].map((x) => x.id)
}
