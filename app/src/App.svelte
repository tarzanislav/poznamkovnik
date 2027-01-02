<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import type { Jadro, Rozbeh, StavZariadenia, UdalostJadra } from '@poznamkovnik/jadro'
  import { type Component, flushSync, setContext, tick } from 'svelte'
  import { otvorJadro, UKAZKA, uvodnaObrazovka } from './jadro-zdroj'
  import Navigacia from './kostra/Navigacia.svelte'
  import OknoZapisu from './kostra/OknoZapisu.svelte'
  import { Aktualizacia } from './lib/aktualizacia'
  import { AKTUALIZUJ, type Aktualizovanie, jeSpolocne, kodChyby, nastavJadro, priChybeZapisu, skus } from './lib/app.svelte'
  import { cesta, chod, nacitajStranku, vymen } from './lib/cesta.svelte'
  import { zaznamenajChybu } from './lib/chyby'
  import { pripravujHladanie } from './lib/hladanie'
  import { pismenoSkratky } from './lib/klavesy'
  import { obnovPosuny, ulozMiesto, zahodMiesto } from './lib/miesto'
  import { coRobi, coRobiaIneOkna, naposledyDotyk, ohlasObrazovku, smiePonuknut, strazCinnost } from './lib/pokoj'
  import { presunDoZapisu } from './lib/prvy-zapis'
  import { ulozRozpisane } from './lib/rozpisane'
  import { daSaVratit, nastavPodiel, oznam, vratPosledne, zavriToast } from './lib/toasty.svelte'
  import { start } from './lib/start.svelte'
  import { nacitajVopred } from './lib/vopred'
  import { smieNacitatZnova, strazUloziska, type StrazUloziska } from './lib/ulozisko'
  import { pripojVzhlad, txt, vzhlad } from './lib/vzhlad.svelte'
  import { strateny, zameraj } from './lib/zameraj'
  import { MODULY, najdiModul, obrazovka } from './moduly/register'
  import { platforma } from './platforma'
  import { prijate, prijmi } from './lib/prijate.svelte'
  import Ikona from './prvky/Ikona.svelte'
  import Motiv from './prvky/Motiv.svelte'
  import Obzor from './prvky/Obzor.svelte'
  import Otazka from './prvky/Otazka.svelte'
  import Prazdne from './prvky/Prazdne.svelte'
  import { premietanie } from './lib/premietanie.svelte'
  import Toasty from './prvky/Toasty.svelte'
  import PrveSpustenie from './start/PrveSpustenie.svelte'
  import PrvyZapis from './start/PrvyZapis.svelte'
  import { cestaStranky } from './texty/jazyky'

  let stav = $state.raw<StavZariadenia | { stav: 'otvara' | 'plocha' | 'chyba' | 'zablokovane' | 'novsie_ulozisko' }>({ stav: 'otvara' })
  let zapis = $state(false)
  /** Priestor, ktorý jeho vlastník zmazal na serveri; o miestnych dátach rozhodne človek. */
  let zmazany = $state<string>()
  /** Otvorené okno „Napísať o tom“. */
  let pise = $state(false)
  /** Pri zmene účtu sa obrazovky vytvoria odznova nad novým jadrom. */
  let vydanie = $state(0)

  const modul = $derived(najdiModul(cesta.teraz.modul))
  const casti = $derived(modul.id === cesta.teraz.modul ? cesta.teraz.casti : [])
  const cela = $derived((modul.celaObrazovka?.(casti) ?? false) || premietanie.vonku !== undefined)
  const bezListy = $derived(modul.bezListy?.(casti) ?? false)
  const sTlacidlom = $derived(modul.zapis(casti) && !premietanie.ide)

  $effect(() => {
    document.title = stav.stav === 'pripravene' ? `${modul.nazov(txt())} – ${txt().aplikacia}` : txt().aplikacia
  })
  // Prechod na inú obrazovku na telefóne skryje tlačidlo, na ktorom bol fokus; pokračuje sa od nadpisu novej.
  $effect(() => {
    void cesta.teraz
    void tick().then(() => {
      if (stav.stav !== 'pripravene' || document.querySelector('dialog[open]') || !strateny()) return
      const kam = [...document.querySelectorAll<HTMLElement>('#obsah [data-zaciatok], #obsah h1')].find((p) => p.checkVisibility())
      if (kam) zameraj(kam)
    })
  })

  /** Ďalší pokus o načítanie obrazovky. */
  let pokus = $state(0)
  /**
   * Keď to nepomôže ani druhý raz, okno môže byť o dve verzie pozadu a jeho súbory už nie sú v zariadení ani na serveri
   * (iné okno medzitým dvakrát prešlo na novšiu). Nové načítanie vezme dnešné.
   */
  async function skusObrazovku() {
    if (pokus > 0 && (await ulozRozpisane())) {
      ulozMiesto()
      return location.reload()
    }
    pokus++
  }

  let straz: StrazUloziska | undefined
  let odpojene = $state(false)

  let zrusUdalosti: (() => void) | undefined
  let zrusPripravu: (() => void) | undefined
  let zrusDorucovanie: (() => void) | undefined

  /** Načítava sa hneď, aby naň otvorenie nečakalo. Bez neho sa aplikácia otvorí, len sa do ďalšieho otvorenia neponúkne „Napíš nám“. */
  const klucAutora = __ODKAZY__ ? import('./moduly/odkazy/kluc').then((m) => m.KLUC_AUTORA).catch(() => '') : ''

  async function otvor() {
    zrusUdalosti?.()
    zrusPripravu?.()
    zrusDorucovanie?.()
    straz?.zavri()
    straz = undefined
    nastavJadro(undefined)
    stav = { stav: 'otvara' }
    try {
      const moznosti = {
        server: __SYNC__,
        platforma: platforma.platforma,
        verziaAplikacie: platforma.verzia,
        nazovZariadenia: await platforma.nazovZariadenia(),
        uschova: platforma.uschova,
        autor: await klucAutora,
        ...(platforma.telefon ? { telefon: platforma.telefon.budiky } : {}),
      }
      let novy = await otvorJadro(moznosti)
      // Po obnovení stránky alebo po zatvorení predošlého jadra drží prehliadač zámok ešte zlomok sekundy.
      // Až keď ho niekto drží dlhšie, beží aplikácia naozaj aj inde.
      for (let i = 0; i < 5 && novy.stav === 'uz_otvorene'; i++) {
        await new Promise((s) => setTimeout(s, 200))
        novy = await otvorJadro(moznosti)
      }
      // V prehliadači sa nezačína (0018). Zariadenie sa pustí, aby ho aplikácia z plochy našla voľné, aj keď táto karta ostane otvorená.
      if (novy.stav === 'prazdne' && !import.meta.env.DEV && platforma.instalacia() !== 'netreba') {
        novy.zavri()
        stav = { stav: 'plocha' }
        return
      }
      if (novy.stav === 'prazdne') {
        // Nové zariadenie: najprv sa píše, Prehľadom sa otvorí až nabudúce, keď má čo ukázať.
        start.nastav(true)
        if (['', 'prehlad'].includes(cesta.teraz.modul)) vymen('poznamky')
      }
      if (novy.stav === 'pripravene') await pripravene(novy.jadro)
      // Zvyčajne je zvyšok aplikácie v zariadení a trvá to chvíľku; pri nedokončenom prvom otvorení sa zatiaľ dá písať.
      else if (novy.stav === 'rozbehnute') await pokracuj(novy.rozbeh, 3000)
      else stav = novy
    } catch (chyba) {
      console.error(chyba)
      zaznamenajChybu(chyba)
      stav = { stav: kodChyby(chyba) === 'novsie_ulozisko' ? 'novsie_ulozisko' : 'chyba' }
    }
  }

  /** Účet v zariadení je. Keď sa zvyšok aplikácie nestiahne do `cakaj` ms, človek zatiaľ môže písať. */
  async function pokracuj(rozbeh: Rozbeh, cakaj: number) {
    const stiahnute = await Promise.race([
      rozbeh.pripravZvysok().then(() => true, () => false),
      new Promise<boolean>((s) => setTimeout(() => s(false), cakaj)),
    ])
    if (stiahnute) return pripravene(await rozbeh.dokonci())
    void platforma.chranUlozisko()
    stav = { stav: 'rozbehnute', rozbeh }
  }

  /** Upozornenia na pripomienky; načítajú sa až po otvorení aplikácie, aby ju nezdržali. */
  let Pruh = $state.raw<Component>()
  const nacitajPruh = async () => (Pruh ??= await import('./moduly/pripomienky/nacitaj').then((m) => m.nacitajPruh()))

  /**
   * Upozornenia do zavretej aplikácie. Nečaká sa na pokoj ako pri iných častiach: kto zapíše pripomienku a hneď telefón
   * zamkne, ten ich potrebuje najviac.
   */
  async function pripojDorucovanie(jadro: Jadro) {
    const { plocha } = platforma
    const slova = () => ({ t: txt(), jazyk: vzhlad.teraz.jazyk, hodiny: vzhlad.teraz.hodiny })
    // Čo človek odškrtol na ploche telefónu, má vidieť hneď a zapísať sa to má skôr, než prídu zmeny od ostatných.
    if (plocha) void import('./lib/nakup-na-ploche').then((m) => m.prevezmiOdskrtnute(jadro, plocha, slova(), true)).catch(() => {})
    await new Promise((s) => setTimeout(s, 500))
    const pripoj = await import('./moduly/pripomienky/nacitaj').then((m) => m.nacitajDorucovanie())
    const zobudenie = plocha && (await import('./lib/zobudenie'))
    if (stav.stav !== 'pripravene' || stav.jadro !== jadro) return
    const zrus = [pripoj(jadro), plocha && zobudenie?.drzPlochu(jadro, plocha, slova, () => document.visibilityState === 'hidden')]
    zrusDorucovanie = () => zrus.forEach((f) => f?.())
  }

  /** Úložisko už videla novšia verzia; keď je na serveri, prejde sa na ňu hneď. */
  async function najdiNovsiu() {
    const t = txt().verzia
    const { stav: vysledok } = await platforma.skontrolujVerziu()
    if (vysledok === 'pripravena') return void aktualizuj()
    if (vysledok === 'rucne') return void window.open(__STRANKA__ + cestaStranky(vzhlad.teraz.jazyk))
    oznam(vysledok === 'bez_internetu' ? t.bezInternetu : vysledok === 'najnovsia' ? t.najnovsia : t.nezistene, { ms: 8000 })
  }

  async function pripravene(jadro: Jadro) {
    zrusUdalosti?.()
    zrusUdalosti = jadro.synchronizacia.udalosti(udalost)
    nastavJadro(jadro)
    // Text z prvého zápisu musí byť medzi rozpísanými skôr, než okno Rýchly zápis môže vzniknúť (čaká naň aj text zdieľaný
    // z inej aplikácie); beží popri ostatnej príprave. Keď sa presun nepodarí, text ostane, kde je, a skúsi sa nabudúce.
    const presun = presunDoZapisu(jadro).catch(() => false)
    await pripojVzhlad(jadro).catch(() => {})
    void platforma.chranUlozisko()
    // Bez toho by namiesto poznámok na okamih preblikla hláška o načítavaní; keď sa nepodarí, ponúkne ju znova obrazovka.
    await uvodnaObrazovka().catch(() => {})
    if (await presun) zapis = true
    vydanie++
    stav = { stav: 'pripravene', jadro }
    zrusPripravu?.()
    zrusPripravu = pripravujHladanie(jadro)
    zrusDorucovanie?.()
    void pripojDorucovanie(jadro).catch(() => {})
    void nacitajVopred([nacitajPruh, ...MODULY.filter((m) => !m.predvoleneVypnuty).map((m) => async () => obrazovka(m)), () => import('./moduly/poznamky/editor/Editor.svelte'), () => import('./moduly/pripomienky/nacitaj').then((m) => m.pripravRozpoznanie()), () => import('./kostra/nacitaj').then((m) => m.nacitajCiele()), () => import('./kostra/nacitaj').then((m) => m.nacitajPocuvanie()).then((p) => p())])
    if (!UKAZKA && platforma.platforma === 'web') {
      const nova = await strazUloziska('poznamkovnik').catch(() => undefined)
      if (stav.stav === 'pripravene' && stav.jadro === jadro) {
        straz?.zavri()
        straz = nova
      } else nova?.zavri()
    }
  }

  /** Po návrate z pozadia ešte človek nič nenapísal, preto sa stránka načíta sama; inak rozhodne on. */
  async function overUlozisko(poNavrate = false) {
    if (odpojene || !straz || (await straz.ide()) || odpojene) return
    // Samo len vtedy, keď človek nič nerobí (lib/pokoj.ts); inak sa spýta.
    if (poNavrate && !coRobi(['ukladanie', 'odosielanie']) && (await ulozRozpisane()) && smieNacitatZnova()) {
      ulozMiesto()
      return location.reload()
    }
    odpojene = true
  }
  priChybeZapisu(() => void overUlozisko())
  $effect(() => {
    // Text v editore sa ukladá sám, takže jeho neuloženie by si inak nikto nevšimol.
    const casovac = setInterval(() => document.visibilityState === 'visible' && void overUlozisko(), 15_000)
    return () => clearInterval(casovac)
  })
  function nacitajNeskor() {
    odpojene = false
    straz = undefined
    const t = txt().udalosti
    oznam(t.odpojene, { druh: 'chyba', trvaly: true, akcia: { text: t.nacitatZnova, spusti: nacitajStranku } })
  }

  function udalost(u: UdalostJadra) {
    const t = txt().udalosti
    switch (u.druh) {
      case 'nove_zariadenie':
        return void oznam(t.noveZariadenie(u.zariadenie.nazov), { ms: 8000 })
      case 'novy_clen':
        return void oznam(t.novyClen(u.clen.meno), { ms: 6000 })
      case 'clen_odobrany':
        return void oznam(t.clenOdobrany(u.clen.meno), { ms: 6000 })
      case 'odobrali_ma':
        return void oznam(jeSpolocne() ? txt().rodina.spolocneOdobrane : t.odobraliMa, { trvaly: true, akcia: { text: txt().moduly.rodina, spusti: () => chod('rodina') } })
      case 'obnovene_po_zmazani':
        return void oznam(t.obnovene, { trvaly: true, akcia: { text: txt().zapis.otvorit, spusti: () => chod('poznamky', u.novaKopia) } })
      case 'podozrivy_server':
        return void oznam(t.podozrivyServer, { trvaly: true, druh: 'chyba' })
      case 'priestor_zmazany':
        zmazany = u.priestor
        return
      case 'zablokovane':
        nastavJadro(undefined)
        stav = { stav: 'zablokovane' }
        return
      case 'ucet_zmeneny':
        return void prejdiNaNovyUcet()
    }
  }

  /** Jadro túto udalosť pošle skôr, než sa zatvorí. Kým drží zámok, nové by tvrdilo, že aplikácia beží inde. */
  async function prejdiNaNovyUcet() {
    if (stav.stav === 'pripravene') await stav.jadro.zatvor().catch(() => {})
    await otvor()
    oznam(txt().parovanie.hotovo)
  }

  async function zmazZmazany(jadro: Jadro, priestor: string) {
    // Spoločné zariadenie nemá bez rodiny čo ukázať, preto začne odznova.
    const spolocne = jadro.sukromny === undefined
    const celeZariadenie = spolocne || priestor === jadro.sukromny?.info.hodnota().id
    const hotovo = await skus(async () => {
      await jadro.zmazMiestne(priestor)
      if (spolocne) await jadro.ucet.zmazUcet()
      return true
    })
    if (hotovo && celeZariadenie) void otvor()
  }

  const naTelefone = () => matchMedia('(pointer: coarse)').matches
  /** Čaká na odoslanie nákupný zoznam a server ho teraz vie prijať? */
  function zoznamCaka(jadro: Jadro): boolean {
    if (jadro.synchronizacia.stav.hodnota().stav !== 'synchronizuje') return false
    return jadro.priestory.hodnota().some((p) => {
      const { caka } = jadro.synchronizacia.cerstvost(p.info.hodnota().id).hodnota()
      return caka.length > 0 && p.zoznamy.hlavicky.vsetky.hodnota().some((z) => caka.includes(z.id))
    })
  }

  void otvor()

  let odchody = 0
  $effect(() =>
    platforma.priPozadi((vPozadi) => {
      const odchod = ++odchody
      if (stav.stav === 'rozbehnute' && vPozadi) void ulozRozpisane()
      if (stav.stav !== 'pripravene') return
      const { synchronizacia } = stav.jadro
      if (vPozadi) {
        void ulozRozpisane()
          // Kým sa ukladalo, človek sa mohol vrátiť (telefón stránku uspí aj uprostred ukladania). Uspať spojenie by mu
          // vtedy zastavilo zmeny od ostatných, hoci sa na zoznam pozerá.
          .then(() => (odchod === odchody ? synchronizacia.predPozadim(naTelefone() ? { zavriPo: 0 } : undefined) : synchronizacia.odosli()))
          .catch(() => {})
      } else {
        synchronizacia.teraz()
        void overUlozisko(true)
      }
    }),
  )

  // Na počítači je strata zamerania najčastejšia predzvesť odchodu: čo čaká na spoločnú dávku, ide hneď.
  $effect(() => {
    const odosli = () => {
      if (stav.stav === 'pripravene') stav.jadro.synchronizacia.odosli()
    }
    addEventListener('blur', odosli)
    return () => removeEventListener('blur', odosli)
  })

  // Zoznam, ktorý práve odchádza, by zatvorením okna ostal len tu. Bez internetu sa nepýtame, nič by to nezmenilo.
  $effect(() => {
    const zatvara = (e: BeforeUnloadEvent) => {
      if (stav.stav !== 'pripravene' || naTelefone() || prechadza || !navigator.onLine || !zoznamCaka(stav.jadro)) return
      e.preventDefault()
      oznam(txt().sync.zoznamNeodisiel, { ms: 8000 })
    }
    addEventListener('beforeunload', zatvara)
    return () => removeEventListener('beforeunload', zatvara)
  })

  // ── nová verzia ── kedy sa smie použiť sama a kedy sa len ponúkne, rozhoduje lib/aktualizacia.ts
  $effect(() => ohlasObrazovku(() => {
    if (stav.stav === 'pripravene') return !zapis && !prijate.teraz && !zmazany && modul.pokoj?.(casti) === true
    // Tu sa nič písať nedá a nová verzia môže byť práve oprava.
    return stav.stav === 'plocha' || stav.stav === 'chyba' || stav.stav === 'novsie_ulozisko' || stav.stav === 'uz_otvorene'
  }))
  // Len keď niečo naozaj odchádza. Samotné pripájanie po návrate do telefónu nie je činnosť človeka a nová verzia by sa pre ňu nikdy nepoužila sama.
  $effect(() => strazCinnost(() => {
    if (stav.stav !== 'pripravene') return false
    const s = stav.jadro.synchronizacia.stav.hodnota()
    return s.stav === 'synchronizuje' && s.caka > 0 && 'odosielanie'
  }))

  $effect(() => strazCinnost(() => daSaVratit() && 'vratenie'))

  let ponuka: number | undefined
  /** Koľko z novej verzie sa už stiahlo (0 až 1); `undefined` = nesťahuje sa. */
  let stahovanie = $state<number>()
  let oznamStahovania: number | undefined
  let oznamUkladania: number | undefined
  /** Prechod si vyžiadal človek, preto mu povieme aj to, čo sa práve deje. */
  let rucne = false
  /** Stránka sa obnovuje na novú verziu: všetko je uložené v zariadení, otázka prehliadača „Opustiť stránku?“ by len mýlila. */
  let prechadza = false
  const aktualizacia = new Aktualizacia({
    platforma,
    teraz: () => Date.now(),
    pamat: sessionStorage,
    coRobi,
    smiePonuknut,
    coRobiaIneOkna,
    dotyk: naposledyDotyk,
    ulozMiesto,
    zahodMiesto,
    zmraz(ano) {
      document.getElementById('app')!.inert = prechadza = ano
      if (ano && rucne) oznamUkladania = oznam(txt().verzia.uklada, { trvaly: true })
      else if (oznamUkladania !== undefined) zavriToast(oznamUkladania)
    },
    stahuje(podiel) {
      stahovanie = podiel
      if (podiel === undefined) {
        if (oznamStahovania !== undefined) zavriToast(oznamStahovania)
        oznamStahovania = undefined
      } else if (oznamStahovania === undefined) {
        oznamStahovania = oznam(txt().verzia.stahuje, { trvaly: true, podiel, akcia: { text: txt().spolocne.zrusit, spusti: () => aktualizacia.zrusStahovanie() } })
      } else nastavPodiel(oznamStahovania, podiel)
    },
    nepodarilaSa: chybaVerzie,
    async uloz() {
      if (!(await ulozRozpisane())) return false
      // Jadro zapisuje priebežne; toto počká na posledný zápis a pošle, čo sa stihne. Bez internetu sa nečaká.
      if (stav.stav === 'pripravene') await stav.jadro.synchronizacia.predPozadim()
      return true
    },
    // Uloženie pred prechodom spojenie uspáva. Keď sa prechod nepodaril, človek tu ostal a zmeny od ostatných majú chodiť ďalej.
    ostalaStara() {
      if (stav.stav === 'pripravene') stav.jadro.synchronizacia.teraz()
    },
    ponukni(nova) {
      if (ponuka !== undefined) zavriToast(ponuka)
      const t = txt().verzia
      ponuka = oznam(nova.stiahnut ? t.novaVelkost(Math.ceil(nova.stiahnut / 1_000_000)) : t.nova, {
        trvaly: true,
        akcia: { text: nova.stiahnut ? t.stiahnut : t.obnovit, spusti: () => void aktualizuj() },
      })
    },
  })
  $effect(() => () => aktualizacia.zatvor())

  /** Človek ťukol na „Použiť“ alebo „Stiahnuť“. */
  async function aktualizuj() {
    if (ponuka !== undefined) zavriToast(ponuka)
    rucne = true
    try {
      await aktualizacia.prejdi()
    } catch (chyba) {
      chybaVerzie(chyba)
    } finally {
      rucne = false
    }
  }

  /** Povie, prečo sa nová verzia nepoužila a čo s tým. Stará beží ďalej. */
  function chybaVerzie(chyba: unknown) {
    const t = txt().verzia
    const znova = (text: string) => ({ text, spusti: () => void aktualizuj() })
    switch ((chyba as { kod?: string })?.kod) {
      case 'zrusene':
        return
      case 'io':
        return void oznam(t.prerusene, { trvaly: true, akcia: znova(t.pokracovat) })
      case 'treba_povolenie':
        return void oznam(t.povolenie, { trvaly: true, akcia: znova(t.obnovit) })
      case 'malo_miesta':
        return void oznam(t.maloMiesta, { druh: 'chyba', trvaly: true, akcia: znova(txt().start.skusitZnova) })
      default:
        oznam(t.nepodarilaSa, { druh: 'chyba', ms: 10_000 })
    }
  }
  setContext<Aktualizovanie>(AKTUALIZUJ, {
    pouzi: () => void aktualizuj(),
    najdi: najdiNovsiu,
    stahovanie: () => stahovanie,
    zrus: () => aktualizacia.zrusStahovanie(),
  })

  // Záchranná stránka (public/zachrana.js) sa už neukáže; zoznam sa vráti tam, kde bol pred aktualizáciou.
  $effect(() => {
    if (stav.stav === 'otvara') return
    window.poznamkovnikBezi?.()
    obnovPosuny()
  })

  // Čo poslala iná aplikácia, počká, kým sa táto otvorí; kam to patrí, povie človek (kostra/pridat).
  $effect(() =>
    platforma.priZdielanomTexte?.(({ nazov, text, fotky }) => prijmi({ text: [nazov, text].filter(Boolean).join('\n'), ...(fotky ? { fotky } : {}) })),
  )

  // Klávesnica na telefóne vyskočí, len ak sa pole zaostrí priamo pri ťuknutí.
  const zapisat = () => {
    if (!premietanie.ide) flushSync(() => (zapis = true))
  }

  // Vo Windows aplikácia beží pri hodinách aj so zavretým oknom, kým je otvorený účet.
  if (__WINDOWS__) {
    $effect(() => {
      if (stav.stav !== 'pripravene') return
      const { jadro } = stav
      let zrus: (() => void) | undefined
      let koniec = false
      void import('./moduly/windows/pripoj.svelte').then((m) => m.pripoj(jadro, zapisat)).then((z) => (koniec ? z() : (zrus = z)), () => {})
      return () => ((koniec = true), zrus?.())
    })
  }

  function klaves(e: KeyboardEvent) {
    const ciel = e.target as HTMLElement
    const pise = ciel.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(ciel.tagName)
    if (pise || stav.stav !== 'pripravene') return
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && pismenoSkratky(e) === 'z' && vratPosledne()) e.preventDefault()
    // Samotné písmeno by sa stlačilo omylom a hlasové ovládanie by ním otváralo okná (WCAG 2.1.4).
    else if (e.altKey && !e.ctrlKey && !e.metaKey && pismenoSkratky(e) === 'n' && !document.querySelector('dialog[open]')) {
      e.preventDefault()
      zapisat()
    }
  }
</script>

<svelte:window onkeydown={klaves} />

{#if vzhlad.teraz.farba === 'pastel'}<Motiv />{:else if vzhlad.teraz.farba === 'vychod'}<Obzor />{:else if vzhlad.teraz.farba === 'vychod-kresba'}{#await import('./prvky/Vychod.svelte') then { default: Vychod }}<Vychod />{:catch}{/await}{:else if vzhlad.teraz.farba === 'krajina'}{#await import('./prvky/Krajina.svelte') then { default: Krajina }}<Krajina />{:catch}{/await}{/if}

{#if UKAZKA}<p class="ukazka netlacit" role="note">{txt().spolocne.ukazka}</p>{/if}

{#if stav.stav === 'pripravene'}
  {#key vydanie}
    <a class="preskoc" href="#obsah" onclick={(e) => (e.preventDefault(), document.querySelector<HTMLElement>('#obsah')?.focus())}>{txt().spolocne.preskocit}</a>
    <div class="appka" class:s-ukazkou={UKAZKA} class:cela>
      <main id="obsah" tabindex="-1">
        <!-- Ostáva pripojený: čo svietilo pred premietaním, má po ňom svietiť ďalej. -->
        <div class="pruhy" hidden={premietanie.ide}><Pruh /></div>
        {#if premietanie.vonku}{#await import('./moduly/nastenka/PruhPremietania.svelte') then { default: PruhPremietania }}<PruhPremietania />{/await}{/if}
        {#key modul.id}
          <svelte:boundary onerror={(chyba) => (console.error(chyba), zaznamenajChybu(chyba))}>
            {#key pokus}
              {#await obrazovka(modul)}
                <p class="nacitava tlmene" aria-live="polite">{txt().spolocne.nacitavaSa}…</p>
              {:then Obrazovka}
                <Obrazovka {casti} />
              {:catch}
                <div class="sam"><Prazdne nadpis={txt().spolocne.nepodariloSa}><button class="tl hlavne" onclick={skusObrazovku}>{txt().start.skusitZnova}</button></Prazdne></div>
              {/await}
            {/key}
            {#snippet failed(_chyba, znova)}
              <div class="sam"><Prazdne nadpis={txt().odkazy.obrazovkaSpadla} text={txt().odkazy.obrazovkaSpadlaText}><button class="tl hlavne" onclick={znova}>{txt().start.skusitZnova}</button>{@render oTom()}</Prazdne></div>
            {/snippet}
          </svelte:boundary>
        {/key}
        {#if sTlacidlom}
          <button class="zapisat netlacit" onclick={zapisat}><Ikona meno="pero" velkost={26} />{txt().zapis.tlacidlo}</button>
        {/if}
      </main>
      {#if !cela}<Navigacia {modul} {zapisat} {bezListy} />{/if}
    </div>
    {#if zapis || prijate.teraz}<OknoZapisu pise={zapis} pis={() => (zapis = true)} zavri={() => (zapis = false)} />{/if}
    {#if zmazany}
      {@const { jadro } = stav}
      {@const priestor = zmazany}
      {@const ucet = priestor === jadro.sukromny?.info.hodnota().id}
      <Otazka
        nadpis={ucet ? txt().udalosti.zmazanyUcet : txt().udalosti.zmazanaRodina}
        text={ucet ? txt().udalosti.zmazanyUcetText : jadro.sukromny ? txt().udalosti.zmazanaRodinaText : txt().udalosti.zmazanaRodinaSpolocne}
        tlacidlo={txt().udalosti.zmazatAjTu}
        nie={txt().udalosti.ponechat}
        zavri={() => (zmazany = undefined)}
        ano={() => void zmazZmazany(jadro, priestor)}
      />
    {/if}
  {/key}
{:else if stav.stav === 'prazdne' || stav.stav === 'plocha'}
  <!-- Keď sa jadro neotvorí, účet už v zariadení je; druhý pokus ho otvorí, nezaloží ďalší. -->
  <PrveSpustenie zaciatok={stav.stav === 'prazdne' ? stav.zaciatok : undefined} zPlochy={otvor} hotovo={pripravene} rozbehnute={(r) => pokracuj(r, 600).catch(otvor)} />
{:else if stav.stav === 'rozbehnute'}
  <PrvyZapis rozbeh={stav.rozbeh} hotovo={pripravene} zlyhalo={otvor} />
{:else if stav.stav === 'uz_otvorene'}
  <main class="sam"><Prazdne uroven="h1" nadpis={txt().start.ineOkno} text={txt().start.ineOknoText}><button class="tl hlavne" onclick={otvor}>{txt().start.otvoritTu}</button></Prazdne></main>
{:else if stav.stav === 'zablokovane'}
  <main class="sam"><Prazdne uroven="h1" nadpis={txt().udalosti.zablokovane} text={txt().udalosti.zablokovaneText}><button class="tl" onclick={otvor}>{txt().spolocne.dalej}</button></Prazdne></main>
{:else if stav.stav === 'novsie_ulozisko'}
  <main class="sam"><Prazdne uroven="h1" nadpis={txt().start.novsieNadpis} text={txt().start.novsieText}><button class="tl hlavne" onclick={najdiNovsiu}>{txt().verzia.skontrolovat}</button></Prazdne></main>
{:else if stav.stav === 'chyba'}
  <main class="sam"><Prazdne uroven="h1" nadpis={txt().spolocne.nepodariloSa} text={txt().start.chyba}><button class="tl hlavne" onclick={otvor}>{txt().start.skusitZnova}</button>{#await platforma.predosla?.je() then je}{#if je}<button class="tl" onclick={() => platforma.predosla?.vrat()}>{txt().verzia.predosla}</button>{/if}{/await}{@render oTom()}</Prazdne></main>
{/if}

{#snippet oTom()}
  {#if UKAZKA || __ODKAZY__}<button class="tl tiche" onclick={() => (pise = true)}>{txt().odkazy.napisatOTom}</button>{/if}
{/snippet}
{#if pise}
  {#await import('./moduly/odkazy/OChybe.svelte') then { default: OChybe }}
    <OChybe jadro={stav.stav === 'pripravene' ? stav.jadro : undefined} zavri={() => (pise = false)} />
  {/await}
{/if}

{#if odpojene}
  <Otazka nadpis={txt().udalosti.odpojene} text={txt().udalosti.odpojeneText} tlacidlo={txt().udalosti.nacitatZnova} nie={txt().spolocne.neskor} nebezpecna={false} zavri={nacitajNeskor} ano={nacitajStranku} />
{/if}

<!-- Na tabuli nesmie vyskočiť nič, čo na nástenke nie je (0025). -->
{#if !premietanie.ide}<Toasty />{/if}

<style>
  .appka {
    display: flex;
    flex-direction: column;
    height: var(--vyska, 100dvh);
  }
  .appka.s-ukazkou {
    height: calc(var(--vyska, 100dvh) - 26px);
  }
  main {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    outline: none;
  }
  .pruhy {
    display: contents;
  }
  .pruhy[hidden] {
    display: none;
  }
  .nacitava {
    margin: auto;
    padding: var(--m-5);
  }
  .sam {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    overflow-y: auto;
    height: var(--vyska, 100dvh);
    justify-items: center;
  }
  .sam > :global(*) {
    margin: auto 0;
  }
  .ukazka {
    height: 26px;
    overflow: hidden;
    background: var(--opak);
    color: var(--na-opaku);
    font-size: 0.8125rem;
    font-weight: 620;
    line-height: 26px;
    text-align: center;
  }
  .zapisat {
    position: absolute;
    right: calc(16px + var(--vpravo));
    bottom: 16px;
    z-index: 5;
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 56px;
    padding: 0 22px 0 18px;
    border: 0;
    border-radius: 20px;
    color: var(--na-pere);
    font-size: var(--p-3);
    font-weight: 640;
  }
  .preskoc {
    position: fixed;
    top: 8px;
    left: 8px;
    z-index: 100;
    padding: 12px 18px;
    border-radius: 10px;
    background: var(--pero);
    color: var(--na-pere);
    /* Podľa vlastnej výšky: pri veľkom písme je odkaz vyšší a pevné číslo by ho nechalo ležať na tlačidlách. */
    transform: translateY(calc(-100% - 16px));
  }
  .preskoc:focus {
    transform: none;
  }
  @media (max-width: 899px) {
    :global(:root) {
      --nad-listou: 146px;
    }
    :global(:root:has(.cela)),
    :global(:root:has(nav.bez-listy)) {
      --nad-listou: 76px;
    }
    /* Oznam nesmie zakryť návrhy nad poľom na pridávanie. */
    :global(:root:has(.uzke .navrhy)) {
      --nad-listou: 202px;
    }
    :global([data-klavesnica]) .zapisat {
      display: none;
    }
  }
  @media (min-width: 900px) {
    .appka {
      flex-direction: row-reverse;
    }
    .zapisat {
      display: none;
    }
  }
</style>
