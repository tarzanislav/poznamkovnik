// SPDX-License-Identifier: MPL-2.0
//
// Vzorka vydanej verzie: malá vymyslená domácnosť so všetkými druhmi záznamov, presne tak, ako ju tá verzia uložila
// v zariadeniach aj na serveri. Vyrába sa pri každom vydaní (docs/testy-jadra.md, S7) a potom sa už nemení.
// Všetky mená, texty aj kľúče sú vymyslené a s nikým nesúvisia.

import { naB64, zB64 } from '@poznamkovnik/protokol'
import type { SkusobnyServer } from '@poznamkovnik/server/skusobny'
import { IDBFactory } from 'fake-indexeddb'
import { expect } from 'vitest'
import { kluceAutora } from '../../src/odkazy/obsah'
import type { MojOdkaz, Novy, Platforma, Pripomienka } from '../../src/rozhranie'
import { novyUcet, ulozZariadenie } from '../../src/ucet/zariadenie'
import { uschovaWeb } from '../../src/ulozisko/uschova'
import { kym, pockaj } from '../pomocky/cas'
import { nazvy, pis, rodinny, sukromny } from '../pomocky/scenare'
import { SkutocnaSiet } from '../pomocky/skutocny'
import { pridajClena, sparuj, Zariadenie, zosynchronizovane } from '../pomocky/zariadenie'
import { bezZrusenychZositov, type Pohlad, pohlad, rozdiely } from './pohlad'
import { obnovServer, vypisServer, type VypisServera } from './server'
import { obnovDatabazu, vypisDatabazu, type VypisDatabazy } from './vypis'

export interface VzorkaZariadenia {
  readonly platforma: Platforma
  readonly databaza: VypisDatabazy
  readonly uschova: Readonly<Record<string, string>>
  /** Čo v tejto chvíli videl človek na obrazovke. */
  readonly vidno: Pohlad
}
export interface Vzorka {
  readonly verzia: string
  /** Hodiny zariadení, keď vzorka vznikla. */
  readonly cas: number
  /** Platný záchranný kód. */
  readonly kod: string
  /** Verejný kľúč autora odkazov (0005), s ktorým aplikácia aj server bežali. */
  readonly autor: string
  readonly server: VypisServera
  readonly zariadenia: Readonly<Record<string, VzorkaZariadenia>>
  /** Úschova prehliadača: kľúč obalu (skúšobný, preto sa dá uložiť) a zabalené tajomstvo. */
  readonly uschovaWeb: { readonly kluc: string; readonly databaza: VypisDatabazy; readonly tajomstvo: string }
  /** Súbor „Stiahnuť všetky poznámky“. */
  readonly export: string
}

const JPEG = Uint8Array.from({ length: 600 }, (_, i) => (i === 0 ? 0xff : i === 1 ? 0xd8 : (i * 37) & 255))
const DEN = 86_400_000

// ───────── Výroba ─────────

export type NovyServer = (nastavenia: Readonly<Record<string, string>>) => Promise<SkusobnyServer>

export async function vyrobVzorku(novyServer: NovyServer, verzia: string): Promise<Vzorka> {
  const ucetAutora = novyUcet('web', Date.now())
  const autor = kluceAutora(ucetAutora.ucet.koren).verejny
  const server = await novyServer({ ODKAZY_KLUC: autor })
  const siet = new SkutocnaSiet(server.url)
  const [mama, notebook, otec, dieta, teta, kuchyna, stratene] = ['Telefón', 'Notebook', 'Otec', 'Dieťa', 'Teta', 'Kuchyňa', 'Stratené'].map((m) => new Zariadenie(m, siet)) as [Zariadenie, Zariadenie, Zariadenie, Zariadenie, Zariadenie, Zariadenie, Zariadenie]

  mama.autor = autor
  await mama.novyUcet('Mama')
  await pockaj(mama.jadro.rodina.zaloz('Skúšobná rodina'))
  await zosynchronizovane(mama)
  await sparuj(mama, notebook)
  await sparuj(mama, stratene)
  await pridajClena(mama, otec, 'Otec', 'dospely')
  await pridajClena(mama, dieta, 'Dieťa', 'dieta')
  await pridajClena(mama, teta, 'Teta', 'dospely')
  await pridajClena(mama, kuchyna, 'Kuchyňa', 'zariadenie')
  await zosynchronizovane(mama, notebook, stratene, otec, dieta, teta, kuchyna)

  // Účet a nastavenia.
  await pockaj(mama.jadro.ucet.upravProfil({ meno: 'Mama', farba: 4 }))
  await pockaj(mama.jadro.nastavenia.upravUcet({ rezim_fotiek: 'usporne', skryt_text_upozorneni: true }))
  await pockaj(mama.jadro.nastavenia.oznacUvod('poznamky'))
  await pockaj(mama.jadro.nastavenia.nastavZariadenie('skuska', { farba: 'salvia', pismo: 'vacsie' }))
  await pockaj(mama.jadro.ucet.premenujZariadenie(notebook.jadro.toto.kluce.id, 'Notebook v izbe'))
  await pockaj(mama.jadro.ucet.potvrdOdlozenieKodu())

  // Všetky druhy záznamov, u mňa aj v rodine.
  for (const p of [sukromny(mama), rodinny(mama)]) {
    const zosit = await pockaj(p.poznamky.zosity.pridaj({ nazov: 'Výlety', poradie: 'k', farba: 3 }))
    const stitok = await pockaj(p.poznamky.stitky.pridaj({ nazov: 'leto' }))
    const n = await pockaj(p.poznamky.vytvor({ nazov: 'Čo zbaliť', text: 'stan\nspacák\nbaterka', zosit: zosit.id, stitky: [stitok.id], farba: 2, zdroj: 'rucne' }))
    await pockaj(p.poznamky.uprav(n.id, { pripnuta: true }))
    await pockaj(mama.jadro.prilohy.uloz(new Blob([JPEG], { type: 'image/jpeg' }), new Blob([JPEG.slice(0, 80)], { type: 'image/jpeg' }), { priestor: p.kontext.id, druh: 'poznamka', id: n.id }, { sirka: 4, vyska: 3 }))
    const archiv = await pockaj(p.poznamky.vytvor({ nazov: 'Archivovaná', text: 'stará vec' }))
    await pockaj(p.poznamky.uprav(archiv.id, { archivovana: true }))
    const kos = await pockaj(p.poznamky.vytvor({ nazov: 'V koši', text: 'ešte sa dá vrátiť' }))
    await pockaj(p.poznamky.zmaz(kos.id))
    // Text písaný v editore, nie vložený naraz.
    const pisana = await pockaj(p.poznamky.vytvor({ nazov: 'Písaná' }))
    const o = await pockaj(p.poznamky.otvor(pisana.id))
    pis(o, 'prvá veta')
    pis(o, ' a druhá')
    await pockaj(o.zatvor())

    const l = await pockaj(p.zoznamy.hlavicky.pridaj({ nazov: 'Záhrada', triedenie: 'rucne' }))
    await pockaj(p.zoznamy.pridajPolozky(l.id, [{ nazov: 'hlina', mnozstvo: '2', jednotka: 'bal', poznamka: 'tmavá' }, { nazov: 'črepník' }]))
    const polozky = await pockaj(p.zoznamy.polozky(l.id).pripravene())
    await pockaj(p.zoznamy.odskrtni(l.id, polozky.find((x) => x.nazov === 'črepník')!.id, true))
    await pockaj(p.zoznamy.pridajPolozky(p.zoznamy.predvoleny.hodnota(), [{ nazov: 'mlieko', kategoria: 'mliecne' }, { nazov: 'chlieb' }]))
    await pockaj(p.zoznamy.kategorie.pridaj({ nazov: 'Pre psa', poradie: 'z' }))
    await pockaj(p.zoznamy.obchody.pridaj({ nazov: 'Trh', poradie_kategorii: ['ovocie', 'mliecne'] }))
    await pockaj(p.zoznamy.zapamataj('mlieko', { kategoria: 'mliecne' }))

    const zajtra = new Date(Date.now() + DEN).toISOString().slice(0, 10)
    const nova = (nazov: string): Novy<Pripomienka> => ({ nazov, termin: { datum: zajtra, cas: '18:00', pasmo: 'Europe/Bratislava' }, predstihy: [60, 0], stupnovanie: 'bezne', stav: 'aktivna' })
    const kruzok = await pockaj(p.pripomienky.pridaj({ ...nova('Krúžok'), opakovanie: 'FREQ=WEEKLY;INTERVAL=2;COUNT=9', ciel: { druh: 'poznamka', id: n.id } }))
    await pockaj(p.pripomienky.hotovo(kruzok.id))
    await pockaj(p.pripomienky.prijmi(kruzok.id))
    await pockaj(p.pripomienky.odloz((await pockaj(p.pripomienky.pridaj(nova('Odložená')))).id, Date.now() + 3 * DEN))
    await pockaj(p.pripomienky.hotovo((await pockaj(p.pripomienky.pridaj({ ...nova('Vybavená'), termin: { datum: zajtra, pasmo: 'Europe/Bratislava' } }))).id))
    await pockaj(p.pripomienky.zmaz((await pockaj(p.pripomienky.pridaj(nova('Zmazaná pripomienka')))).id))
    const stk = await pockaj(p.terminy.pridaj({ kategoria: 'stk', nazov: 'STK', do: zajtra, miesto: 'stanica', vziat: 'techničák', preco: 'končí platnosť', opakovat_po_mesiacoch: 24, poznamka_id: n.id }))
    await pockaj(p.terminy.hotovo(stk.id))

    const kolac = await pockaj(p.recepty.vytvor({ nazov: 'Koláč', porcie: 8, jedla_dna: [], stitky: [], zdroj_odkaz: 'https://recepty.example/kolac', suroviny: [{ nazov: 'múky', mnozstvo: '300', jednotka: 'g', skupina: 'Cesto' }, { nazov: 'jabĺk', mnozstvo: '2', mnozstvo_do: '3', poznamka: 'kyslé' }], kroky: [{ text: 'Vypracuj cesto.' }, { text: 'Peč 40 minút.' }] }))
    await pockaj(p.recepty.zmaz((await pockaj(p.recepty.vytvor({ nazov: 'Zmazaný recept', porcie: 4, jedla_dna: [], stitky: [], suroviny: [], kroky: [{ text: 'Uvar.' }] }))).id))
    await pockaj(p.recepty.nastavJedlo('2026-12-31', 'obed', { datum: '2026-12-31', jedlo: 'obed', pre: [], recept: kolac.id, nazov: 'Koláč' }))
    await pockaj(p.recepty.pridelJedlo('2026-12-31', 'obed', mama.jadro.toto.ucet.idClena))
    await pockaj(p.recepty.nastavJedlo('2027-01-05', 'vecera', { datum: '2027-01-05', jedlo: 'vecera', pre: [], poznamka: 'pizza' }))
    await pockaj(p.zoznamy.pridajPolozky(l.id, [{ nazov: 'Múka', mnozstvo: '300', jednotka: 'g', z_receptov: { jednotka: 'g', kolko: { [kolac.id]: '300' } } }], 'recept'))

    const rozpocet = p.rozpocty.rozpocet!
    await pockaj(rozpocet.uprav({ mena: 'CZK', zaciatok_mesiaca: 10 }))
    await pockaj(rozpocet.kategorie.uprav('potraviny', { limit: 400_000 }))
    const chata = await pockaj(rozpocet.kategorie.pridaj({ nazov: 'Chata', druh: 'vydavok' }))
    const nakup = await pockaj(rozpocet.pridajTransakciu({ datum: '2026-12-30', suma: 234_050, druh: 'vydavok', kategoria: 'potraviny', poznamka: 'týždenný nákup', platil: mama.jadro.toto.ucet.idClena }))
    await pockaj(rozpocet.pridajTransakciu({ datum: '2026-12-11', suma: 4_500_000, druh: 'prijem', kategoria: 'mzda' }))
    await pockaj(rozpocet.pridajTransakciu({ datum: '2027-01-03', suma: 9_900, druh: 'vratka', kategoria: chata.id }))
    await pockaj(rozpocet.upravTransakciu(nakup.id, { datum: '2027-01-02' }))
    await pockaj(rozpocet.zmazTransakciu((await pockaj(rozpocet.pridajTransakciu({ datum: '2026-12-12', suma: 100, druh: 'vydavok', poznamka: 'Zmazaný výdavok' }))).id))
    const najom = await pockaj(rozpocet.pravidelne.pridaj({ nazov: 'Nájom', suma: 1_500_000, opakovanie: 'FREQ=MONTHLY;BYMONTHDAY=5', dalsia: '2027-01-05', kategoria: 'byvanie', kroky: [3] }))
    await pockaj(rozpocet.zaplat(najom.id))
    if (p.mojeNapady !== undefined) {
      await pockaj(p.mojeNapady.pridaj({ text: 'Karavan na leto', stav: 'novy', pripomenut: Date.now() + 200 * DEN, prezrety: Date.now() }))
      await pockaj(p.mojeNapady.pridaj({ text: 'Z nápadu je poznámka', stav: 'rozpracovany', poznamka_id: n.id }))
      await pockaj(p.mojeNapady.zmaz((await pockaj(p.mojeNapady.pridaj({ text: 'Zahodený nápad', stav: 'novy' }))).id))
    }
  }
  await pockaj(rodinny(mama).pripomienky.pridel((await pockaj(rodinny(mama).pripomienky.vsetky.pripravene())).find((x) => x.nazov === 'Odložená')!.id, otec.jadro.toto.ucet.idClena))
  await pockaj(rodinny(mama).terminy.pridaj({ kategoria: 'doklad', nazov: 'Pas pre dospelých', do: '2030-01-01' }, { okruh: 'dospeli' }))
  await pockaj(mama.jadro.upozornenia.zaznelo(['vzorka|2027-01-01|0']))
  await pockaj(rodinny(mama).poznamky.vytvor({ nazov: 'Len dospelí', text: 'prekvapenie' }, { okruh: 'dospeli' }))
  await zosynchronizovane(mama, notebook, stratene, otec, dieta, teta, kuchyna)

  // Zmeny v rodine: odobratý člen (nový kľúč okruhu), zablokované zariadenie a nový záchranný kód.
  const epocha = async (): Promise<number> => (await server.sql<{ e: number }>(rodinny(mama).kontext.id, 'SELECT max(epocha) e FROM kluce WHERE okruh = 0'))[0]!.e
  const povodna = await epocha()
  await pockaj(mama.jadro.rodina.odober(teta.jadro.toto.ucet.idClena))
  await pockaj(mama.jadro.ucet.zablokujZariadenie(stratene.jadro.toto.kluce.id))
  await zosynchronizovane(mama, notebook, otec, dieta, kuchyna)
  await kym(async () => (await epocha()) > povodna, 'nový kľúč rodiny')
  const kod = await pockaj(mama.jadro.ucet.novyZachrannyKod())
  await pockaj(rodinny(otec).poznamky.vytvor({ nazov: 'Po výmene kľúča', text: 'od otca' }))
  await pockaj(rodinny(kuchyna).zoznamy.pridajPolozky(rodinny(kuchyna).zoznamy.predvoleny.hodnota(), [{ nazov: 'soľ' }]))
  await zosynchronizovane(mama, notebook, otec, dieta, kuchyna)

  // Odkazy autorovi: jeden vybavený odpoveďou, ktorú si telefón ešte neprevzal, a jeden, ktorý čaká na internet.
  const vyvojar = new Zariadenie('Autor', siet)
  vyvojar.autor = autor
  await ulozZariadenie(vyvojar.uschova, ucetAutora)
  await vyvojar.znova()
  await pockaj(mama.jadro.odkazy.posli({ druh: 'chyba', text: 'Zoznam skočí na začiatok.', udaje: 'Verzia: skúšobná' }))
  await pockaj(vyvojar.jadro.odkazy.autor!.obnov())
  await pockaj(vyvojar.jadro.odkazy.autor!.odpovedz(vyvojar.jadro.odkazy.autor!.zoznam.hodnota()[0]!.id, 'Ďakujem, opravím to.'))
  await zosynchronizovane(vyvojar)

  // Stav, v akom aktualizácia ľudí naozaj zastihne: časť zmien ešte neodišla a časť ešte neprišla. Telefón zmizne
  // uprostred písania, takže server vie, že v ňom niečo ostalo (0008).
  const rozpisana = await pockaj(sukromny(mama).poznamky.vytvor({ nazov: 'Rozpísaná' }))
  await zosynchronizovane(mama, notebook)
  const ohlasene = async (): Promise<number> => siet.ramce.filter((r) => r.kto === mama.meno && r.smer === 'na_server' && typeof r.data !== 'string' && r.data[0] === 13).length
  const pred = await ohlasene()
  const o = await pockaj(sukromny(mama).poznamky.otvor(rozpisana.id))
  await kym(async () => {
    pis(o, 'slovo ')
    await new Promise((s) => setTimeout(s, 400))
    return (await ohlasene()) > pred
  }, 'oznam o neodoslanej zmene')
  mama.vypniSiet()
  await pockaj(o.zatvor())
  await kym(async () => (await zanechane(server, sukromny(mama).kontext.id)) === 1, 'predzvesť na serveri')
  await pockaj(sukromny(mama).poznamky.vytvor({ nazov: 'Neodoslaná', text: 'len v telefóne' }))
  await pockaj(rodinny(mama).zoznamy.pridajPolozky(rodinny(mama).zoznamy.predvoleny.hodnota(), [{ nazov: 'neodoslaný cukor' }]))
  await pockaj(mama.jadro.odkazy.posli({ druh: 'pochvala', text: 'Čaká na internet.' }))
  await pockaj(sukromny(notebook).poznamky.vytvor({ nazov: 'Z notebooku', text: 'telefón ju ešte nemá' }))
  await pockaj(rodinny(otec).zoznamy.pridajPolozky(rodinny(otec).zoznamy.predvoleny.hodnota(), [{ nazov: 'maslo od otca' }]))
  await zosynchronizovane(notebook, otec, dieta, kuchyna)

  const zip = await pockaj(mama.jadro.zaloha.exportuj())
  const cas = siet.hodiny()
  const priestory = [sukromny(mama), rodinny(mama), sukromny(otec), sukromny(dieta), sukromny(vyvojar)].map((p) => p.kontext.id)
  const zariadenia: Record<string, VzorkaZariadenia> = {}
  for (const [meno, z] of Object.entries({ telefon: mama, notebook, otec, dieta, kuchyna, autor: vyvojar })) {
    const vidno = await pohlad(z.jadro)
    await pockaj(z.jadro.zatvor())
    zariadenia[meno] = {
      platforma: z.platforma, vidno, databaza: await vypisDatabazu(z.idb),
      uschova: Object.fromEntries([...z.uschova.obsah].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, h]) => [k, naB64(h)])),
    }
  }
  const zalohy = [...new Set(siet.ramce.flatMap((r) => /\/k\/(z:[^/?]+)/.exec(decodeURIComponent(r.url))?.[1] ?? []))]
  return {
    verzia, cas, kod, autor, zariadenia,
    server: await vypisServer(server, priestory, ['brana', 'odkazy', ...zalohy]),
    uschovaWeb: await vyrobUschovuWeb(),
    export: naB64(new Uint8Array(await zip.arrayBuffer())),
  }
}

/** Koľko zariadení po sebe podľa servera nechalo neodoslané zmeny (0008). */
const zanechane = async (server: SkusobnyServer, priestor: string): Promise<number> =>
  (await server.sql<{ n: number }>(priestor, "SELECT count(*) n FROM meta WHERE k LIKE 'caka:%'"))[0]!.n

/** Kľúč obalu sa v prehliadači vybrať nedá. Pre vzorku ho preto pripravíme sami a tajomstvo zabalí skutočná úschova. */
async function vyrobUschovuWeb(): Promise<Vzorka['uschovaWeb']> {
  const kluc = crypto.getRandomValues(new Uint8Array(32))
  const tajomstvo = crypto.getRandomValues(new Uint8Array(48))
  const idb = new IDBFactory()
  // Prázdnu databázu založí úschova sama pri prvom čítaní.
  await uschovaWeb(idb).nacitaj('nic')
  const k = await importuj(kluc)
  await vObchodeKlucov(idb, (o) => void o.put(k, 'obal-v1'))
  await uschovaWeb(idb).uloz('zariadenie', tajomstvo)
  await vObchodeKlucov(idb, (o) => void o.delete('obal-v1'))
  return { kluc: naB64(kluc), tajomstvo: naB64(tajomstvo), databaza: await vypisDatabazu(idb) }
}
const importuj = (kluc: Uint8Array): Promise<CryptoKey> => crypto.subtle.importKey('raw', Uint8Array.from(kluc), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])

/** Priamy zápis do obchodu `kluce`; zámerne nie cez jadro. */
async function vObchodeKlucov(idb: IDBFactory, f: (o: IDBObjectStore) => void): Promise<void> {
  const db = await new Promise<IDBDatabase>((s, z) => {
    const r = idb.open('poznamkovnik')
    r.onsuccess = () => s(r.result)
    r.onerror = () => z(r.error)
  })
  const t = db.transaction(['kluce'], 'readwrite')
  f(t.objectStore('kluce'))
  await new Promise((s, z) => ((t.oncomplete = s), (t.onabort = z)))
  db.close()
}

// ───────── Overenie ─────────

type Objekt = Record<string, unknown>
const cast = (v: Pohlad, ...cesta: string[]): Objekt => cesta.reduce<Objekt>((o, k) => (o[k] ?? {}) as Objekt, v as Objekt)
const mena = (o: Objekt): string[] => Object.values(o).map((x) => (x as { nazov: string }).nazov)
function podlaNazvu(o: Objekt, nazov: string): Objekt & { readonly id: string } {
  const n = Object.values(o).find((x) => (x as { nazov?: string }).nazov === nazov)
  if (n === undefined) throw new Error(`chýba „${nazov}“, je tu len: ${mena(o).join(', ')}`)
  return n as Objekt & { readonly id: string }
}
const maVsetko = (je: readonly string[], ma: readonly string[], kde: string): void => expect(je, kde).toEqual(expect.arrayContaining([...ma]))

/**
 * Do verzie 0.7.0 mali odkazy autorovi (0005) iný tvar. Ľudia ho nikdy nepoužili, lebo v odkazy.json nebol kľúč, preto sa
 * neprevádza. Takú vzorku otvárame tak, ako mali aplikáciu oni: bez kľúča a bez schránky autora.
 */
const klucVzorky = (v: Vzorka): string => (v.autor.includes('.') ? v.autor : '')

/**
 * Dnešná verzia otvorí vzorku, ukáže všetko, čo bolo vidieť vtedy, dopíše, zosynchronizuje a nič nestratí.
 * Pri čomkoľvek inom vyhodí chybu.
 */
export async function overVzorku(v: Vzorka, novyServer: NovyServer): Promise<void> {
  const autorOdkazov = klucVzorky(v)
  const server = await novyServer({ ODKAZY_KLUC: autorOdkazov })
  // Hodiny ako vtedy: kôš, náhrobky aj odložený účet majú lehoty a vzorka má platiť aj o roky.
  const posun = v.cas + 60_000 - Date.now()
  await server.posunHodiny(posun)
  await obnovServer(server, v.server)
  const siet = new SkutocnaSiet(server.url)
  siet.posunHodiny(posun)
  const z: Record<string, Zariadenie> = {}
  try {
    for (const [meno, x] of Object.entries(v.zariadenia)) {
      const y = (z[meno] = await obnovZariadenie(meno, x, siet, autorOdkazov))
      siet.vypni(meno)
      await y.znova()
      // Bez siete, hneď po otvorení: presne to, čo človek videl pred aktualizáciou.
      expect(rozdiely(bezZrusenychZositov(autorOdkazov === '' ? { ...x.vidno, odLudi: {} } : x.vidno), await pohlad(y.jadro)), `${meno}: čo bolo vidieť pred aktualizáciou`).toEqual([])
    }
    const { telefon, notebook, otec, dieta, kuchyna, autor } = z as Record<'telefon' | 'notebook' | 'otec' | 'dieta' | 'kuchyna' | 'autor', Zariadenie>
    const vRodine = { telefon, notebook, otec, dieta, kuchyna }
    const vsetky = [...Object.values(vRodine), autor]

    // Zmena každého druhu ešte bez siete.
    const stare = v.zariadenia['telefon']!.vidno
    for (const kde of ['sukromny', 'rodina'] as const) {
      const p = kde === 'sukromny' ? sukromny(telefon) : rodinny(telefon)
      const poznamka = (nazov: string): string => podlaNazvu(cast(stare, kde, 'poznamky'), nazov).id
      await pockaj(p.poznamky.uprav(poznamka('Čo zbaliť'), { nazov: 'Čo zbaliť, zmenené' }))
      const o = await pockaj(p.poznamky.otvor(poznamka('Písaná')))
      pis(o, ' a tretia po aktualizácii')
      await pockaj(o.zatvor())
      await pockaj(p.poznamky.obnov(poznamka('V koši')))
      const l = podlaNazvu(cast(stare, kde, 'zoznamy'), 'Záhrada')
      await pockaj(p.zoznamy.odskrtni(l.id, podlaNazvu(l['polozky'] as Objekt, 'hlina').id, true))
      await pockaj(p.poznamky.zosity.uprav(podlaNazvu(cast(stare, kde, 'zosity'), 'Výlety').id, { nazov: 'Výlety a hory' }))
      await pockaj(p.poznamky.vytvor({ nazov: 'Po aktualizácii', text: 'nová' }))
      await pockaj(p.pripomienky.pridaj({ nazov: 'Po aktualizácii', termin: { datum: '2031-05-05', cas: '07:00', pasmo: 'Europe/Bratislava' }, predstihy: [0], stupnovanie: 'vypnute', stav: 'aktivna' }))
      await pockaj(p.terminy.pridaj({ kategoria: 'ek', nazov: 'Po aktualizácii', do: '2031-05-05' }))
      const recept = await pockaj(p.recepty.vytvor({ nazov: 'Po aktualizácii', porcie: 4, jedla_dna: [], stitky: [], suroviny: [{ nazov: 'soľ', jednotka: 'stipka' }], kroky: [] }))
      await pockaj(p.recepty.nastavJedlo('2027-01-06', 'obed', { datum: '2027-01-06', jedlo: 'obed', pre: [], recept: recept.id }))
      if (p.rozpocty.rozpocet !== undefined) await pockaj(p.rozpocty.rozpocet.pridajTransakciu({ datum: '2027-01-06', suma: 1_250, druh: 'vydavok', kategoria: 'potraviny', poznamka: 'Po aktualizácii' }))
    }
    // Notebook príde prvý: v telefóne sú zmeny, ktoré ešte neodišli, a vzorka o tom vie.
    const moj = sukromny(telefon).kontext.id
    const nieco = await zanechane(server, moj)
    notebook.zapniSiet()
    if (nieco > 0) await kym(() => notebook.jadro.synchronizacia.predzvesti.hodnota().some((x) => x.kod === 2 && x.moje), 'predzvesť zo vzorky')
    for (const x of vsetky) x.zapniSiet()
    await zosynchronizovane(...vsetky)
    for (const x of vsetky) await kym(() => x.jadro.synchronizacia.predzvesti.hodnota().length === 0, `${x.meno}: predzvesť po odoslaní`)
    expect(await zanechane(server, moj)).toBe(0)

    // Čo čakalo na odoslanie, dorazilo; čo čakalo na serveri, prišlo; čo sa zmenilo teraz, vidia ostatní.
    const potom: Record<string, Pohlad> = {}
    for (const [m, x] of Object.entries(z)) potom[m] = await pohlad(x.jadro)
    for (const m of ['telefon', 'notebook']) maVsetko(mena(cast(potom[m]!, 'sukromny', 'poznamky')), ['Čo zbaliť, zmenené', 'V koši', 'Archivovaná', 'Písaná', 'Neodoslaná', 'Rozpísaná', 'Z notebooku', 'Po aktualizácii'], m)
    for (const m of Object.keys(vRodine)) {
      const poznamky = cast(potom[m]!, 'rodina', 'poznamky')
      maVsetko(mena(poznamky), ['Čo zbaliť, zmenené', 'V koši', 'Archivovaná', 'Písaná', 'Po výmene kľúča', 'Po aktualizácii'], m)
      expect(mena(poznamky).includes('Len dospelí'), `${m}: okruh dospelých`).toBe(['telefon', 'notebook', 'otec'].includes(m))
      expect(podlaNazvu(poznamky, 'Písaná')['text'], m).toBe('prvá veta a druhá a tretia po aktualizácii')
      podlaNazvu(cast(potom[m]!, 'rodina', 'zosity'), 'Výlety a hory')
      podlaNazvu(cast(potom[m]!, 'rodina', 'pripomienky'), 'Po aktualizácii')
      podlaNazvu(cast(potom[m]!, 'rodina', 'terminy'), 'Po aktualizácii')
      expect((cast(potom[m]!, 'rodina', 'jedalnicek')['2027-01-06|obed'] as Objekt | undefined)?.['recept'], m).toBe(podlaNazvu(cast(potom[m]!, 'rodina', 'recepty'), 'Po aktualizácii').id)
      // Rozpočet rodiny vidia len dospelí; suma je do haliera tá istá a k nej jeden nový zápis.
      const rozpocet = (potom[m]!['rodina'] as Objekt)['rozpocet'] as Objekt | undefined
      expect(rozpocet !== undefined, `${m}: rozpočet`).toBe(['telefon', 'notebook', 'otec'].includes(m))
      if (rozpocet !== undefined) expect(Object.values(rozpocet['transakcie'] as Objekt).filter((t) => (t as Objekt)['poznamka'] === 'Po aktualizácii').map((t) => (t as Objekt)['suma']), m).toEqual([1_250])
      expect((await nazvy(rodinny(z[m]!))).sort(), m).toEqual(['chlieb', 'maslo od otca', 'mlieko', 'neodoslaný cukor', 'soľ'])
      // Čo sa nemenilo, je do posledného poľa rovnaké.
      const orez = (p: unknown): unknown => p && Object.fromEntries(['info', 'predvoleny', 'stitky', 'kategorie', 'obchody', 'pamat', 'pripomienky', 'terminy', 'recepty', 'jedalnicek', 'rozpocet', 'napady'].flatMap((k) => (k in (p as Objekt) ? [[k, (p as Objekt)[k]]] : [])))
      const { vidno } = v.zariadenia[m]!
      expect(rozdiely({ ...vidno, sukromny: orez(vidno['sukromny']), rodina: orez(vidno['rodina']) }, potom[m]), m).toEqual([])
    }

    await overNeznamePolia(telefon, notebook)
    if (autorOdkazov !== '') await overOdkazy(telefon, autor, async (ms) => (siet.posunHodiny(posun + ms), server.posunHodiny(posun + ms)))
    await overZachranu(v, siet)
    await overExport(v, siet)
    await overUschovuWeb(v)
  } finally {
    for (const x of Object.values(z)) if (x.jadro as unknown) await pockaj(x.jadro.zatvor()).catch(() => {})
  }
  await overPoRokoch(v)
}

async function obnovZariadenie(meno: string, x: VzorkaZariadenia, siet: SkutocnaSiet, autor: string): Promise<Zariadenie> {
  const y = new Zariadenie(meno, siet, x.platforma)
  y.autor = autor
  await obnovDatabazu(y.idb, x.databaza)
  for (const [k, h] of Object.entries(x.uschova)) y.uschova.obsah.set(k, zB64(h))
  return y
}

/** S7: novšia verzia pridá pole, kolekciu aj hodnotu výčtu, ktoré táto nepozná; úprava iného poľa ich nechá. */
async function overNeznamePolia(novsia: Zariadenie, stara: Zariadenie): Promise<void> {
  const p = await pockaj(sukromny(novsia).poznamky.vytvor({ nazov: 'Z novšej verzie', text: 'text' }))
  await zosynchronizovane(novsia, stara)
  const { spravca } = novsia.jadro
  const kam = { priestor: p.priestor, dok: p.id, okruh: 0 as const, druh: 'poznamka' }
  await spravca.pouzi(kam, (d) =>
    spravca.zmen(d, 'skuska', (doc) => {
      doc.getMap('hlavicka').set('pole_z_buducnosti', 'hodnota')
      doc.getMap('hlavicka').set('zdroj', 'zdroj_z_buducnosti')
      doc.getMap('kolekcia_z_buducnosti').set('kluc', 1)
    }),
  )
  await zosynchronizovane(novsia, stara)
  await pockaj(sukromny(stara).poznamky.uprav(p.id, { nazov: 'Upravené v staršej', pripnuta: true }))
  await zosynchronizovane(novsia, stara)
  for (const z of [novsia, stara]) {
    const obsah = await z.jadro.spravca.pouzi(kam, (d) => d.doc.toJSON() as { hlavicka: Objekt; kolekcia_z_buducnosti: unknown })
    expect(obsah.hlavicka).toMatchObject({ nazov: 'Upravené v staršej', pole_z_buducnosti: 'hodnota', zdroj: 'zdroj_z_buducnosti' })
    expect(obsah.kolekcia_z_buducnosti).toEqual({ kluc: 1 })
  }
}

/** Odpoveď, ktorú server držal, sa dá otvoriť aj v novej verzii a čakajúci odkaz odíde autorovi. */
async function overOdkazy(clovek: Zariadenie, autor: Zariadenie, posunHodiny: (ms: number) => Promise<void>): Promise<void> {
  const moje = (): readonly MojOdkaz[] => clovek.jadro.odkazy.moje.hodnota()
  await kym(() => moje().every((x) => x.odoslane !== undefined), 'čakajúci odkaz')
  // Na odpovede sa aplikácia pýta raz za deň.
  await posunHodiny(DEN + 3_600_000)
  await kym(async () => {
    clovek.jadro.synchronizacia.teraz()
    return moje().some((x) => x.odpoved?.text === 'Ďakujem, opravím to.')
  }, 'odpoveď autora')
  await pockaj(autor.jadro.odkazy.autor!.obnov())
  expect(autor.jadro.odkazy.autor!.zoznam.hodnota().map((x) => x.text).sort()).toEqual(['Zoznam skočí na začiatok.', 'Čaká na internet.'])
}

async function overZachranu(v: Vzorka, siet: SkutocnaSiet): Promise<void> {
  const n = new Zariadenie('Nový telefón', siet)
  n.prevezmi(await pockaj((await n.zaciatok()).obnovZKodu(v.kod)))
  await zosynchronizovane(n)
  await kym(() => n.jadro.rodina.priestor.hodnota() !== undefined, 'rodina na obnovenom zariadení')
  await zosynchronizovane(n)
  const x = await pohlad(n.jadro)
  maVsetko(mena(cast(x, 'sukromny', 'poznamky')), ['Archivovaná', 'Neodoslaná', 'Z notebooku'], 'záchranný kód')
  maVsetko(mena(cast(x, 'rodina', 'poznamky')), ['Len dospelí', 'Po výmene kľúča'], 'záchranný kód')
  await pockaj(n.jadro.zatvor())
}

async function overExport(v: Vzorka, siet: SkutocnaSiet): Promise<void> {
  const n = new Zariadenie('Dovoz', siet)
  siet.vypni('Dovoz')
  await n.novyUcet()
  const vysledok = await pockaj(n.jadro.zaloha.importuj(new Blob([zB64(v.export)])))
  expect(vysledok.chyby).toEqual([])
  const x = await pohlad(n.jadro)
  const poznamky = cast(x, 'sukromny', 'poznamky')
  maVsetko(mena(poznamky), ['Čo zbaliť', 'Archivovaná', 'Písaná', 'Neodoslaná', 'Po výmene kľúča'], 'dovoz')
  expect(podlaNazvu(poznamky, 'Písaná')['text']).toBe('prvá veta a druhá')
  expect(Object.values(podlaNazvu(poznamky, 'Čo zbaliť')['prilohy'] as object)[0]).toMatchObject({ obsah: { typ: 'image/jpeg', velkost: JPEG.length } })
  podlaNazvu(cast(x, 'sukromny', 'zoznamy'), 'Záhrada')
  await pockaj(n.jadro.zatvor())
}

async function overUschovuWeb(v: Vzorka): Promise<void> {
  const idb = new IDBFactory()
  await obnovDatabazu(idb, v.uschovaWeb.databaza)
  const k = await importuj(zB64(v.uschovaWeb.kluc))
  await vObchodeKlucov(idb, (o) => void o.put(k, 'obal-v1'))
  const h = await uschovaWeb(idb).nacitaj('zariadenie')
  expect(h && naB64(h), 'tajomstvo v úschove prehliadača').toBe(v.uschovaWeb.tajomstvo)
}

/** Kto aplikáciu otvorí až po rokoch a rovno v novej verzii, príde najviac o kôš. */
async function overPoRokoch(v: Vzorka): Promise<void> {
  const siet = new SkutocnaSiet('http://127.0.0.1:9')
  siet.posunHodiny(v.cas + 900 * DEN - Date.now())
  siet.vypni('telefon')
  const y = await obnovZariadenie('telefon', v.zariadenia['telefon']!, siet, klucVzorky(v))
  await y.znova()
  maVsetko(mena(cast(await pohlad(y.jadro), 'sukromny', 'poznamky')), ['Čo zbaliť', 'Archivovaná', 'Písaná', 'Neodoslaná'], 'po rokoch')
  await pockaj(y.jadro.zatvor())
}

// ───────── Súbory ─────────

/** Vzorka sa delí na súbory, aby sa zmestila do stropu veľkosti textu v repozitári. */
export function doSuborov(v: Vzorka): Record<string, string> {
  const { server, zariadenia, ...zaklad } = v
  const von: Record<string, unknown> = { 'zaklad.json': zaklad, 'server.json': server }
  for (const [m, x] of Object.entries(zariadenia)) von[`${m}.json`] = x
  return Object.fromEntries(Object.entries(von).map(([k, h]) => [k, `${JSON.stringify(h, null, 1)}\n`]))
}
export function zoSuborov(s: Readonly<Record<string, string>>): Vzorka {
  const { 'zaklad.json': zaklad, 'server.json': server, ...zariadenia } = Object.fromEntries(Object.entries(s).map(([k, h]) => [k, JSON.parse(h) as unknown]))
  return {
    ...(zaklad as Omit<Vzorka, 'server' | 'zariadenia'>),
    server: server as VypisServera,
    zariadenia: Object.fromEntries(Object.entries(zariadenia).map(([k, h]) => [k.replace('.json', ''), h as VzorkaZariadenia])),
  }
}
