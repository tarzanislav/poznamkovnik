// SPDX-License-Identifier: MPL-2.0
//
// Postupy, ktoré účet zakladajú, pripájajú alebo rozširujú (0003 §5): nový účet, ďalšie zariadenie,
// vstup člena do rodiny, obnova záchranným kódom.

import { type Bajty, bajtyNaText, type IdHex, naB64, rovnakeBajty, textNaBajty, zB64 } from '@poznamkovnik/protokol'
import { Chyba } from '../chyby'
import { objekt, overVelkost, text, textAleboNic } from '../dokumenty/polia'
import { type JadroImpl, kopirujPriestor } from '../jadro'
import type { Prostredie } from '../prostredie'
import type { CieZariadenie, Jadro, Parovanie, Platforma, UcelParovania, Zaciatok } from '../rozhranie'
import { jeMojeOsvedcenie, overKartu, overOsvedcenie, vyrobOsvedcenie } from '../sifrovanie/karta'
import { kluceUctu, noveKluceZariadenia } from '../sifrovanie/kluce'
import { aadUctu, aadVstupu, dekodujQr, novyObsahQr, type ObsahQr, type StranaQr } from '../sifrovanie/parovanie'
import { odpecat, zapecat } from '../sifrovanie/zapecat'
import { USCHOVA } from '../ulozisko/uschova'
import { doJson, type ZaznamKlucenky, zJson } from './klucenka'
import { RelaciaParovania, type RolaParovania, type UlohyParovania } from './relacia'
import type { StavRodiny } from './stav-rodiny'
import { korenZKodu } from './zachrana'
import { type NoveZariadenie, novyUcet, odlozStaryUcet, type TotoZariadenie, ulozZariadenie, upracStaryUcet, zariadenieUctu } from './zariadenie'

interface PripojenaRelacia {
  readonly parovanie: Parovanie
  readonly dokoncene: Promise<Jadro>
}

/** Začiatok, pri ktorom účet už niekde je. */
export type Pripojenie = Omit<Zaciatok, 'novyUcet' | 'rozbehni'>

export class ParovanieUctu {
  readonly #relacie = new Set<Parovanie>()

  constructor(
    readonly p: Prostredie,
    /** Otvorí jadro nad uloženým účtom; databázu a zámok už drží volajúci. */
    readonly otvor: (z: TotoZariadenie | NoveZariadenie) => Promise<JadroImpl>,
  ) {}

  async zrusVsetko(): Promise<void> {
    for (const r of [...this.#relacie]) await r.zrus()
  }

  #relacia(obsah: ObsahQr, strana: StranaQr, rola: RolaParovania, ulohy: UlohyParovania): { readonly parovanie: Parovanie; readonly koniec: Promise<void> } {
    let r: RelaciaParovania | undefined
    const koniec = new Promise<void>((splnene, zlyhalo) => {
      r = new RelaciaParovania(this.p, obsah, strana, rola, ulohy, (chyba) => {
        this.#relacie.delete(r!)
        if (chyba === undefined) splnene()
        else zlyhalo(chyba)
      })
    })
    koniec.catch(() => {})
    this.#relacie.add(r!)
    return { parovanie: r!, koniec }
  }

  /** Účel určuje obrazovka; kód na iný účel alebo cudzí text sa odmietne skôr, než sa čokoľvek pošle (B1). */
  #nacitajQr(t: string, ocakavany: UcelParovania): ObsahQr {
    const q = dekodujQr(t)
    if (q === undefined) throw new Chyba('neplatne', 'Toto nie je kód Poznámkovníka')
    if (q.ucel !== ocakavany) throw new Chyba('neplatne', 'Kód je na iný úkon')
    return q
  }

  // ───────── Odovzdávajúca strana (tu účet je) ─────────

  async ukaz(j: JadroImpl, ucel: UcelParovania): Promise<Parovanie> {
    if (ucel === 'clen') await this.#pripravRodinu(j)
    const q = novyObsahQr(ucel)
    return this.#relacia(q, 'ukazuje', 'odovzdava', this.#odovzdaj(j, ucel, q)).parovanie
  }
  async nasnimaj(j: JadroImpl, t: string, ucel: UcelParovania): Promise<Parovanie> {
    if (ucel === 'clen') await this.#pripravRodinu(j)
    const q = this.#nacitajQr(t, ucel)
    return this.#relacia(q, 'snima', 'odovzdava', this.#odovzdaj(j, ucel, q)).parovanie
  }

  /** Nového člena zapisuje server hneď po potvrdení, preto musí byť spojenie skôr, než sa kód ukáže. */
  async #pripravRodinu(j: JadroImpl): Promise<void> {
    await this.#smiemPridavat(j).sync.spojenie()
  }
  #smiemPridavat(j: JadroImpl): NonNullable<JadroImpl['zlozkaRodiny']> & { readonly stav: StavRodiny } {
    const z = j.zlozkaRodiny
    if (z?.stav === undefined) throw new Chyba('nenajdene', 'Účet nie je v rodine')
    if (z.stav.mojaRola() !== 'hlavny') throw new Chyba('bez_prava', 'Členov pridáva len hlavný účet')
    return z as NonNullable<JadroImpl['zlozkaRodiny']> & { readonly stav: StavRodiny }
  }

  #odovzdaj(j: JadroImpl, ucel: UcelParovania, q: ObsahQr): UlohyParovania {
    return ucel === 'zariadenie' ? this.#odovzdajUcet(j, q) : this.#pridajClena(j, q)
  }

  /** Ďalšie zariadenie môjho účtu (0003 §5.3). */
  #odovzdajUcet(j: JadroImpl, q: ObsahQr): UlohyParovania {
    if (j.toto.spolocne) throw new Chyba('bez_prava', 'Spoločné zariadenie účet neodovzdáva')
    let nove: { readonly podpisPk: Bajty; readonly kxPk: Bajty; readonly platforma: Platforma } | undefined
    return {
      predstavenie: { som: 'stare', meno: j.ucet.profil.hodnota().meno },
      posud: (m) => {
        if (m['som'] !== 'nove') throw new Chyba('neplatne')
        nove = {
          podpisPk: zB64(text(m['zar_podpis_pk']), 32),
          kxPk: zB64(text(m['zar_kx_pk']), 32),
          platforma: platforma(m['platforma']),
        }
        return { popis: text(m['nazov']).slice(0, 100), odovzdava: 'cely_ucet' }
      },
      odovzdaj: async () => {
        const n = nove!
        const { ucet } = j.toto
        const osvedcenie = vyrobOsvedcenie(ucet, n, n.platforma, j.teraz())
        const kod = await this.p.uschova.nacitaj(USCHOVA.zachrannyKod)
        const kluce = j.zlozkaRodiny?.stav?.kluce
        const obsah = {
          koren: naB64(ucet.koren),
          osvedcenie: naB64(osvedcenie),
          ...(kod === undefined ? {} : { kod: naB64(kod) }),
          ...(kluce === undefined ? {} : { rodina: doJson(kluce) }),
        }
        return zapecat(n.kxPk, textNaBajty(JSON.stringify(obsah)), aadUctu(q.schranka, n.podpisPk))
      },
    }
  }

  /** Nový člen rodiny alebo spoločné zariadenie (0003 §5.5). */
  #pridajClena(j: JadroImpl, q: ObsahQr): UlohyParovania {
    const z = this.#smiemPridavat(j)
    const { stav } = z
    let novy: { readonly karta: ReturnType<typeof overKartu>; readonly meno: string; readonly som: 'dospely' | 'dieta' | 'zariadenie' } | undefined
    return {
      predstavenie: { som: 'hlavny', nazov: z.priestor.info.hodnota().nazov, karta_zakladatela: naB64(stav.kluce.kartaZakladatela) },
      posud: (m) => {
        const som = m['som']
        if (som !== 'dospely' && som !== 'dieta' && som !== 'zariadenie') throw new Chyba('neplatne')
        const karta = overKartu(zB64(text(m['karta'])))
        if (karta.id === j.toto.ucet.idClena) throw new Chyba('neplatne', 'To je tento účet')
        novy = { karta, meno: text(m['meno']).slice(0, 100), som }
        return { popis: novy.meno, odovzdava: som === 'dospely' ? 'rodinu_aj_dospelych' : 'rodinu', navrhovanaRola: som }
      },
      odovzdaj: async (volby) => {
        const n = novy!
        const rola = volby.rola ?? n.som
        if ((rola === 'zariadenie') !== (n.som === 'zariadenie')) throw new Chyba('neplatne', 'Spoločné zariadenie nemôže byť osoba')
        // Ak predošlý pokus spadol po zápise do reťaze, člen v nej už je; stačí odovzdať kľúče.
        await j.zmenClenstvo((s) => (s.retaz.clen(n.karta.id) === undefined ? { ukon: 'pridaj', karta: n.karta, rola } : undefined))
        const clen = stav.retaz.clen(n.karta.id)
        if (clen === undefined) throw new Chyba('ine')
        await z.clenovia?.zapis(n.karta.id, { meno: n.meno, farba: (stav.retaz.stav.clenovia.size - 1) % 8 })
        const okruhy = clen.rola === 'hlavny' || clen.rola === 'dospely' ? ([0, 1] as const) : ([0] as const)
        const kluce: ZaznamKlucenky = { ...stav.kluce, hlava: { n: stav.retaz.n, odtlacok: stav.retaz.hlava } }
        return zapecat(n.karta.ucetKxPk, textNaBajty(JSON.stringify(doJson(kluce, okruhy))), aadVstupu(q.schranka, n.karta.identitaPk))
      },
    }
  }

  // ───────── Prijímajúca strana ─────────

  /** Čisté zariadenie. Nový účet sa zakladá bez knižnice dokumentov (otvor.ts). */
  zaciatok(): Pripojenie {
    return {
      ukazQr: async (kto) => this.#pripoj(novyObsahQr(kto.kto === 'moje' ? 'zariadenie' : 'clen'), 'ukazuje', kto, undefined),
      prijmiQr: async (t, ucel, kto) => {
        const q = this.#nacitajQr(t, ucel)
        overKto(ucel, kto)
        return this.#pripoj(q, 'snima', kto, undefined)
      },
      obnovZKodu: async (t) => {
        const { koren, kod } = await korenZKodu(this.p, t)
        const z: NoveZariadenie = { ...zariadenieUctu(koren, this.p.platforma, this.p.teraz()), kod }
        await ulozZariadenie(this.p.uschova, z)
        return (await this.otvor({ ...z, kod: undefined } as unknown as TotoZariadenie)).spusti()
      },
    }
  }

  /** Zariadenie, ktoré už účet má (0003 §5.3, O2). */
  pripojInam(j: JadroImpl): Zaciatok {
    return {
      novyUcet: () => Promise.reject(new Chyba('neplatne', 'Účet v zariadení už je')),
      rozbehni: () => Promise.reject(new Chyba('neplatne', 'Účet v zariadení už je')),
      ukazQr: async (kto) => this.#pripoj(novyObsahQr(kto.kto === 'moje' ? 'zariadenie' : 'clen'), 'ukazuje', kto, j),
      prijmiQr: async (t, ucel, kto) => {
        const q = this.#nacitajQr(t, ucel)
        overKto(ucel, kto)
        return this.#pripoj(q, 'snima', kto, j)
      },
      obnovZKodu: async (t) => {
        const { koren, kod } = await korenZKodu(this.p, t)
        if (rovnakeBajty(koren, j.toto.ucet.koren)) throw new Chyba('neplatne', 'To je tento účet')
        await this.#zmenUcet(j, { ...zariadenieUctu(koren, this.p.platforma, this.p.teraz()), kod }, undefined, false)
        await j.ukonciPoZmeneUctu()
        return j
      },
    }
  }

  #pripoj(q: ObsahQr, strana: StranaQr, kto: CieZariadenie, j: JadroImpl | undefined): PripojenaRelacia {
    overVelkost(kto)
    let vysledok: Jadro | undefined
    let zmenaUctu = false
    const hotovo = (x: Jadro, zmena = false): void => {
      vysledok = x
      zmenaUctu = zmena
    }
    const ulohy = q.ucel === 'zariadenie' ? this.#prijmiUcet(q, j, hotovo) : this.#vstupDoRodiny(q, kto, j, hotovo)
    const { parovanie, koniec } = this.#relacia(q, strana, 'prijima', ulohy)
    // Účet mohol vzniknúť, aj keď potvrdenie druhej strane už neodišlo; platí to, čo je v zariadení.
    const dokoncene = koniec
      .catch((e: unknown) => {
        if (vysledok === undefined) throw e
      })
      .then(async () => {
        // Doterajšie jadro končí až po poslednej správe párovania.
        if (zmenaUctu) await j!.ukonciPoZmeneUctu()
        return vysledok!
      })
    dokoncene.catch(() => {})
    return { parovanie, dokoncene }
  }

  #prijmiUcet(q: ObsahQr, j: JadroImpl | undefined, hotovo: (x: Jadro, zmenaUctu?: boolean) => void): UlohyParovania {
    const kluce = noveKluceZariadenia()
    return {
      predstavenie: {
        som: 'nove',
        zar_podpis_pk: naB64(kluce.podpis.verejny),
        zar_kx_pk: naB64(kluce.kx.verejny),
        nazov: this.p.nazovZariadenia,
        platforma: this.p.platforma,
      },
      posud: (m) => {
        if (m['som'] !== 'stare') throw new Chyba('neplatne')
        return { popis: text(m['meno']).slice(0, 100), ...(j === undefined ? {} : { zluciDoterajsiUcet: true }) }
      },
      prijmi: async (zapecatene, { zlucit }) => {
        const obsah = objekt(JSON.parse(bajtyNaText(odpecat(kluce.kx, zapecatene, aadUctu(q.schranka, kluce.podpis.verejny)))))
        const koren = zB64(text(obsah['koren']), 32)
        const osvedcenie = zB64(text(obsah['osvedcenie']))
        const ucet = kluceUctu(koren)
        if (!jeMojeOsvedcenie(overOsvedcenie(osvedcenie, ucet.identita.verejny), kluce)) throw new Chyba('neplatne')
        if (j !== undefined && rovnakeBajty(koren, j.toto.ucet.koren)) throw new Chyba('neplatne', 'Zariadenie k tomuto účtu už patrí')
        const kod = textAleboNic(obsah['kod'])
        const rodina = obsah['rodina'] === undefined ? undefined : zJson(obsah['rodina'])
        const z: NoveZariadenie = { ...zariadenieUctu(koren, this.p.platforma, this.p.teraz(), kluce, osvedcenie), ...(kod === undefined ? {} : { kod: zB64(kod, 19) }) }
        if (j !== undefined) {
          await this.#zmenUcet(j, z, rodina, zlucit)
          hotovo(j, true)
          return
        }
        await ulozZariadenie(this.p.uschova, z, rodina)
        // Kód je už zapísaný v dokumente účtu; toto zariadenie ho len dostalo do úschovy.
        hotovo((await this.otvor({ ...z, kod: undefined } as unknown as TotoZariadenie)).spusti())
      },
    }
  }

  /**
   * Prechod na iný účet. Poradie znesie pád v každom bode: kópia vznikne v novom priestore, potom sa
   * jedným zápisom do úschovy zmení účet. Údaje starého účtu ostávajú v zariadení 30 dní (0003 §5.3).
   */
  async #zmenUcet(j: JadroImpl, z: NoveZariadenie, rodina: ZaznamKlucenky | undefined, zlucit: boolean): Promise<void> {
    if (j.zlozkaRodiny !== undefined) throw new Chyba('bez_prava', 'Najprv treba odísť z rodiny')
    // Zvyšok po predošlom nedokončenom pokuse; inak by sa poznámky skopírovali dvakrát.
    await j.zahodPriestor(z.ucet.sukromny.id)
    if (zlucit) {
      const ciel = j.docasnyPriestor(z.ucet)
      await kopirujPriestor(j.zlozkaSukromneho!.priestor, ciel, 0)
      await j.spravca.vyprazdni()
    }
    // Odložený môže byť len jeden účet; ku skoršiemu by už nebol kľúč, preto ide preč aj s poznámkami.
    // Po páde uprostred predošlého pokusu to môže byť aj doterajší účet; ten sa, prirodzene, nemaže.
    const nechat = [z.ucet.sukromny.id, j.toto.ucet.sukromny.id]
    await upracStaryUcet(this.p.uschova, this.p.teraz(), async (id) => (nechat.includes(id) ? undefined : j.zahodPriestor(id)), true)
    await odlozStaryUcet(this.p.uschova, j.toto.ucet.koren, this.p.teraz())
    await ulozZariadenie(this.p.uschova, z, rodina)
  }

  #vstupDoRodiny(q: ObsahQr, kto: CieZariadenie, j: JadroImpl | undefined, hotovo: (x: Jadro) => void): UlohyParovania {
    if (kto.kto === 'moje') throw new Chyba('neplatne')
    if (kto.kto === 'spolocne' && j !== undefined) throw new Chyba('neplatne', 'Zariadenie s účtom nemôže byť spoločné')
    const z = j?.toto ?? novyUcet(this.p.platforma, this.p.teraz(), kto.kto === 'spolocne')
    const meno = kto.kto === 'spolocne' ? kto.nazov : kto.meno
    let kartaZakladatela: Bajty | undefined
    return {
      predstavenie: { som: kto.kto === 'spolocne' ? 'zariadenie' : kto.rola, karta: naB64(z.karta), meno },
      posud: (m) => {
        if (m['som'] !== 'hlavny') throw new Chyba('neplatne')
        kartaZakladatela = zB64(text(m['karta_zakladatela']))
        overKartu(kartaZakladatela)
        return { popis: text(m['nazov']).slice(0, 100) }
      },
      prijmi: async (zapecatene) => {
        const rodina = zJson(JSON.parse(bajtyNaText(odpecat(z.ucet.kx, zapecatene, aadVstupu(q.schranka, z.ucet.identita.verejny)))))
        // Zakladateľ je ten, koho karta vstúpila do kontrolného kódu.
        if (!rovnakeBajty(rodina.kartaZakladatela, kartaZakladatela!) || rodina.okruhy[0] === undefined) throw new Chyba('neplatne')
        if (j !== undefined) {
          await j.vstupDoRodiny(rodina, meno)
          hotovo(j)
          return
        }
        await ulozZariadenie(this.p.uschova, z, rodina)
        const nove = await this.otvor(z)
        await nove.nastavMeno(meno)
        hotovo(nove.spusti())
      },
    }
  }
}

function overKto(ucel: UcelParovania, kto: CieZariadenie): void {
  if ((ucel === 'zariadenie') !== (kto.kto === 'moje')) throw new Chyba('neplatne', 'Kód je na iný úkon')
}

const platforma = (h: unknown): Platforma => (h === 'windows' || h === 'android' ? h : 'web')

