// SPDX-License-Identifier: MPL-2.0
//
// S2: náhodné zbiehanie. Každé semienko je iný sled operácií, výpadkov a porúch siete; pri zlyhaní
// ho vypíše názov testu. Popri zariadeniach beží jednoduchý model: čo niekto pridal a nikto
// neodstránil, musí na konci existovať všade.

import { describe, expect, test } from 'vitest'
import { Chyba } from '../src/chyby'
import type { PriestorJadra } from '../src/moduly/priestor'
import type { Obchod, Transakcia } from '../src/ulozisko/databaza'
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
  #n = 0
  meno(druh: string): string {
    return `${druh}#${this.#n++}#`
  }
}

/** Vykoná jednu náhodnú operáciu tak, ako by ju urobil človek na tomto zariadení. */
async function operacia(z: Zariadenie, p: PriestorJadra, n: Nahoda, m: Model, dvaOkruhy: boolean): Promise<void> {
  const priestor = p.kontext.id
  // Sľub platí až po splnení: čo aplikácia nestihla potvrdiť pred pádom, chýbať smie.
  const pridane: Parameters<typeof m.pridane.set>[] = []
  const pridaj = (hladaj: string, v?: string, kluc = hladaj): void => void pridane.push([kluc, { priestor, hladaj, ...(v === undefined ? {} : { v }) }])
  await vykonaj(z, p, n, m, dvaOkruhy, pridaj)
  for (const x of pridane) m.pridane.set(...x)
}

async function vykonaj(z: Zariadenie, p: PriestorJadra, n: Nahoda, m: Model, dvaOkruhy: boolean, pridaj: (hladaj: string, v?: string, kluc?: string) => void): Promise<void> {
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

async function skuska(semienko: number, kolko: 2 | 4, plan?: Plan, zleUlozisko = false): Promise<void> {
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
    void operacia(x, p, n, m, p !== x.jadro.sukromny)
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
  if (chyby.length > 0) throw chyby[0]
  // Keby volanie nikdy neskončilo, človek by čakal na uloženie donekonečna; o neúspechu sa musí dozvedieť.
  expect([...bezia].filter((x) => !mrtve.has(x.jadro)).map((x) => x.cislo)).toEqual([])

  const texty = new Map<string, string>()
  for (const x of z) {
    for (const id of x.jadro.spravca.riadky.keys()) {
      const { text } = await pockaj(stav(x, { priestor: id }))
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
  expect(overene).toBeGreaterThan(OPERACII * kolko * 0.2)
  for (const x of z) await pockaj(x.jadro.zatvor())
}

describe('náhodné zbiehanie', () => {
  const premenne = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}
  const od = Number(premenne['SEMIENKO'] ?? 1)
  // Bežné spustenie berie prvé dve semienka, celok `SEMIENOK=50`. `PLAN` vyberie jediný spôsob behu.
  const pocet = Number(premenne['SEMIENOK'] ?? 2)
  const plan = premenne['PLAN']
  for (let i = od; i < od + pocet; i++) {
    for (const kolko of [2, 4] as const) {
      const popis = `${kolko} zariadenia, semienko ${i}`
      // Rýchlosť úložiska závisí od stroja, zopakovať sa to presne nedá; zato skúša, na čo plán nemyslel.
      if (plan === undefined || plan === 'povodny') test(`S2 (časť) náhodné zbiehanie: ${popis}`, () => skuska(i, kolko), 900_000)
      // Celý priebeh vrátane rýchlosti úložiska určuje semienko, zlyhanie sa preto dá presne zopakovať.
      if (plan === undefined || plan === 'riadeny') test(`S2 (časť) náhodné zbiehanie, riadené plánovanie: ${popis}`, () => riadene(i * 10 + kolko, (p) => skuska(i, kolko, p)), 900_000)
      if (plan === undefined || plan === 'zlyhania') test(`S2 (časť) náhodné zbiehanie, zlyhávajúce úložisko: ${popis}`, () => riadene(i * 10 + kolko, (p) => skuska(i, kolko, p, true)), 900_000)
    }
  }
})
