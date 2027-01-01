// SPDX-License-Identifier: MPL-2.0
//
// S2: náhodné zbiehanie. Každé semienko je iný sled operácií, výpadkov a porúch siete; pri zlyhaní
// ho vypíše názov testu. Popri zariadeniach beží jednoduchý model: čo niekto pridal a nikto
// neodstránil, musí na konci existovať všade.

import { describe, expect, test } from 'vitest'
import { Chyba } from '../src/chyby'
import type { PriestorJadra } from '../src/moduly/priestor'
import { casTerminu } from '../src/pripomienky'
import { casZMinut, datumZoDna } from '../src/pripomienky/cas'
import type { MiestnyTermin, Osoba, PlanDarcekov, Poznamka, Pripomienka, Recept, Sledovane, Termin } from '../src/rozhranie'
import { mesiacRozpoctu, posunMesiac, prehladMesiaca } from '../src/rozpocet'
import type { Obchod, Transakcia } from '../src/ulozisko/databaza'
import { noveId } from '../src/pomocky'
import { dobehni, kym, pockaj, posun, riadene, simulovanyCas } from './pomocky/cas'
import { Nahoda } from './pomocky/nahoda'
import { type Plan, RYCHLOSTI } from './pomocky/plan'
import { dveZariadenia, pis, rodina, rodinny, sukromny } from './pomocky/scenare'
import type { ServerVPamati } from './pomocky/server'
import { sparuj, stav, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const OPERACII = 500

/** Čo v dokumentoch určite má byť a čo už nemusí. */
class Model {
  readonly pridane = new Map<string, { readonly priestor: string; readonly hladaj: string; readonly v?: string }>()
  readonly odobrane = new Set<string>()
  /** Čo niekto niekedy odškrtol, a zoznamy, z ktorých niekto odškrtnuté mazal. */
  readonly odskrtnute = new Set<string>()
  readonly vycistene = new Set<string>()
  /** Koľkokrát sa potvrdilo „Vybavené“ na termíne; každé musí na konci v zázname byť. */
  readonly vybavenia = new Map<string, number>()
  /** Obrázky fotiek, o ktorých aplikácia povedala, že ich dostanú aj ostatní. */
  readonly fotky = new Map<string, string>()
  #n = 0
  meno(druh: string): string {
    return `${druh}#${this.#n++}#`
  }
}

/** Vykoná jednu náhodnú operáciu tak, ako by ju urobil človek na tomto zariadení. */
async function operacia(z: Zariadenie, p: PriestorJadra, n: Nahoda, m: Model, dvaOkruhy: boolean, vykonaj: typeof vykonajBezne): Promise<void> {
  const priestor = p.kontext.id
  // Sľub platí až po splnení: čo aplikácia nestihla potvrdiť pred pádom, chýbať smie.
  const pridane: Parameters<typeof m.pridane.set>[] = []
  const pridaj = (hladaj: string, v?: string, kluc = hladaj): void => void pridane.push([kluc, { priestor, hladaj, ...(v === undefined ? {} : { v }) }])
  await vykonaj(z, p, n, m, dvaOkruhy, pridaj)
  for (const [k, v] of pridane) m.pridane.set(k, vykonaj === vykonajLudi || vykonaj === vykonajNapady ? { ...v, priestor: sukromny(z).kontext.id } : v)
}

async function vykonajBezne(z: Zariadenie, p: PriestorJadra, n: Nahoda, m: Model, dvaOkruhy: boolean, pridaj: (hladaj: string, v?: string, kluc?: string) => void): Promise<void> {
  const priestor = p.kontext.id
  const okruh = dvaOkruhy && n.ano(0.3) ? ({ okruh: 'dospeli' } as const) : {}
  const poznamky = await p.poznamky.hlavicky.pripravene()
  const zoznamy = await p.zoznamy.hlavicky.vsetky.pripravene()
  const co = n.cele(100)
  if (co < 14 || poznamky.length === 0) {
    const nazov = m.meno('poznamka')
    pridaj(nazov)
    await p.poznamky.vytvor({ nazov, text: m.meno('uvod') }, okruh)
  } else if (co < 24) {
    const x = n.vyber(poznamky)
    const o = await p.poznamky.otvor(x.id)
    const text = m.meno('pisane')
    pridaj(text, x.id)
    pis(o, text)
    if (n.ano()) o.oznamPisanie()
    await o.zatvor()
  } else if (co < 30) {
    const x = n.vyber(poznamky)
    const text = m.meno('doplnene')
    pridaj(text, x.id)
    await p.poznamky.dopln(x.id, text, n.ano() ? 'koniec' : 'zaciatok')
  } else if (co < 36) {
    await p.poznamky.uprav(n.vyber(poznamky).id, n.vyber([{ farba: n.cele(8) }, { pripnuta: n.ano() }, { archivovana: false }, { zosit: n.vyber((await p.poznamky.zosity.vsetky.pripravene())).id }, { zosit: null }]))
  } else if (co < 42) {
    // Štítok na poznámke je prvok množiny: súbežné pridania dvoch štítkov ostanú obe.
    const x = n.vyber(poznamky)
    const stitky = await p.poznamky.stitky.vsetky.pripravene()
    if (stitky.length < 6) {
      const nazov = m.meno('stitok')
      pridaj(nazov)
      await p.poznamky.stitky.pridaj({ nazov })
    } else if (n.ano(0.7)) {
      const s = n.vyber(stitky).id
      pridaj(s, x.id, `${x.id}+${s}`)
      await p.poznamky.uprav(x.id, { stitky: [...new Set([...x.stitky, s])] })
    } else if (x.stitky.length > 0) {
      const s = n.vyber(x.stitky)
      m.odobrane.add(`${x.id}+${s}`)
      await p.poznamky.uprav(x.id, { stitky: x.stitky.filter((y) => y !== s) })
    }
  } else if (co < 46) {
    const x = n.vyber(poznamky)
    m.odobrane.add(x.id)
    const v = await p.poznamky.zmaz(x.id)
    if (n.ano(0.3)) await v.vrat()
  } else if (co < 48) {
    const kos = await p.poznamky.kos.pripravene()
    if (kos.length > 0) await p.poznamky.obnov(n.vyber(kos).id)
  } else if (co < 50) {
    const x = n.vyber(poznamky)
    m.odobrane.add(x.id)
    // Pri presune sa menia Id; názov poznámky ostáva, ale hľadá sa už aj v inom okruhu.
    if (dvaOkruhy) await p.poznamky.presun(x.id, { priestor, okruh: x.okruh === 'vsetci' ? 'dospeli' : 'vsetci' })
  } else if (co < 54) {
    const nazov = m.meno('zosit')
    if (n.ano(0.3)) {
      pridaj(nazov)
      await p.poznamky.zosity.pridaj({ nazov, poradie: 'n' })
    } else await p.poznamky.zosity.uprav(n.vyber((await p.poznamky.zosity.vsetky.pripravene())).id, n.ano() ? { farba: n.cele(8) } : { ikona: String(n.cele(9)) })
  } else if (co < 57 && zoznamy.length < 8) {
    const nazov = m.meno('zoznam')
    pridaj(nazov)
    await p.zoznamy.hlavicky.pridaj({ nazov, triedenie: 'rucne' })
  } else if (co < 60) {
    const x = n.vyber(zoznamy)
    if (n.ano()) await p.zoznamy.hlavicky.uprav(x.id, { triedenie: n.vyber(['rucne', 'abeceda', 'kategoria'] as const) })
    else if (x.id !== p.zoznamy.predvoleny.hodnota()) {
      m.odobrane.add(x.id)
      const v = await p.zoznamy.hlavicky.zmaz(x.id)
      if (n.ano()) await v.vrat()
    }
  } else if (co < 63) {
    await p.zoznamy.hlavicky.pridel(n.vyber(zoznamy).id, n.ano(0.7) ? z.jadro.toto.ucet.idClena : undefined)
  } else if (co < 66) {
    const kluc = m.meno('pamat')
    pridaj(kluc)
    await p.zoznamy.zapamataj(kluc, { kategoria: 'mliecne' })
  } else {
    const l = n.ano(0.6) ? p.zoznamy.predvoleny.hodnota() : n.vyber(zoznamy).id
    const polozky = await p.zoznamy.polozky(l).pripravene()
    if (co < 78 || polozky.length === 0) {
      const nazvy = Array.from({ length: 1 + n.cele(3) }, () => m.meno('polozka'))
      for (const x of nazvy) pridaj(x, l)
      await p.zoznamy.pridajPolozky(l, nazvy.map((nazov) => ({ nazov })))
    } else if (co < 84) await p.zoznamy.upravPolozku(l, n.vyber(polozky).id, n.ano() ? { mnozstvo: String(n.cele(9)) } : { poznamka: `pozn ${n.cele(9)}` })
    else if (co < 90) {
      const x = n.vyber(polozky)
      const ano = n.ano(0.7)
      if (ano) m.odskrtnute.add(x.nazov)
      await p.zoznamy.odskrtni(l, x.id, ano)
    }
    else if (co < 94) await p.zoznamy.presunPolozku(l, n.vyber(polozky).id, n.ano(0.8) ? n.vyber(polozky).id : undefined)
    else if (co < 98) {
      const x = n.vyber(polozky)
      m.odobrane.add(x.nazov)
      const v = await p.zoznamy.zmazPolozku(l, x.id)
      if (n.ano(0.3)) await v.vrat()
    } else {
      m.vycistene.add(l)
      await p.zoznamy.zmazOdskrtnute(l)
    }
  }
}

const PRAVIDLA = ['FREQ=DAILY', 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH', 'FREQ=MONTHLY;BYMONTHDAY=-1', 'FREQ=WEEKLY;COUNT=4', undefined] as const

/** To isté pre pripomienky a termíny: všetky zmeny, ktoré s nimi obrazovky robia. */
const vykonajUlohy: typeof vykonajBezne = async (z, p, n, m, dvaOkruhy, pridaj) => {
  const priestor = p.kontext.id
  const okruh = dvaOkruhy && n.ano(0.3) ? ({ okruh: 'dospeli' } as const) : {}
  const termin = (): MiestnyTermin => ({ datum: datumZoDna(20_800 + n.cele(40)), ...(n.ano(0.8) ? { cas: casZMinut(n.cele(1440)) } : {}), pasmo: 'Europe/Bratislava' })
  const jePripomienka = n.ano(0.6)
  const k = jePripomienka ? p.pripomienky : p.terminy
  const vsetky = await (k.vsetky as Sledovane<readonly (Pripomienka | Termin)[]>).pripravene()
  const co = n.cele(100)
  if (co < 22 || vsetky.length === 0) {
    const nazov = m.meno(jePripomienka ? 'pripomienka' : 'termin')
    pridaj(nazov)
    const opakovanie = n.vyber(PRAVIDLA)
    if (jePripomienka) await p.pripomienky.pridaj({ nazov, termin: termin(), predstihy: [0], stupnovanie: 'vypnute', stav: 'aktivna', ...(opakovanie === undefined ? {} : { opakovanie }) }, okruh)
    else await p.terminy.pridaj({ nazov, kategoria: n.vyber(['stk', 'poistka', 'zubar'] as const), do: termin().datum, ...(n.ano() ? { opakovat_po_mesiacoch: 12 } : {}) }, okruh)
    return
  }
  const { id, nazov, okruh: je } = n.vyber(vsetky)
  if (co < 34) await (jePripomienka ? p.pripomienky.uprav(id, n.vyber([{ termin: termin() }, { predstihy: [n.cele(90)] }, { opakovanie: n.vyber(PRAVIDLA) ?? null }])) : p.terminy.uprav(id, n.vyber([{ do: termin().datum }, { miesto: `miesto ${n.cele(9)}` }, { miesto: null }])))
  else if (co < 54) {
    const v = await k.hotovo(id)
    const zmen = (o: number): void => void m.vybavenia.set(nazov, (m.vybavenia.get(nazov) ?? 0) + o)
    if (!jePripomienka) zmen(1)
    if (n.ano(0.25)) {
      if (!jePripomienka) zmen(-1)
      await v.vrat()
    }
  } else if (co < 58) {
    // Zrušenie môže vziať aj vybavenie, o ktorom model nevie, komu patrí.
    m.vybavenia.set(nazov, -Infinity)
    await k.zrusHotovo(id)
  } else if (co < 66 && jePripomienka) {
    const x = vsetky.find((y) => y.id === id) as Pripomienka
    if (x.stav === 'aktivna' || x.stav === 'odlozena') await p.pripomienky.odloz(id, n.ano(0.8) ? Math.max(Date.now(), casTerminu(x.termin)) + 60_000 * (1 + n.cele(600)) : undefined).catch(neplatne)
  } else if (co < 74) await k.prijmi(id).catch(neplatne)
  else if (co < 80) await k.pridel(id, n.ano(0.8) ? z.jadro.toto.ucet.idClena : undefined)
  else if (co < 86) await k.oznacVidene(id)
  else if (co < 92) {
    m.odobrane.add(nazov)
    const v = await k.zmaz(id)
    if (n.ano(0.4)) await v.vrat()
  } else if (co < 95) {
    const kos = await (k.kos as Sledovane<readonly (Pripomienka | Termin)[]>).pripravene()
    if (kos.length > 0) await k.obnov(n.vyber(kos).id)
  } else if (dvaOkruhy) {
    // Vybavenie, ktoré niekto súbežne zapíše v pôvodnom okruhu, sa s presunutým záznamom neprenesie. Záznam sám ostane.
    m.vybavenia.set(nazov, -Infinity)
    await k.presun(id, { priestor, okruh: je === 'vsetci' ? 'dospeli' : 'vsetci' })
  }
}

const JEDLA = ['obed', 'vecera'] as const

/** To isté pre recepty a jedálniček: dvaja upravujú ten istý recept a plánujú ten istý týždeň. */
const vykonajRecepty: typeof vykonajBezne = async (z, p, n, m, _dvaOkruhy, pridaj) => {
  const r = p.recepty
  const vsetky = await r.vlastne.pripravene()
  const co = n.cele(100)
  const den = datumZoDna(20_810 + n.cele(18))
  const jedlo = n.vyber(JEDLA)
  if (co < 8 || vsetky.length === 0) {
    const nazov = m.meno('recept')
    pridaj(nazov)
    await r.vytvor({ nazov, porcie: 4, jedla_dna: [], stitky: [], suroviny: [{ nazov: m.meno('surovina'), mnozstvo: '200', jednotka: 'g' }, { nazov: m.meno('surovina') }], kroky: [{ text: m.meno('krok') }] })
  } else if (co < 55) {
    // Obrazovka posiela celý zoznam tak, ako ho videla; čo medzitým pribudlo inde, uprav odstráni, preto sa také suroviny nesľubujú.
    const x = n.vyber(vsetky)
    const suroviny: { id?: string; nazov: string; mnozstvo?: string }[] = [...x.suroviny]
    if (n.ano(0.5)) suroviny.splice(n.cele(suroviny.length + 1), 0, { nazov: m.meno('surovina') })
    else if (suroviny.length > 2 && n.ano(0.4)) suroviny.splice(n.cele(suroviny.length), 1)
    else if (suroviny.length > 0) suroviny.splice(n.cele(suroviny.length), 1, { ...n.vyber(suroviny), id: noveId(Date.now()) })
    await r.uprav(x.id, n.vyber([{ suroviny }, { suroviny: n.zamiesaj(suroviny) }, { kroky: [...x.kroky, { text: `krok ${n.cele(9)}` }].slice(-12) }, { porcie: 1 + n.cele(12) }]))
  } else if (co < 60) {
    const x = n.vyber(vsetky)
    m.odobrane.add(x.nazov)
    const v = await r.zmaz(x.id)
    if (n.ano(0.4)) await v.vrat()
  } else if (co < 63) {
    const kos = await r.kos.pripravene()
    if (kos.length > 0) await r.obnov(n.vyber(kos).id)
  } else if (co < 84) {
    const x = n.vyber(vsetky)
    const v = await r.nastavJedlo(den, jedlo, { datum: den, jedlo, pre: [], ...(n.ano() ? { recept: x.id, nazov: x.nazov } : { poznamka: `jedlo ${n.cele(99)}` }) })
    if (n.ano(0.2)) await v.vrat()
  } else if (co < 90) {
    const v = await r.nastavJedlo(den, jedlo, null)
    if (n.ano(0.4)) await v.vrat()
  } else if (co < 94) await r.pridelJedlo(den, jedlo, n.ano(0.8) ? z.jadro.toto.ucet.idClena : undefined)
  else if (co < 98) {
    // Suroviny do nákupu (R72): čo recept na vec poslal, na nej ostane, aj keď ju v tej chvíli mení niekto iný.
    const { zoznamy } = p
    const l = zoznamy.predvoleny.hodnota()
    const veci = await zoznamy.polozky(l).pripravene()
    const davka = m.meno('davka')
    const zReceptov = { jednotka: 'g', kolko: { [davka]: String(10 + n.cele(90)) } } as const
    if (veci.length < 3) await zoznamy.pridajPolozky(l, [{ nazov: 'Múka', mnozstvo: '200', jednotka: 'g', z_receptov: zReceptov }], 'recept')
    // Nie nula: kto množstvo vynuluje, tomu ďalší recept začne počítať odznova a to, čo poslali predošlé, neplatí (0012).
    else if (n.ano(0.3)) return zoznamy.upravPolozku(l, n.vyber(veci).id, n.vyber([{ mnozstvo: String(1 + n.cele(900)) }, { mnozstvo: '1', jednotka: 'kg' }, { poznamka: `pozn. ${n.cele(9)}` }]))
    else {
      const v = await zoznamy.prispejNaPolozku(l, n.vyber(veci).id, zReceptov, 'g')
      if (n.ano(0.2)) {
        m.odobrane.add(davka)
        await v.vrat()
      }
    }
    pridaj(davka)
  } else await r.hotovoJedlo(den, jedlo, n.ano())
}

/** Všetky zariadenia ukazujú tie isté recepty a ten istý jedálniček; každá surovina má vlastné Id. */
async function overRecepty(z: readonly Zariadenie[], m: Model): Promise<void> {
  const vidno = new Map<string, string>()
  for (const x of z) {
    for (const p of x.jadro.priestory.hodnota()) {
      const recepty = [...(await pockaj(p.recepty.vlastne.pripravene())), ...(await pockaj(p.recepty.kos.pripravene()))].sort((a, b) => (a.id < b.id ? -1 : 1))
      for (const r of recepty) for (const l of [r.suroviny, r.kroky]) expect(new Set(l.map((y) => y.id)).size).toBe(l.length)
      const zive = new Set(recepty.filter((r) => r.zmazane === undefined).map((r) => r.nazov))
      expect([...m.pridane].filter(([nazov, { priestor }]) => nazov.startsWith('recept#') && priestor === p.kontext.id && !m.odobrane.has(nazov) && !zive.has(nazov)).map(([nazov]) => nazov), `${x.meno}: recept, ktorý nikto nezmazal`).toEqual([])
      const tyzdne = []
      for (const den of [20_810, 20_817, 20_824]) tyzdne.push(await pockaj(p.recepty.tyzden(datumZoDna(den)).pripravene()))
      const nakup = await pockaj(p.zoznamy.polozky(p.zoznamy.predvoleny.hodnota()).pripravene())
      // Že nechýba nič, čo recepty poslali, overí `skuska` nad `m.pridane`; tu len, že z ubraného nevyjde záporné množstvo.
      for (const v of nakup) expect(Number(v.mnozstvo ?? 0), v.id).toBeGreaterThanOrEqual(0)
      const text = JSON.stringify([recepty, tyzdne, nakup])
      const prvy = vidno.get(p.kontext.id)
      if (prvy === undefined) vidno.set(p.kontext.id, text)
      else expect(text, `recepty v zariadení ${x.meno}`).toBe(prvy)
    }
  }
}

const KATEGORIE = ['potraviny', 'byvanie', 'doprava', 'ostatne'] as const

/** Spoločný rozpočet: dvaja dospelí zapisujú, opravujú (aj cez Nový rok), mažú a platia tie isté platby. */
const vykonajRozpocet: typeof vykonajBezne = async (_z, p, n, m, _dvaOkruhy, pridaj) => {
  const r = p.rozpocty.rozpocet
  if (r === undefined) return
  const vsetky = r.transakcie('2025-01-01', '2027-12-31')
  const [zapisy, platby, kategorie] = [await vsetky.pripravene(), await r.pravidelne.vsetky.pripravene(), await r.kategorie.vsetky.pripravene()]
  const den = (): string => datumZoDna(20_440 + n.cele(480))
  const co = n.cele(100)
  if (co < 40 || zapisy.length === 0) {
    const poznamka = m.meno('zapis')
    pridaj(poznamka)
    await r.pridajTransakciu({ datum: den(), suma: 1 + n.cele(100_000), druh: n.vyber(['vydavok', 'vydavok', 'prijem', 'vratka'] as const), kategoria: n.vyber(kategorie).id, poznamka })
  } else if (co < 62) {
    await r.upravTransakciu(n.vyber(zapisy).id, n.vyber([{ datum: den() }, { datum: den(), suma: 1 + n.cele(100_000) }, { suma: 1 + n.cele(100_000) }, { kategoria: n.vyber(KATEGORIE) }, { druh: 'vratka' as const }]))
  } else if (co < 72) {
    const x = n.vyber(zapisy)
    if (x.poznamka !== undefined) m.odobrane.add(x.poznamka)
    const v = await r.zmazTransakciu(x.id)
    if (n.ano(0.4)) await v.vrat()
  } else if (co < 76) {
    const kos = await r.kosTransakcii.pripravene()
    if (kos.length > 0) await r.obnovTransakciu(n.vyber(kos).id)
  } else if (co < 80) {
    const nazov = m.meno('kategoria')
    pridaj(nazov)
    await r.kategorie.pridaj({ nazov, druh: 'vydavok' })
  } else if (co < 85) await r.kategorie.uprav(n.vyber(KATEGORIE), { limit: n.ano(0.8) ? 1 + n.cele(500_000) : null })
  else if (co < 89 || platby.length === 0) {
    const nazov = m.meno('platba')
    pridaj(nazov)
    await r.pravidelne.pridaj({ nazov, suma: 1 + n.cele(90_000), opakovanie: 'FREQ=MONTHLY', dalsia: den(), kategoria: n.vyber(KATEGORIE) })
  } else if (co < 98) {
    const v = await r.zaplat(n.vyber(platby).id)
    if (n.ano(0.2)) await v.vrat()
  } else await r.uprav({ zaciatok_mesiaca: 1 + n.cele(28) })
}

/** Všetky zariadenia majú tie isté zápisy, každý raz, a tie isté súčty; čo nikto nezmazal, nechýba. */
async function overRozpocet(z: readonly Zariadenie[], m: Model): Promise<void> {
  const vidno = new Map<string, string>()
  for (const x of z) {
    for (const p of x.jadro.priestory.hodnota()) {
      const r = p.rozpocty.rozpocet!
      const podlaId = <T extends { readonly id: string }>(k: readonly T[]): readonly T[] => [...k].sort((a, b) => (a.id < b.id ? -1 : 1))
      const zapisy = podlaId(await pockaj(r.transakcie('2025-01-01', '2027-12-31').pripravene()))
      const kos = podlaId(await pockaj(r.kosTransakcii.pripravene()))
      // Vstavanú kategóriu nikto nevytvoril, za autora sa dosadí ten, kto sa pozerá.
      const kategorie = podlaId(await pockaj(r.kategorie.vsetky.pripravene())).map((k) => (k.vytvorene === 0 ? { ...k, vytvoril: '' } : k))
      const platby = podlaId(await pockaj(r.pravidelne.vsetky.pripravene()))
      const hlavicka = (await pockaj(r.hlavicka.pripravene()))!
      const idZapisov = [...zapisy, ...kos].map((t) => t.id)
      expect(new Set(idZapisov).size, `${x.meno}: každý zápis raz`).toBe(idZapisov.length)
      const zive = new Set([...zapisy.map((t) => t.poznamka), ...kategorie.map((k) => k.nazov), ...platby.map((k) => k.nazov)])
      expect([...m.pridane].filter(([nazov, { priestor }]) => priestor === p.kontext.id && !m.odobrane.has(nazov) && !zive.has(nazov)).map(([nazov]) => nazov), `${x.meno}: zápis, ktorý nikto nezmazal`).toEqual([])
      // Súčet po mesiacoch sa rovná súčtu všetkých zápisov, nech mesiac začína hociktorým dňom.
      const spolu = { prijate: 0, minute: 0 }
      const mesiace = []
      for (let i = 0, mesiac = mesiacRozpoctu('2024-12-15', hlavicka.zaciatok_mesiaca); i < 40; i++, mesiac = posunMesiac(mesiac, 1)) {
        const s = prehladMesiaca(zapisy, kategorie, mesiac, hlavicka.mena)
        spolu.prijate += s.prijate
        spolu.minute += s.minute
        mesiace.push(s)
      }
      const vsetkych = (druh: string): number => zapisy.filter((t) => t.druh === druh).reduce((a, t) => a + t.suma, 0)
      expect(spolu, x.meno).toEqual({ prijate: vsetkych('prijem'), minute: vsetkych('vydavok') - vsetkych('vratka') })
      const text = JSON.stringify([hlavicka, zapisy, kos, kategorie, platby, mesiace])
      const prvy = vidno.get(p.kontext.id)
      if (prvy === undefined) vidno.set(p.kontext.id, text)
      else expect(text === prvy, `rozpočet v zariadení ${x.meno}`).toBe(true)
    }
  }
}

/** Osoby, dôležité dni, darčeky a plány: všetko, čo s nimi obrazovky robia. Sú len v súkromnom priestore. */
const vykonajLudi: typeof vykonajBezne = async (z, _p, n, m, _dvaOkruhy, pridaj) => {
  const p = sukromny(z)
  const { osoby, prilezitosti, darceky, plany } = p.ludia
  const den = (): string => datumZoDna(20_800 + n.cele(366)).slice(5)
  const [ludia, veci, sezony] = [await osoby.vsetky.pripravene(), await darceky.vsetky.pripravene(), await plany.vsetky.pripravene()]
  const co = n.cele(100)
  if (co < 18 || ludia.length === 0) {
    const meno = m.meno('osoba')
    pridaj(meno)
    await osoby.pridaj({ meno, ...(n.ano(0.8) ? { narodeniny: den() } : {}), ...(n.ano() ? { rok_narodenia: 1930 + n.cele(90) } : {}), ...(n.ano() ? { krajina_menin: 'SK', meniny: den() } : {}) })
  } else if (co < 34) {
    // Vlastné meniny sú množina: dva dni zadané naraz ostanú oba.
    await osoby.uprav(n.vyber(ludia).id, n.vyber([{ narodeniny: den() }, { rok_narodenia: null }, { vztah: `vzťah ${n.cele(9)}` }, { meniny_rucne: [den()] }, { meniny_rucne: [] }, { kroky_dni: [n.cele(30), 0] }, { kroky_dni: null }, { pamiatka: n.ano() }]))
  } else if (co < 40) {
    const nazov = m.meno('prilezitost')
    pridaj(nazov)
    await prilezitosti.pridaj({ nazov, druh: n.vyber(['vyrocie', 'pamiatka', 'vlastna'] as const), den: den(), ...(n.ano() ? { osoba: n.vyber(ludia).id } : {}) })
  } else if (co < 58) {
    const nazov = m.meno('darcek')
    pridaj(nazov)
    await darceky.pridaj({ nazov, osoba: n.vyber(ludia).id, stav: 'napad', ...(n.ano() ? { cena: n.cele(10_000), mena: n.vyber(['EUR', 'CZK'] as const) } : {}), ...(sezony.length > 0 && n.ano() ? { plan: n.vyber(sezony).id } : {}) })
  } else if (co < 72 && veci.length > 0) {
    await darceky.uprav(n.vyber(veci).id, n.vyber([{ stav: n.vyber(['napad', 'kupene', 'zabalene', 'odovzdane'] as const) }, { cena: n.cele(10_000), mena: n.vyber(['EUR', 'CZK'] as const) }, { cena: null }, { rok: 2026 }]))
  } else if (co < 77) {
    const sezona = m.meno('plan')
    pridaj(sezona)
    await plany.pridaj({ sezona, osoby: { [n.vyber(ludia).id]: 'bez' }, ...(n.ano() ? { rozpocet: 1000, mena: 'EUR' } : {}) })
  } else if (co < 90 && sezony.length > 0) {
    // Človek v pláne je záznam pod pevným kľúčom: pridanie musí prežiť súbežné pridanie iného.
    const x = n.vyber(sezony)
    const o = n.vyber(ludia).id
    if (n.ano(0.75)) {
      pridaj(o, undefined, `${x.sezona}+${o}`)
      await plany.zmenOsoby(x.id, { [o]: 'bez' })
    } else {
      m.odobrane.add(`${x.sezona}+${o}`)
      await plany.zmenOsoby(x.id, { [o]: null })
    }
  } else if (co < 97) {
    const [k, x] = n.vyber([[osoby, n.vyber(ludia)], ...(veci.length > 0 ? [[darceky, n.vyber(veci)] as const] : [])] as const)
    m.odobrane.add('meno' in x ? x.meno : x.nazov)
    const v = await k.zmaz(x.id)
    if (n.ano(0.4)) await v.vrat()
  } else {
    const kos = await osoby.kos.pripravene()
    if (kos.length > 0) await osoby.obnov(n.vyber(kos).id)
  }
}

/** Všetky zariadenia toho istého účtu ukazujú tých istých ľudí, tie isté darčeky a majú ten istý plán upozornení. */
async function overLudi(z: readonly Zariadenie[], m: Model): Promise<void> {
  const vidno = new Map<string, string>()
  for (const x of z) {
    const { osoby, prilezitosti, darceky, plany } = sukromny(x).ludia
    const vsetky = await Promise.all([osoby, prilezitosti, darceky, plany].map((k) => pockaj((k.vsetky as Sledovane<readonly { readonly id: string }[]>).pripravene())))
    const mena = new Set([...(vsetky[0] as unknown as readonly Osoba[]).map((o) => o.meno), ...(vsetky[1] as unknown as readonly { nazov: string }[]).map((o) => o.nazov), ...(vsetky[2] as unknown as readonly { nazov: string }[]).map((o) => o.nazov)])
    const moj = sukromny(x).kontext.id
    const chybaju = [...m.pridane].filter(([k, v]) => v.priestor === moj && /^(?:osoba|prilezitost|darcek)#/.test(k) && !m.odobrane.has(k) && !mena.has(k)).map(([k]) => k)
    expect(chybaju, `${x.meno}: čo nikto nezmazal, musí byť vidno`).toEqual([])
    // Človek pridaný do plánu v ňom je, ak ho nikto neodobral.
    const vPlane = new Set((vsetky[3] as unknown as readonly PlanDarcekov[]).flatMap((p) => Object.keys(p.osoby).map((o) => `${p.sezona}+${o}`)))
    expect([...m.pridane].filter(([k, v]) => v.priestor === moj && k.startsWith('plan#') && k.includes('+') && !m.odobrane.has(k) && !vPlane.has(k)).map(([k]) => k), `${x.meno}: ľudia v plánoch`).toEqual([])
    const plan = (await pockaj(x.jadro.upozornenia.plan.pripravene())).filter((u) => u.druh === 'den').map((u) => u.kluc.split('|').slice(0, 2)).sort()
    const text = JSON.stringify([vsetky.map((k) => [...k].sort((a, b) => (a.id < b.id ? -1 : 1))), plan])
    const prvy = vidno.get(moj)
    if (prvy === undefined) vidno.set(moj, text)
    else expect(text === prvy, `osoby a darčeky v zariadení ${x.meno}`).toBe(true)
  }
}

/** Nápady: text, stav, pripomenutie, prezretie a odkaz na poznámku mení každé zariadenie zvlášť. Sú len v súkromnom priestore. */
const vykonajNapady: typeof vykonajBezne = async (z, _p, n, m, _dvaOkruhy, pridaj) => {
  const { napady, poznamky } = sukromny(z)
  const vsetky = await napady.vsetky.pripravene()
  const co = n.cele(100)
  if (co < 40 || vsetky.length === 0) {
    const text = m.meno('napad')
    pridaj(text)
    await napady.pridaj({ text, stav: 'novy', ...(n.ano(0.3) ? { pripomenut: Date.now() + n.cele(40) * 3_600_000 * 24 } : {}) })
  } else if (co < 75) {
    const x = n.vyber(vsetky)
    // Text sa mení celý naraz; meno v ňom ostáva, aby model vedel, že nápad nezmizol.
    await napady.uprav(x.id, n.vyber([{ text: `${/napad#\d+#/.exec(x.text)![0]} ${n.cele(99)}` }, { stav: n.vyber(['novy', 'rozpracovany', 'hotovy'] as const) }, { pripomenut: Date.now() + n.cele(40) * 3_600_000 * 24 }, { pripomenut: null }, { prezrety: Date.now() }]))
  } else if (co < 82) {
    const x = n.vyber(vsetky)
    const p = await poznamky.vytvor({ text: x.text })
    await napady.uprav(x.id, { stav: 'rozpracovany', poznamka_id: p.id })
  } else if (co < 95) {
    const x = n.vyber(vsetky)
    m.odobrane.add(/napad#\d+#/.exec(x.text)![0])
    const v = await napady.zmaz(x.id)
    if (n.ano(0.4)) await v.vrat()
  } else {
    const kos = await napady.kos.pripravene()
    if (kos.length > 0) await napady.obnov(n.vyber(kos).id)
  }
}

/** Všetky zariadenia účtu ukazujú tie isté nápady a na tie isté upozornia; každý odkaz vedie na poznámku, ktorá existuje. */
async function overNapady(z: readonly Zariadenie[], m: Model): Promise<void> {
  const vidno = new Map<string, string>()
  for (const x of z) {
    const { napady, poznamky, kontext } = sukromny(x)
    const vsetky = await pockaj(napady.vsetky.pripravene())
    const texty = vsetky.map((v) => v.text)
    expect([...m.pridane].filter(([k, v]) => v.priestor === kontext.id && !m.odobrane.has(k) && !texty.some((t) => t.startsWith(k))).map(([k]) => k), `${x.meno}: čo nikto nezahodil, musí byť vidno`).toEqual([])
    const hlavicky = await pockaj(poznamky.hlavicky.pripravene())
    for (const v of vsetky) if (v.poznamka_id !== undefined) expect(hlavicky.some((p) => p.id === v.poznamka_id), `${x.meno}: poznámka z nápadu`).toBe(true)
    const plan = (await pockaj(x.jadro.upozornenia.plan.pripravene())).filter((u) => u.druh === 'napad').map((u) => u.kluc).sort()
    const text = JSON.stringify([[...vsetky].sort((a, b) => (a.id < b.id ? -1 : 1)), plan])
    const prvy = vidno.get(kontext.id)
    if (prvy === undefined) vidno.set(kontext.id, text)
    else expect(text === prvy, `nápady v zariadení ${x.meno}`).toBe(true)
  }
}

/** Komu fotky patria: poznámkam, alebo receptom. Recept je len v okruhu `vsetci`. */
const VLASTNICI = {
  poznamka: (p: PriestorJadra) => ({ zive: p.poznamky.hlavicky, kos: p.poznamky.kos, vytvor: (nazov: string, kam: { okruh?: 'dospeli' }) => p.poznamky.vytvor({ nazov }, kam), kolekcia: p.poznamky }),
  recept: (p: PriestorJadra) => ({ zive: p.recepty.vlastne, kos: p.recepty.kos, vytvor: (nazov: string) => p.recepty.vytvor({ nazov, porcie: 4, jedla_dna: [], stitky: [], suroviny: [], kroky: [] }), kolekcia: p.recepty }),
}

/** Fotky v poznámkach a receptoch: pridanie, odstránenie, otočenie, kôš a presun medzi mnou, rodinou a dospelými. */
const fotkyPri = (druh: keyof typeof VLASTNICI): typeof vykonajBezne => async (z, p, n, m, dvaOkruhy, pridaj) => {
  const priestor = p.kontext.id
  const vlastnici = VLASTNICI[druh](p)
  const vsetci: readonly (Poznamka | Recept)[] = await vlastnici.zive.pripravene()
  const co = n.cele(100)
  if (co < 12 || vsetci.length === 0) {
    const nazov = m.meno(druh)
    pridaj(nazov)
    await vlastnici.vytvor(nazov, dvaOkruhy && n.ano(0.3) ? { okruh: 'dospeli' } : {})
    return
  }
  const x = n.vyber(vsetci)
  if (co < 45) {
    const obrazok = m.meno('obrazok')
    const f = await z.jadro.prilohy.uloz(new Blob([`original ${obrazok}`], { type: 'image/webp' }), new Blob([obrazok], { type: 'image/webp' }), { priestor, druh, id: x.id })
    if (f.zdielana) m.fotky.set(f.id, obrazok)
    // Pri recepte je spravidla jedna: nová doterajšiu nahradí.
    const stara = druh === 'recept' ? x.prilohy.at(-1) : undefined
    if (stara !== undefined) {
      m.odobrane.add(stara)
      await z.jadro.prilohy.zmaz(stara, x.id)
    }
  } else if (co < 60 && x.prilohy.length > 0) {
    const id = n.vyber(x.prilohy)
    m.odobrane.add(id)
    await z.jadro.prilohy.zmaz(id, x.id)
  } else if (co < 66 && x.prilohy.length > 0) await z.jadro.prilohy.otoc(n.vyber(x.prilohy), x.id)
  else if (co < 76) {
    const v = await vlastnici.kolekcia.zmaz(x.id)
    if (n.ano(0.3)) await v.vrat()
  } else if (co < 82) {
    const kos: readonly (Poznamka | Recept)[] = await vlastnici.kos.pripravene()
    if (kos.length > 0) await vlastnici.kolekcia.obnov(n.vyber(kos).id)
  } else {
    const rod = z.jadro.rodina.priestor.hodnota()?.info.hodnota().id
    const kam = [{ priestor: sukromny(z).kontext.id }, ...(rod === undefined ? [] : [{ priestor: rod }, { priestor: rod, okruh: 'dospeli' as const }])]
    await vlastnici.kolekcia.presun(x.id, n.vyber(druh === 'recept' ? kam.slice(0, 2) : kam))
  }
}
const vykonajFotky = fotkyPri('poznamka')
const vykonajFotkyReceptov = fotkyPri('recept')
const suFotky = (vykonaj: typeof vykonajBezne): boolean => vykonaj === vykonajFotky || vykonaj === vykonajFotkyReceptov

/** Fotku odstránenú skôr, než odišla, má len jej zariadenie a zahodí ju pri najbližšom odosielaní. */
function bezNeodoslanychFotiek(x: Zariadenie, priestor: string, text: string): string {
  const len = [...(x.jadro.spravca.riadky.get(priestor)?.values() ?? [])].filter((r) => r.druh === 'fotka' && r.odoslane === undefined && (r.hlavicka as Record<string, unknown> | undefined)?.['zmazane'] !== undefined)
  if (len.length === 0) return text
  const dokumenty = JSON.parse(text) as Record<string, unknown>
  for (const r of len) delete dokumenty[`${priestor}|${r.okruh}|${r.dok}`]
  return JSON.stringify(dokumenty)
}

/** Ktorú fotku aplikácia sľúbila poslať, tú pri každej živej poznámke prečíta každé zariadenie, a odstránená nikde neostala. */
async function overFotky(z: readonly Zariadenie[], m: Model, druh: keyof typeof VLASTNICI): Promise<void> {
  let overene = 0
  for (const x of z) {
    // Fotka, ktorú autor odstránil skôr, než odišla: kto si dovtedy skopíroval poznámku, má v nej len záznam. Obrázok
    // potom nemá nikto, alebo je len v súkromnom priestore niekoho iného.
    const maObrazok = new Set(z.flatMap((y) => [...y.jadro.spravca.riadky].flatMap(([id, r]) => (x.jadro.spravca.riadky.has(id) ? [...r.values()] : []))).filter((y) => y.druh === 'fotka' && !y.zmazaneTrvalo).map((y) => String((y.hlavicka as Record<string, unknown> | undefined)?.['priloha'])))
    for (const p of x.jadro.priestory.hodnota()) {
      const priestor = p.kontext.id
      const zive = new Set<string>()
      const vlastnici = VLASTNICI[druh](p)
      for (const v of await pockaj<readonly (Poznamka | Recept)[]>(vlastnici.zive.pripravene())) {
        for (const id of v.prilohy) {
          const obrazok = m.fotky.get(id)
          const info = x.jadro.prilohy.info(id, v.id).hodnota()
          expect(info, `${x.meno}: fotka v zozname musí mať záznam`).toBeDefined()
          if (obrazok === undefined || (m.odobrane.has(id) && !maObrazok.has(id))) continue
          expect(info!.zdielana, `${x.meno}: ${obrazok} v ${v.nazov}`).toBe(true)
          expect(await (await pockaj(x.jadro.prilohy.nahlad(id, v.id)))?.text()).toBe(obrazok)
          overene++
        }
        for (const id of v.prilohy) zive.add(`${v.id}|${id}`)
      }
      // Živý dokument fotky patrí len fotke, ktorú poznámka ešte má; poznámka smie byť v koši.
      const vKosi = new Set((await pockaj<readonly (Poznamka | Recept)[]>(vlastnici.kos.pripravene())).map((v) => v.id))
      for (const r of x.jadro.spravca.riadky.get(priestor)?.values() ?? []) {
        const h = (r.hlavicka ?? {}) as Record<string, unknown>
        if (r.druh !== 'fotka' || r.zmazaneTrvalo || h['zmazane'] !== undefined || vKosi.has(String(h['poznamka']))) continue
        const vlastnik = x.jadro.spravca.riadok(priestor, String(h['poznamka']))
        expect(zive.has(`${String(h['poznamka'])}|${String(h['priloha'])}`), `${x.meno}: fotka bez poznámky ${JSON.stringify([h, vlastnik])}`).toBe(true)
      }
    }
  }
  expect(overene).toBeGreaterThan(z.length * 5)
}

/** Obrazovka ukazuje chvíľu starý stav: vec medzitým prevzal alebo vybavil niekto iný. */
const neplatne = (e: unknown): void => {
  if (!(e instanceof Chyba && e.kod === 'neplatne')) throw e
}

/** Všetky zariadenia ukazujú z pripomienok a termínov presne to isté, každý záznam raz a so všetkými vybaveniami. */
async function overUlohy(z: readonly Zariadenie[], m: Model): Promise<void> {
  const vidno = new Map<string, string>()
  const ostali = [...m.pridane].filter(([nazov]) => !m.odobrane.has(nazov))
  for (const x of z) {
    for (const p of x.jadro.priestory.hodnota()) {
      const zaznamy = [...(await pockaj(p.pripomienky.vsetky.pripravene())), ...(await pockaj(p.terminy.vsetky.pripravene())), ...(await pockaj(p.pripomienky.kos.pripravene())), ...(await pockaj(p.terminy.kos.pripravene()))]
      expect(new Set(zaznamy.map((y) => y.id)).size).toBe(zaznamy.length)
      const zive = new Set(zaznamy.filter((y) => y.zmazane === undefined).map((y) => y.nazov))
      expect(ostali.filter(([nazov, { priestor }]) => priestor === p.kontext.id && !zive.has(nazov)).map(([nazov]) => nazov), `${x.meno}: čo nikto nezmazal, musí byť vidno`).toEqual([])
      const text = JSON.stringify([...zaznamy].sort((a, b) => (a.id < b.id ? -1 : 1)))
      const prvy = vidno.get(p.kontext.id)
      if (prvy === undefined) vidno.set(p.kontext.id, text)
      else expect(text, `pripomienky v zariadení ${x.meno}`).toBe(prvy)
      for (const y of zaznamy) if ('vybavenia' in y && y.zmazane === undefined) expect(y.vybavenia.length, y.nazov).toBeGreaterThanOrEqual(m.vybavenia.get(y.nazov) ?? 0)
    }
    expect((await pockaj(x.jadro.upozornenia.plan.pripravene())).length).toBeGreaterThan(0)
  }
}

/** Sieť, ktorá správy zdržiava, preusporiada, zdvojí a občas stratí. */
function zlaSiet(s: ServerVPamati, n: Nahoda): void {
  s.filter = (r) => {
    if (!r.url.includes('/s/')) return undefined
    const x = n.dalsie()
    if (x < 0.005) return { data: [] }
    if (x < 0.03) return { data: [r.data, r.data] }
    if (x < 0.1) return { data: [r.data], oneskorenie: n.cele(1500) }
    return undefined
  }
}

/** Podiel transakcií, ktoré zlyhajú až pri potvrdení (plné úložisko, prehliadač stratil databázu). */
const PODIEL_ZLYHANI = 0.02

/** Náhodne vybrané zápisy zariadenia zlyhajú; vráti prepínač. Volá sa po každom otvorení jadra. */
function kazUlozisko(z: Zariadenie, n: Nahoda, kaz: () => boolean): void {
  const { db } = z.jadro.spravca
  const povodny = db.zapis.bind(db)
  db.zapis = ((obchody: readonly Obchod[], f: (t: Transakcia) => unknown) =>
    povodny(
      obchody,
      kaz() && n.ano(PODIEL_ZLYHANI)
        ? async (t: Transakcia) => {
            await f(t)
            await t.kluce(obchody[0]!)
            throw new DOMException('umelé zlyhanie', 'QuotaExceededError')
          }
        : f,
    )) as typeof db.zapis
}

async function skuska(semienko: number, kolko: 2 | 4, plan?: Plan, zleUlozisko = false, vykonaj = vykonajBezne): Promise<void> {
  const n = new Nahoda(semienko * 10 + kolko)
  const m = new Model()
  let s: ServerVPamati
  let z: Zariadenie[]
  if (kolko === 2) {
    const x = await dveZariadenia()
    s = x.s
    z = [x.a, x.b]
  } else {
    // Dva účty v rodine, každý s dvoma zariadeniami.
    const x = await rodina({ b: 'dospely' })
    s = x.s
    z = [x.a, new Zariadenie('A2', s), x.b, new Zariadenie('B2', s)]
    await sparuj(x.a, z[1]!)
    await sparuj(x.b, z[3]!)
  }
  await zosynchronizovane(...z)
  s.limitZaMinutu = Infinity
  zlaSiet(s, n)
  let kaz = zleUlozisko
  if (zleUlozisko) for (const x of z) kazUlozisko(x, n, () => kaz)
  const chyby: unknown[] = []
  const mrtve = new WeakSet<object>()
  /** Operácie, ktoré sa ešte neskončili úspechom ani chybou. */
  const bezia = new Set<{ readonly jadro: object; readonly cislo: number }>()
  for (let i = 0; i < OPERACII * kolko; i++) {
    const x = z[i % kolko]!
    const p = kolko === 4 && n.ano(0.8) ? rodinny(x) : sukromny(x)
    // Bez čakania na koniec: operácie sa prekrývajú medzi sebou aj s príjmom, ako v skutočnom používaní.
    const { jadro } = x
    const beziaca = { jadro, cislo: i }
    bezia.add(beziaca)
    void operacia(x, p, n, m, p !== x.jadro.sukromny, vykonaj)
      .catch((e: unknown) => {
        // Aplikácia medzitým spadla; jej odpovede už nikto nečíta.
        if (mrtve.has(jadro)) return
        // Záznam mohlo medzitým zmazať iné zariadenie; človek by uvidel hlášku a nič by sa nestalo.
        // Len pri zlyhávajúcom úložisku: `plne` je neuložená zmena, `offline` dokument, ktorého základ sa neuložil
        // a treba ho stiahnuť znova. Že sa potom naozaj stiahne, overí porovnanie na konci.
        if (e instanceof Chyba && (e.kod === 'nenajdene' || (zleUlozisko && (e.kod === 'plne' || e.kod === 'offline')))) return
        chyby.push(e)
      })
      .finally(() => bezia.delete(beziaca))
    // Pri riadenom pláne sa mení aj rýchlosť úložiska; náhoda operácií ostáva tá istá.
    if (plan?.nahoda.ano(0.01)) plan.ulozisko = RYCHLOSTI[plan.nahoda.vyber(['bezne', 'bezne', 'pomale', 'pretazene'] as const)]
    if (n.ano(0.5)) await dobehni(1 + n.cele(4))
    if (n.ano(0.04)) await posun(n.cele(4000))
    if (n.ano(0.01)) {
      if (n.ano()) x.vypniSiet()
      else x.zapniSiet()
    }
    // Odchod do pozadia zavrie spojenie, návrat otvorí nové; medzi tým môže zmena pribudnúť aj tak.
    if (n.ano(0.004)) void x.jadro.synchronizacia.predPozadim({ zavriPo: n.cele(3) * 1000 }).catch(() => {})
    if (n.ano(0.008)) x.jadro.synchronizacia.teraz()
    if (n.ano(0.001)) {
      // Otvorenie celej databázy by pri preťaženom úložisku trvalo minúty; skúša sa tu pád, nie štart.
      if (plan !== undefined) plan.ulozisko = RYCHLOSTI.bezne
      // Raz spadne v pokoji, raz uprostred rozrobených zápisov.
      if (n.ano()) {
        await pockaj(x.jadro.spravca.vyprazdni())
        await dobehni()
      }
      mrtve.add(x.jadro)
      x.zabi()
      await x.znova()
      if (zleUlozisko) kazUlozisko(x, n, () => kaz)
    }
    if (chyby.length > 0) throw chyby[0]
  }
  s.filter = undefined
  kaz = false
  // Dobiehanie na preťaženom zariadení: spojenie vyprší skôr, než sa dávka uloží.
  if (plan !== undefined) plan.ulozisko = RYCHLOSTI[plan.nahoda.vyber(['pomale', 'pretazene'] as const)]
  for (const x of z) x.zapniSiet()
  // Sieť vyššie správy aj ticho strácala. Čo sa stratilo ako posledné, zistí návrat aplikácie do popredia,
  // a keď sa jej nikto nedotkne, do štvrťhodiny ona sama.
  if (semienko % 2 === 0) {
    await posun(11_000)
    for (const x of z) x.jadro.synchronizacia.teraz()
    await posun(5000)
  } else await posun(16 * 60_000, 1000)
  // Po toľkých výpadkoch mohol zasiahnuť strop spojení za hodinu. Krok musí byť oveľa kratší než čas
  // na odpoveď servera, inak by vypršal skôr, než dobehne úložisko.
  for (let i = 0; i < 40 && z.some((x) => x.stavSync.stav !== 'synchronizovane' || x.stavSync.caka > 0); i++) await posun(100_000, 1000)
  if (plan !== undefined) plan.ulozisko = RYCHLOSTI.bezne
  await zosynchronizovane(...z)
  if (suFotky(vykonaj)) {
    // Čo chýbalo alebo ostalo navyše, dajú zariadenia do poriadku samy, najneskôr po ďalšom spustení.
    for (const x of z) {
      await pockaj(x.jadro.zatvor())
      mrtve.add(x.jadro)
      await x.znova()
      for (let i = 0; i < 4; i++) {
        // Strop spojení za hodinu mohol zasiahnuť aj tu.
        for (let j = 0; j < 40 && z.some((y) => y.stavSync.stav !== 'synchronizovane' || y.stavSync.caka > 0); j++) await posun(100_000, 1000)
        await zosynchronizovane(...z)
        await posun(8000)
      }
    }
  }
  if (chyby.length > 0) throw chyby[0]
  // Keby volanie nikdy neskončilo, človek by čakal na uloženie donekonečna; o neúspechu sa musí dozvedieť.
  expect([...bezia].filter((x) => !mrtve.has(x.jadro)).map((x) => x.cislo)).toEqual([])

  const texty = new Map<string, string>()
  for (const x of z) {
    for (const id of x.jadro.spravca.riadky.keys()) {
      const text = bezNeodoslanychFotiek(x, id, (await pockaj(stav(x, { priestor: id }))).text)
      const prvy = texty.get(id)
      if (prvy === undefined) texty.set(id, text)
      else expect(text === prvy, `rovnaký stav priestoru ${id} v zariadení ${x.meno}`).toBe(true)
    }
    expect(x.udalost('podozrivy_server')).toEqual([])
    expect(x.jadro.zlozkaSukromneho!.prijimac.odlozenych('poskodena')).toBe(0)
  }
  // Všetko prišlo, tak ani jedno zariadenie nesmie tvrdiť, že ešte niečo chýba (0008). Text, ktorý sa nezmestil do
  // zariadenia, sa ukladá znova každých 30 s, preto najneskôr do minúty. Zlá sieť vyššie prehadzovala aj poradie na
  // jednom spojení, čo skutočné nikdy neurobí; o predzvestiach preto rozhoduje stav po novom prihlásení.
  for (const x of z) s.pretrhni(x.meno)
  for (const x of z) x.jadro.synchronizacia.teraz()
  await posun(5000)
  for (const x of z) await kym(() => x.jadro.synchronizacia.predzvesti.hodnota().length === 0, () => `prázdne predzvesti v zariadení ${x.meno}: ${JSON.stringify(x.jadro.synchronizacia.predzvesti.hodnota())}`)
  let overene = 0
  for (const [kluc, x] of m.pridane) {
    if (m.odobrane.has(kluc) || (x.v !== undefined && (m.odobrane.has(x.v) || (m.vycistene.has(x.v) && m.odskrtnute.has(kluc))))) continue
    const dokumenty = JSON.parse(texty.get(x.priestor)!) as Record<string, unknown>
    const kde = x.v === undefined ? texty.get(x.priestor)! : JSON.stringify(Object.entries(dokumenty).filter(([k]) => k.endsWith(x.v!)))
    if (!kde.includes(x.hladaj)) {
      // V histórii je a v stave nie: niekto ho zmazal a model o tom nevie. Ani v histórii nie je: stratený zápis.
      const historia: string[] = []
      for (const y of z) {
        const riadok = x.v === undefined ? undefined : y.jadro.spravca.riadok(x.priestor, x.v)
        const bolo = riadok === undefined ? 'neviem' : await pockaj(y.jadro.spravca.pouzi({ priestor: x.priestor, dok: riadok.dok, okruh: riadok.okruh, druh: riadok.druh }, (d) => String(JSON.stringify(d.doc.exportJsonUpdates()).includes(x.hladaj))))
        historia.push(`${y.meno}: ${bolo}`)
      }
      throw new Error(`chýba ${kluc}${x.v === undefined ? '' : ` v ${x.v}`}; v histórii: ${historia.join(', ')}`)
    }
    overene++
  }
  expect(overene).toBeGreaterThan(OPERACII * kolko * (vykonaj === vykonajBezne ? 0.2 : vykonaj === vykonajUlohy ? 0.1 : 0.02))
  if (vykonaj === vykonajUlohy) await overUlohy(z, m)
  if (vykonaj === vykonajRecepty) await overRecepty(z, m)
  if (vykonaj === vykonajLudi) await overLudi(z, m)
  if (vykonaj === vykonajRozpocet) await overRozpocet(z, m)
  if (vykonaj === vykonajNapady) await overNapady(z, m)
  if (suFotky(vykonaj)) await overFotky(z, m, vykonaj === vykonajFotky ? 'poznamka' : 'recept')
  for (const x of z) await pockaj(x.jadro.zatvor())
}

describe('náhodné zbiehanie', () => {
  const premenne = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}
  const od = Number(premenne['SEMIENKO'] ?? 1)
  // Bežné spustenie berie prvé dve semienka, celok `SEMIENOK=50`. Druhé je v `zbiehanie-2.test.ts`, aby oba bežali naraz:
  // na pomalom stroji by jeden súbor trval vyše desať minút. `PLAN` vyberie jediný spôsob behu.
  const pocet = Number(premenne['SEMIENOK'] ?? 1)
  // Celok beží hodiny popri inej práci; limit by ho utol bez toho, aby niečo našiel. Zaseknutú sieť zachytí `zosynchronizovane`.
  const limit = pocet > 2 ? 0 : 900_000
  const plan = premenne['PLAN']
  const len = premenne['SERIA']
  for (let i = od; i < od + pocet; i++) {
    for (const kolko of [2, 4] as const) {
      const popis = `${kolko} zariadenia, semienko ${i}`
      if (len === undefined || len === 'fotky') {
        if (plan === undefined || plan === 'riadeny') test(`R89 náhodné zmeny fotiek: ${popis}`, () => riadene(i * 10 + kolko, (p) => skuska(i, kolko, p, false, vykonajFotky)), limit)
        if (plan === undefined || plan === 'zlyhania') test(`R89 náhodné zmeny fotiek, zlyhávajúce úložisko: ${popis}`, () => riadene(i * 10 + kolko, (p) => skuska(i, kolko, p, true, vykonajFotky)), limit)
      }
      if (len === undefined || len === 'fotky-receptov') {
        if (plan === undefined || plan === 'riadeny') test(`R116 náhodné zmeny fotiek pri receptoch: ${popis}`, () => riadene(i * 10 + kolko, (p) => skuska(i, kolko, p, false, vykonajFotkyReceptov)), limit)
        if (plan === undefined || plan === 'zlyhania') test(`R116 náhodné zmeny fotiek pri receptoch, zlyhávajúce úložisko: ${popis}`, () => riadene(i * 10 + kolko, (p) => skuska(i, kolko, p, true, vykonajFotkyReceptov)), limit)
      }
      if (len === undefined || len === 'napady') {
        if (plan === undefined || plan === 'riadeny') test(`R67 náhodné zmeny nápadov: ${popis}`, () => riadene(i * 10 + kolko, (p) => skuska(i, kolko, p, false, vykonajNapady)), limit)
        if (plan === undefined || plan === 'zlyhania') test(`R67 náhodné zmeny nápadov, zlyhávajúce úložisko: ${popis}`, () => riadene(i * 10 + kolko, (p) => skuska(i, kolko, p, true, vykonajNapady)), limit)
      }
      if (len === undefined || len === 'rozpocet') {
        if (plan === undefined || plan === 'riadeny') test(`R63 náhodné zmeny rozpočtu: ${popis}`, () => riadene(i * 10 + kolko, (p) => skuska(i, kolko, p, false, vykonajRozpocet)), limit)
        if (plan === undefined || plan === 'zlyhania') test(`R63 náhodné zmeny rozpočtu, zlyhávajúce úložisko: ${popis}`, () => riadene(i * 10 + kolko, (p) => skuska(i, kolko, p, true, vykonajRozpocet)), limit)
      }
      if (len === undefined || len === 'recepty') {
        if (plan === undefined || plan === 'riadeny') test(`R57 náhodné zmeny receptov a jedálnička: ${popis}`, () => riadene(i * 10 + kolko, (p) => skuska(i, kolko, p, false, vykonajRecepty)), limit)
        if (plan === undefined || plan === 'zlyhania') test(`R57 náhodné zmeny receptov a jedálnička, zlyhávajúce úložisko: ${popis}`, () => riadene(i * 10 + kolko, (p) => skuska(i, kolko, p, true, vykonajRecepty)), limit)
      }
      if (len === undefined || len === 'ludia') {
        if (plan === undefined || plan === 'riadeny') test(`R53 náhodné zmeny osôb a darčekov: ${popis}`, () => riadene(i * 10 + kolko, (p) => skuska(i, kolko, p, false, vykonajLudi)), limit)
        if (plan === undefined || plan === 'zlyhania') test(`R53 náhodné zmeny osôb a darčekov, zlyhávajúce úložisko: ${popis}`, () => riadene(i * 10 + kolko, (p) => skuska(i, kolko, p, true, vykonajLudi)), limit)
      }
      if (len === undefined || len === 'pripomienky') {
        if (plan === undefined || plan === 'riadeny') test(`R33 náhodné zmeny pripomienok a termínov: ${popis}`, () => riadene(i * 10 + kolko, (p) => skuska(i, kolko, p, false, vykonajUlohy)), limit)
        if (plan === undefined || plan === 'zlyhania') test(`R33 náhodné zmeny pripomienok a termínov, zlyhávajúce úložisko: ${popis}`, () => riadene(i * 10 + kolko, (p) => skuska(i, kolko, p, true, vykonajUlohy)), limit)
      }
      if (len === 'fotky' || len === 'fotky-receptov' || len === 'napady' || len === 'pripomienky' || len === 'ludia' || len === 'recepty' || len === 'rozpocet') continue
      // Rýchlosť úložiska závisí od stroja, zopakovať sa to presne nedá; zato skúša, na čo plán nemyslel.
      if (plan === undefined || plan === 'povodny') test(`S2 (časť) náhodné zbiehanie: ${popis}`, () => skuska(i, kolko), limit)
      // Celý priebeh vrátane rýchlosti úložiska určuje semienko, zlyhanie sa preto dá presne zopakovať.
      if (plan === undefined || plan === 'riadeny') test(`S2 (časť) náhodné zbiehanie, riadené plánovanie: ${popis}`, () => riadene(i * 10 + kolko, (p) => skuska(i, kolko, p)), limit)
      if (plan === undefined || plan === 'zlyhania') test(`S2 (časť) náhodné zbiehanie, zlyhávajúce úložisko: ${popis}`, () => riadene(i * 10 + kolko, (p) => skuska(i, kolko, p, true)), limit)
    }
  }
})
