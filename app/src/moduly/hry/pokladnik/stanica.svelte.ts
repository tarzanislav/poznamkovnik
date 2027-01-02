// SPDX-License-Identifier: MPL-2.0
// Pokladničné miesto: automat z balíka predajna a to, čo drží obrazovka (číslo na displeji, váha, čakanie na vedúceho).
// Kláves, dotyk aj čítačka kódov píšu do toho istého poľa, ako v predajni.
import {
  type Dovod, type Hotovost, krok, najmenejKusov, novaPokladnica, type Obal, otvorSmenu, type Pokladnica, type Povel, type Predajna, scitaj,
  type Uzavierka, uzavriSmenu, type Vysledok, zaciatok, type ZadaniePokladne, type Zaznam, zalohaZa, zalohovane, zostava, zostavaHotovost,
} from '@poznamkovnik/predajna'
import type { Pamat } from './pamat'
import type { Pult } from './pult.svelte'
import { zahraj, type ZvukPokladnice } from './zvuky'

export const KLUC_SMENY = 'smena'
const KLUC_ZVUKU = 'zvuk'
/** Kód z čítačky má 13 číslic, číslo tovaru najviac 5. */
const DLZKA_KODU = 13
const NAJDLHSIE_PLU = 5
/** Čítačka pošle číslicu za pár milisekúnd, človek nie. */
const NAJDLHSIE_MEDZI = 35

/** Obvyklý počiatočný stav: dosť drobných na celú smenu, spolu 150 €. */
export const VKLAD: Hotovost = { 2000: 1, 1000: 4, 500: 8, 200: 10, 100: 12, 50: 20, 20: 20, 10: 22, 5: 30, 2: 10, 1: 10 }

const dve = (n: number): string => String(n).padStart(2, '0')
/** Miestny čas; logika ho dostáva ako text. */
export function teraz(d = new Date()): string {
  return `${d.getFullYear()}-${dve(d.getMonth() + 1)}-${dve(d.getDate())}T${dve(d.getHours())}:${dve(d.getMinutes())}:${dve(d.getSeconds())}`
}

const ZVUK_POVELU: Partial<Record<Povel['co'], ZvukPokladnice>> = {
  kod: 'pip', tovar: 'pip', plu: 'pip', obal: 'pip', hotovost: 'zasuvka', vydavok: 'klaves', dokonci: 'tlac', karta: 'terminal', qr: 'terminal', vratenie: 'zasuvka', vklad: 'zasuvka', odvod: 'zasuvka',
}

export class Stanica {
  p = $state.raw<Pokladnica>(novaPokladnica())
  /** Číslice na displeji. */
  vstup = $state('')
  nasobok = $state<number>()
  /** Gramy na váhe. */
  vaha = $state(0)
  vybrany = $state<number>()
  /** Prečo sa to nedalo: dôvod z logiky, alebo hotová veta o zákazníkovi. */
  chyba = $state.raw<{ readonly dovod: Dovod } | { readonly veta: string }>()
  /** Povel, ktorý čaká na kartu vedúceho. */
  cakaVeduci = $state.raw<Povel>()
  zvuk = $state(true)
  uzavierka = $state.raw<Uzavierka>()
  /** Zákazník pri pulte; vo voľnej pokladnici nie je, hrá ho človek. */
  pult = $state.raw<Pult>()
  #zaznam: Zaznam[] = []
  #casovac: ReturnType<typeof setTimeout> | undefined
  #odKedy = 0

  /** Bankovky a mince, ktoré vie vedúci priniesť, keď nie je z čoho vydať. */
  drobne = $state.raw<Hotovost | null>(null)

  /** `kluc`: kde si smenu pamätá; úloha si ju nepamätá, začína sa vždy odznova. */
  constructor(
    readonly o: Predajna,
    private readonly pamat: Pamat,
    private readonly kluc?: string,
  ) {}
  get zaznam(): readonly Zaznam[] {
    return this.#zaznam
  }

  sucet = $derived(scitaj(this.p.nakup))
  ostava = $derived(zostava(this.p.nakup))
  ostavaHotovost = $derived.by(() => zostavaHotovost(this.p.nakup, this.o))

  /** Rozrobená smena prežije zatvorenie aplikácie. Uložené inou verziou sa radšej zahodí, než aby pokladnica zamrzla. */
  async nacitaj(): Promise<void> {
    const [smena, zvuk] = await Promise.all([this.kluc && this.pamat.nacitaj(this.kluc), this.pamat.nacitaj(KLUC_ZVUKU)]).catch(() => [undefined, undefined])
    this.zvuk = zvuk !== false
    const u = smena as { readonly tvar?: number; readonly p?: Pokladnica } | undefined
    if (u?.tvar !== 1 || !u.p) return
    try {
      scitaj(u.p.nakup)
      if (u.p.nakup.polozky.every((x) => x.druh === 'obal' || this.o.tovar.has(x.tovar))) this.p = u.p
    } catch {
      await this.pamat.zmaz(KLUC_SMENY).catch(() => {})
    }
  }
  #uloz(): void {
    const { kluc } = this
    if (!kluc) return
    clearTimeout(this.#casovac)
    this.#casovac = setTimeout(() => void this.pamat.uloz(kluc, { tvar: 1, p: this.p }).catch(() => {}), 300)
  }

  prepniZvuk(): void {
    this.zvuk = !this.zvuk
    if (this.zvuk) zahraj('pip')
    void this.pamat.uloz(KLUC_ZVUKU, this.zvuk).catch(() => {})
  }
  #zahraj(co: ZvukPokladnice | undefined): void {
    if (co && this.zvuk) zahraj(co)
  }
  ohlas(dovod: Dovod): void {
    this.chyba = { dovod }
    this.#zahraj('chyba')
  }
  ohlasVetu(veta: string): void {
    this.chyba = { veta }
    this.#zahraj('chyba')
  }

  #prijmi(v: Vysledok<Pokladnica>): boolean {
    if (!v.ok) {
      this.ohlas(v.dovod)
      return false
    }
    this.p = v.hodnota
    this.chyba = undefined
    this.vstup = ''
    this.nasobok = undefined
    this.#uloz()
    return true
  }

  /** Úloha z čísla začína otvorenou smenou. */
  zacniUlohu(z: ZadaniePokladne): void {
    this.p = zaciatok(z, this.o)
    this.drobne = z.drobne
  }
  pytajDrobne(): void {
    if (this.drobne && this.urob({ co: 'vklad', hotovost: this.drobne })) this.drobne = null
  }
  prihlas(pokladnik: string, kod: string, pociatok: Hotovost): boolean {
    this.#zaznam = []
    this.uzavierka = undefined
    return this.#prijmi(otvorSmenu(this.p, { pokladnik, kod, pociatok }, this.o, teraz()))
  }
  uzavri(napocitane: Hotovost): boolean {
    const v = uzavriSmenu(this.p, napocitane, teraz())
    if (!v.ok) return this.#prijmi(v)
    this.uzavierka = v.hodnota.uzavierka
    return this.#prijmi({ ok: true, hodnota: v.hodnota.pokladnica })
  }

  /** Jeden povel. Čo smie len vedúci, počká na jeho kartu. */
  urob(povel: Povel): boolean {
    const cas = teraz()
    const v = krok(this.p, povel, this.o, cas)
    this.#zaznam.push({ cas, povel, odmietnute: v.ok ? null : v.dovod })
    if (!v.ok && v.dovod === 'treba_veduceho') {
      this.cakaVeduci = povel
      this.#zahraj('chyba')
      return false
    }
    this.cakaVeduci = undefined
    if (!this.#prijmi(v)) return false
    if ('mnozstvo' in povel && this.vaha > 0) this.vaha = 0
    this.pult?.prijate(povel)
    this.#zahraj(ZVUK_POVELU[povel.co] ?? 'klaves')
    if (this.vybrany !== undefined && (this.p.nakup.polozky[this.vybrany - 1]?.storno ?? true)) this.vybrany = undefined
    return true
  }
  veduciPrilozil(): void {
    if (this.cakaVeduci) this.urob({ ...this.cakaVeduci, veduci: true } as Povel)
  }

  // ── displej ──

  /** Po medzisúčte sa píše suma v centoch: 1, 0, 0, 0 je 10,00 €. */
  get piseSumu(): boolean {
    return this.p.stav === 'medzisucet'
  }
  cislica(c: string): void {
    this.chyba = undefined
    if (this.vstup === '') this.#odKedy = performance.now()
    this.vstup = (this.vstup + c).slice(0, this.piseSumu ? 7 : DLZKA_KODU)
    this.#zahraj('klaves')
  }
  uber(): void {
    this.vstup = this.vstup.slice(0, -1)
    this.#zahraj('klaves')
  }
  vymaz(): void {
    this.vstup = ''
    this.nasobok = undefined
    this.chyba = undefined
    this.#zahraj('klaves')
  }
  /** Číslo na displeji; displej sa pritom vymaže. */
  vezmi(): number | undefined {
    const n = this.vstup === '' ? undefined : Number(this.vstup)
    this.vstup = ''
    return n
  }
  krat(): void {
    const n = this.vezmi()
    // Bez označeného riadka platí množstvo pre ďalší tovar, s ním sa zmení riadok.
    if (n === undefined || n < 1 || n > 999) this.ohlas('zle_mnozstvo')
    else if (this.vybrany !== undefined) this.urob({ co: 'mnozstvo', riadok: this.vybrany, ks: n })
    else this.nasobok = n
  }
  /** Zelený kláves alebo Enter: kód, číslo tovaru, alebo ďalší krok. */
  potvrd(): void {
    const { stav } = this.p
    if (stav === 'hotovo') return void this.urob({ co: 'dokonci' })
    if (stav !== 'nakup' || this.vstup === '') return
    if (this.vstup.length <= NAJDLHSIE_PLU) this.tovar(this.o.podlaPlu.get(Number(this.vstup))?.id)
    else this.kod(this.vstup, performance.now() - this.#odKedy > this.vstup.length * NAJDLHSIE_MEDZI)
  }
  /** `rucne`: číslice opísal pokladník, lebo sa kód nedal prečítať. */
  kod(kod: string, rucne = false): void {
    const ks = this.nasobok
    this.urob({ co: 'kod', kod, ...(ks === undefined ? {} : { ks }), ...(rucne ? { rucne } : {}) })
    this.vstup = ''
  }
  tovar(id: string | undefined): void {
    const t = id === undefined ? undefined : this.o.tovar.get(id)
    if (!t) return this.ohlas('neznamy_tovar')
    const mnozstvo = t.predaj === 'vaha' ? this.vaha : (this.nasobok ?? 1)
    this.urob({ co: 'tovar', id: t.id, mnozstvo })
  }

  // ── platba ──

  /** Prijatá hotovosť podľa sumy na displeji. */
  hotovostZDispleja(): boolean {
    const n = this.vezmi()
    if (n === undefined || n === 0) return false
    if (!this.pult) return this.urob({ co: 'hotovost', prijate: najmenejKusov(n) })
    // Čo leží na pulte, treba spočítať; zle napísaná suma by dala zlý výdavok.
    if (this.pult.sediPodane(n)) return this.urob({ co: 'hotovost', prijate: this.pult.podaneBankovky! })
    this.ohlas('zla_suma')
    return false
  }
  /** Zákazník dal presne; najmenej kusov, aké sa dajú. */
  presne = (): Hotovost => najmenejKusov(Math.abs(this.ostavaHotovost))
  /** Obaly, za ktoré sa dnes vracia záloha, s jej výškou. */
  get obaly(): readonly (readonly [Obal, number])[] {
    return zalohovane(this.o).flatMap((b) => {
      const z = zalohaZa(this.o, b)
      return z.ok ? [[b, z.hodnota] as const] : []
    })
  }

  /** Klávesnica počítača a čítačka kódov; `false`: kláves nie je pre pokladnicu. */
  klaves(e: KeyboardEvent): boolean {
    if (e.ctrlKey || e.metaKey || e.altKey) return false
    if (/^\d$/.test(e.key)) this.cislica(e.key)
    else if (e.key === 'Enter') this.potvrd()
    else if (e.key === 'Backspace') this.uber()
    else if (e.key === 'Escape' || e.key === 'Delete') this.vymaz()
    else if (e.key === '*' || e.key.toLowerCase() === 'x') this.krat()
    else return false
    return true
  }
}
