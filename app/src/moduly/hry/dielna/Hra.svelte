<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Dielňa. Fyzika je v logika.ts, skladanie v stroj.ts, levely v levely.ts a kreslenie v kresli.ts; tu je čas, ťahanie,
     klávesnica, zvuky a to, čo si hra pamätá. -->
<script lang="ts">
  import { onMount, tick, untrack } from 'svelte'
  import { vzhlad } from '../../../lib/vzhlad.svelte'
  import { zameraj } from '../../../lib/zameraj'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety, vybuch } from '../iskry'
  import Nastroj from '../Nastroj.svelte'
  import { animuj, malyPohyb } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import { uklad } from '../ulozene'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { nakresliIkonu } from './ikona'
  import { kresliSuciastku, nakresliDianie, nakresliStenu, Ozivenie, POHLAD, POKOJ, RAM, rucka } from './kresli'
  import { LEVELY, policka, VOLNA, VSETKO } from './levely'
  import { DRUHY, type Druh, KOSIK, KROK, krok, LOPTA_R, novySvet, type Scena, SIRKA, STOL, type Suciastka, type Svet, TVARY } from './logika'
  import Mapa from './Mapa.svelte'
  import { nacitajObrazkyDielne, type Obrazky } from './obrazky'
  import { Sprajty } from './sprajty'
  import { najblizsie, ostava, otocena, overStroj, pomoc, srovnaj, ZACIATOK, zmestiSa } from './stroj'

  type Kde = 'mapa' | 'volna' | number
  interface StavDielne {
    readonly kde: Kde
    /** Rozostavané stroje podľa levelu; `volna` je voľná dielňa. */
    readonly stroje: Readonly<Record<string, readonly Suciastka[]>>
    readonly lopta?: readonly [number, number]
    readonly kosik?: readonly [number, number]
  }
  let { stol }: { stol: Stol<StavDielne> } = $props()

  const t = $derived(htxt().dielna)
  const pokoj = malyPohyb()
  /** Hotové levely: index → najmenej použitých súčiastok. Ostávajú aj po „Nová hra“, preto majú vlastné nastavenie. */
  let hotove = $state.raw<Readonly<Record<string, number>>>({})
  const postup = uklad('m17.dielna.postup', (x) => {
    if (typeof x !== 'object' || x === null) return
    const stare = Object.entries(x as Record<string, number>).filter(([i, n]) => LEVELY[Number(i)] && Number.isFinite(n))
    hotove = { ...hotove, ...Object.fromEntries(stare.map(([i, n]) => [i, Math.min(n, hotove[i] ?? n)])) }
  })

  let kde = $state<Kde>('mapa')
  let pripravene = $state(false)
  let stroje: Record<string, readonly Suciastka[]> = {}
  let stroj = $state.raw<readonly Suciastka[]>([])
  let volna = $state.raw<Scena>(VOLNA)
  let vybrana = $state.raw<Suciastka>()
  let duch = $state.raw<Suciastka>()
  let ide = $state(false)
  let vyhra = $state.raw<{ readonly menej: boolean }>()
  let sprava = $state('')
  let obrazky = $state.raw<Obrazky>(new Map())
  let pozadie: HTMLImageElement | undefined

  const level = $derived(typeof kde === 'number' ? LEVELY[kde] : undefined)
  const scena = $derived(level?.scena ?? volna)
  const zasoba = $derived(level ? policka(level) : VSETKO)
  const druhy = $derived(DRUHY.filter((d) => zasoba[d]))
  const rada = $derived(level?.novy ? t.rady[level.novy] : level ? '' : t.volnaVeta)

  let cela: HTMLElement
  let sirka = $state(0)
  let vyska = $state(0)
  let miesto = $state<HTMLElement>()
  let platno = $state<HTMLCanvasElement>()
  let podklad = $state<HTMLCanvasElement>()
  let nesene: HTMLCanvasElement
  let plocha = $state<HTMLElement>()
  let k: CanvasRenderingContext2D
  let mierka = 1
  let sprajty: Sprajty | undefined
  let noc = false

  let svet: Svet = novySvet(VOLNA, [])
  let drzane: readonly number[] = []
  let ozivenie = new Ozivenie()
  let zvysok = 0
  let snimka = 0
  let naposledy = 0
  let hodiny = 0
  let treba = true
  let odmlka = 0
  /** Loptička sa zastavila inde, stroj sa o chvíľu vráti. */
  let neslo = $state(false)
  let klopol = 0
  /** Keď zariadenie nestíha 60 snímok, uberie sa ostrosť a prach; fyzika beží stále rovnako. */
  let jakost = 2
  let priemer = 16

  /** Svet pred spustením: to, čo je na stene, v pokoji. */
  function obnov() {
    svet = novySvet(scena, tah?.nova ? stroj.filter((s) => s !== tah!.povodna) : stroj)
    ozivenie = new Ozivenie()
    zvysok = 0
    // Klieštik dostane len to, čo by hneď spadlo, nie to, čo leží na poličke alebo na dvierkach.
    const skuska = novySvet(scena, stroj)
    const y = skuska.telesa.map((x) => x.y)
    for (let i = 0; i < 30; i++) krok(skuska)
    drzane = skuska.telesa.flatMap((x, i) => (x.druh !== 'balonik' && x.y > y[i]! + 0.6 ? [i] : []))
    treba = true
  }

  function zmer() {
    if (!miesto || !platno || !podklad) return
    const { width, height } = miesto.getBoundingClientRect()
    if (width < 60 || height < 60) return
    const m = Math.min(width / POHLAD.sirka, height / POHLAD.vyska)
    const [w, h] = [m * POHLAD.sirka, m * POHLAD.vyska]
    const jemne = Math.min(3, devicePixelRatio || 1)
    const ostrost = Math.min(jemne, Math.sqrt(2_200_000 / (w * h))) * [0.5, 0.72, 1][jakost]!
    k = platno.getContext('2d')!
    for (const [p, bodov] of [[platno, ostrost], [podklad, jemne]] as const) {
      p.width = Math.round(w * bodov)
      p.height = Math.round(h * bodov)
    }
    plocha!.style.width = `${w}px`
    plocha!.style.height = `${h}px`
    mierka = m * ostrost
    noc = document.documentElement.dataset.rezim === 'noc'
    sprajty = new Sprajty(mierka, obrazky)
    nakresliStenu(podklad, scena, typeof kde === 'number' ? kde : 100, m * jemne, noc, pozadie)
    kresli()
  }

  function kresli() {
    if (!sprajty || kde === 'mapa') return
    treba = false
    nakresliDianie(k, sprajty, mierka, {
      scena, svet, alfa: ide ? zvysok / KROK : 0, bezi: ide, ozivenie, vybrana: tah?.nova ? undefined : vybrana, duch, pristatie: tah?.pristatie,
      hodiny, noc, jakost, pokoj, drzane,
    })
  }

  function bez(teraz: number) {
    snimka = requestAnimationFrame(bez)
    const dt = Math.min(0.05, (teraz - naposledy) / 1000)
    if (ide) priemer += (Math.min(100, teraz - naposledy) - priemer) * 0.02
    naposledy = teraz
    hodiny += dt
    if (!ide) {
      if (treba || (duch && !pokoj)) kresli()
      return
    }
    if (!stol.bezi) return
    if (priemer > 27 && jakost > 0 && document.visibilityState === 'visible') {
      jakost--
      priemer = 16
      zmer()
    }
    zvysok += dt
    while (zvysok >= KROK) {
      zvysok -= KROK
      krok(svet)
      if (svet.udalosti.length > 0) {
        ozivenie.udalosti(svet, !pokoj && jakost > 0)
        for (const e of svet.udalosti) ozvi(e)
        svet.udalosti.length = 0
      }
      if (svet.krokov % 4 === 0) ozivenie.zi(KROK * 4, svet.telesa[0]!)
      if (svet.stav === 'hotovo' && !vyhra) vyhraj()
    }
    kresli()
    if (!level || vyhra) return
    if (svet.stav === 'ticho' || svet.krokov > 30 / KROK) {
      if (odmlka === 0) {
        sprava = t.skoro
        neslo = true
      }
      odmlka += dt
      if (odmlka > 1.1) zastav()
    }
  }

  function bodNaObrazovke(x: number, y: number): [number, number] {
    const o = platno!.getBoundingClientRect()
    return [o.left + ((x + RAM) / POHLAD.sirka) * o.width, o.top + ((y + RAM) / POHLAD.vyska) * o.height]
  }

  function ozvi({ co, x, y, sila }: Svet['udalosti'][number]) {
    if (co === 'kosik') {
      zahraj('hviezda')
      vybuch(...bodNaObrazovke(x, scena.kosik[1] - KOSIK.v), { pocet: 22, sila: 240, velkost: 4 })
    } else if (co === 'pruzina') zahraj('bod', 5)
    else if (co === 'trampolina') zahraj('bod', Math.round(sila * 4))
    else if (co === 'tlacidlo') {
      zahrajSilno('pomoc', 15)
      vybuch(...bodNaObrazovke(x, y), { pocet: 10, sila: 120, velkost: 2.5 })
    } else {
      // Drobné nárazy by splynuli do hluku; ozve sa najviac jeden za 60 ms.
      if (hodiny - klopol < 0.06 || (co === 'naraz' && sila < 0.2)) return
      klopol = hodiny
      zahraj(co === 'domino' || sila < 0.5 ? 'vyber' : 'poloz')
    }
  }

  function vyhraj() {
    vyhra = { menej: false }
    zahrajSilno('vyhra', [30, 60, 30, 60, 60])
    konfety()
    if (!level || typeof kde !== 'number') return
    vyhra = { menej: stroj.length < level.riesenie.length }
    hotove = { ...hotove, [kde]: Math.min(stroj.length, hotove[kde] ?? 99) }
    void postup.uloz(() => hotove)
  }

  function pusti() {
    vybrana = undefined
    duch = undefined
    sprava = ''
    tah = undefined
    obnov()
    odmlka = 0
    neslo = false
    vyhra = undefined
    ide = true
    priemer = 16
    zahraj('otoc')
  }
  function zastav() {
    ide = false
    vyhra = undefined
    obnov()
    zahraj('spat')
  }

  // ─────────── mapa a ukladanie ───────────

  $effect(() => stol.vyssie(kde === 'mapa' ? undefined : () => otvor('mapa')))
  const uloz = () => stol.uloz({ kde, stroje: kde === 'mapa' ? stroje : { ...stroje, [kde]: stroj }, lopta: volna.lopta, kosik: volna.kosik })

  async function otvor(kam: Kde) {
    if (kde !== 'mapa') stroje = { ...stroje, [kde]: stroj }
    ide = false
    vyhra = undefined
    vybrana = undefined
    duch = undefined
    sprava = ''
    kde = kam
    stroj = kam === 'mapa' ? [] : overStroj(scena, zasoba, stroje[kam])
    uloz()
    if (kam === 'mapa') return
    zahraj('vyber')
    // Spomalenie mohlo byť len chvíľkové, nový level dostane o stupeň viac.
    jakost = Math.min(2, jakost + 1)
    priemer = 16
    obnov()
    await tick()
    zmer()
    zameraj(cela)
  }

  onMount(() => {
    const { ulozene: u } = stol
    let zije = true
    const par = (x: unknown): x is [number, number] => Array.isArray(x) && x.length === 2 && x.every(Number.isFinite) && x[0] > 4 && x[0] < 96 && x[1] > 4 && x[1] <= STOL
    if (typeof u === 'object' && u !== null) {
      if (typeof u.stroje === 'object' && u.stroje !== null) stroje = { ...u.stroje }
      volna = { lopta: par(u.lopta) ? u.lopta : VOLNA.lopta, kosik: par(u.kosik) ? u.kosik : VOLNA.kosik }
    }
    void Promise.all([nacitajObrazkyDielne(), postup.nacitaj()]).then(([o]) => {
      if (!zije) return
      obrazky = o.sprajty
      pozadie = o.pozadie
      pripravene = true
      const kam = u?.kde
      if (kam === 'volna' || (typeof kam === 'number' && LEVELY[kam] && (kam === 0 || kam in hotove || kam - 1 in hotove))) void otvor(kam)
    })
    naposledy = performance.now()
    snimka = requestAnimationFrame(bez)
    return () => {
      zije = false
      cancelAnimationFrame(snimka)
    }
  })
  $effect(() => {
    if (!miesto) return
    const strazca = new ResizeObserver(zmer)
    strazca.observe(miesto)
    return () => strazca.disconnect()
  })
  // Deň a noc majú inú stenu.
  $effect(() => {
    void vzhlad.teraz
    untrack(zmer)
  })

  // ─────────── skladanie ───────────

  function zmen(novy: readonly Suciastka[], oznac?: Suciastka) {
    stroj = novy
    vybrana = oznac
    if (duch && level && !pomoc([duch], novy)) duch = undefined
    obnov()
    uloz()
  }
  const okrem = (s: Suciastka | undefined) => stroj.filter((x) => x !== s)
  const opis = (s: Suciastka) => t.polozene(t.suciastky[s.druh], s.uhol)

  function poloz(s: Suciastka, povodna?: Suciastka): boolean {
    const ostatne = okrem(povodna)
    // Pri pomoci stačí trafiť približne, súčiastka sadne presne aj s otočením.
    const blizko = duch && duch.druh === s.druh && Math.abs(duch.x - s.x) < 9 && Math.abs(duch.y - s.y) < 9 && zmestiSa(scena, ostatne, duch)
    const nova = blizko ? { ...duch! } : najblizsie(scena, ostatne, s)
    if (!nova) {
      zahraj('zle')
      sprava = t.nezmesti
      return false
    }
    zmen([...ostatne, nova], nova)
    sprava = opis(nova)
    zahraj('poloz')
    return true
  }
  function otoc(s: Suciastka | undefined, smer: 1 | -1 = 1) {
    if (!s) return
    const ostatne = okrem(s)
    const nova = otocena(scena, ostatne, s, smer)
    if (!nova) return TVARY[s.druh].po === 0 ? undefined : zahraj('zle')
    zmen([...ostatne, nova], nova)
    sprava = opis(nova)
    zahraj('vyber')
  }
  function vrat(s: Suciastka) {
    zmen(okrem(s))
    sprava = t.vratene(t.suciastky[s.druh])
    zahraj('spat')
  }
  /** Ťuknutie na poličku alebo Enter: súčiastka si nájde voľné miesto blízko stredu. */
  function vyloz(druh: Druh) {
    if (ide || ostava(zasoba, stroj, druh) <= 0) return
    const nova = duch?.druh === druh ? duch : najblizsie(scena, stroj, { druh, x: 50, y: druh === 'balonik' ? 90 : 62, uhol: ZACIATOK[druh] }, 44)
    if (nova) poloz(nova)
  }
  function poradz() {
    if (!level || ide) return
    vybrana = undefined
    duch = pomoc(level.riesenie, stroj)
    sprava = duch ? t.suciastky[duch.druh] : t.sedi
    zahraj('pomoc')
    treba = true
  }

  // ─────────── ťahanie ───────────

  interface Tah {
    readonly id: number
    readonly povodna: Suciastka | undefined
    readonly druh: Druh
    readonly uhol: number
    /** Kde je stred súčiastky oproti prstu, v jednotkách steny. */
    readonly dx: number
    readonly dy: number
    readonly x0: number
    readonly y0: number
    /** Už sa naozaj ťahá, nie je to ťuknutie. */
    readonly nova: boolean
    readonly pristatie?: Suciastka | undefined
  }
  let tah = $state.raw<Tah>()
  let otaca: { readonly id: number; readonly s: Suciastka } | undefined
  let nesie: { readonly id: number; readonly co: 'lopta' | 'kosik'; readonly dx: number; readonly dy: number } | undefined

  function naStene(e: PointerEvent): [number, number] {
    const o = platno!.getBoundingClientRect()
    return [((e.clientX - o.left) / o.width) * POHLAD.sirka - RAM, ((e.clientY - o.top) / o.height) * POHLAD.vyska - RAM]
  }
  /** Koľko jednotiek steny má `bodov` bodov displeja. */
  const jednotiek = (bodov: number) => (bodov / platno!.getBoundingClientRect().width) * POHLAD.sirka

  function zPolicky(e: PointerEvent, druh: Druh) {
    if (e.button !== 0 || ide || tah || ostava(zasoba, stroj, druh) <= 0) return
    // Prst by súčiastku zakryl, preto letí kúsok nad ním.
    tah = { id: e.pointerId, povodna: undefined, druh, uhol: ZACIATOK[druh], dx: 0, dy: e.pointerType === 'mouse' ? 0 : -jednotiek(38), x0: e.clientX, y0: e.clientY, nova: false }
  }

  function chyt(e: PointerEvent) {
    if (e.button !== 0 || ide || tah) return
    const [x, y] = naStene(e)
    const okolo = e.pointerType === 'mouse' ? 1 : jednotiek(13)
    const r = vybrana && rucka(vybrana)
    if (r && Math.hypot(x - r[0], y - r[1]) < Math.max(4, jednotiek(24))) {
      otaca = { id: e.pointerId, s: vybrana! }
      return
    }
    const trafene = (s: Suciastka, navyse: number) => {
      const { hw, hh, po } = TVARY[s.druh]
      const u = po === 180 ? 0 : (s.uhol * Math.PI) / 180
      const [dx, dy] = [x - s.x, y - s.y]
      return Math.max(Math.abs(dx * Math.cos(u) + dy * Math.sin(u)) - hw, Math.abs(dy * Math.cos(u) - dx * Math.sin(u)) - hh) <= navyse
    }
    const s = stroj.findLast((p) => trafene(p, 0)) ?? stroj.findLast((p) => trafene(p, okolo))
    if (s) {
      tah = { id: e.pointerId, povodna: s, druh: s.druh, uhol: s.uhol, dx: s.x - x, dy: s.y - y, x0: e.clientX, y0: e.clientY, nova: false }
      return
    }
    vybrana = undefined
    treba = true
    if (level) return
    const [l, kos] = [volna.lopta, volna.kosik]
    if (Math.hypot(x - l[0], y - l[1]) < LOPTA_R + okolo + 1) nesie = { id: e.pointerId, co: 'lopta', dx: l[0] - x, dy: l[1] - y }
    else if (Math.abs(x - kos[0]) < KOSIK.hw + okolo && Math.abs(y - kos[1] + KOSIK.v / 2) < KOSIK.v / 2 + okolo) nesie = { id: e.pointerId, co: 'kosik', dx: kos[0] - x, dy: kos[1] - y }
  }

  function pohni(e: PointerEvent) {
    if (otaca?.id === e.pointerId) {
      const { s } = otaca
      const [x, y] = naStene(e)
      const { hw, hh } = TVARY[s.druh]
      const r = rucka(s)!
      const u0 = Math.atan2(r[1] - s.y, r[0] - s.x) - (s.uhol * Math.PI) / 180
      const uhol = srovnaj(s.druh, ((Math.atan2(y - s.y, x - s.x) - u0) * 180) / Math.PI)
      const nova = { ...s, uhol }
      if (uhol === s.uhol || Math.hypot(x - s.x, y - s.y) < Math.min(hw, hh) + 1 || !zmestiSa(scena, okrem(s), nova)) return
      zmen([...okrem(s), nova], nova)
      otaca = { id: e.pointerId, s: nova }
      sprava = opis(nova)
      zahraj('vyber')
      return
    }
    if (nesie?.id === e.pointerId) {
      const [x, y] = naStene(e)
      const { co } = nesie
      const okraj = co === 'lopta' ? LOPTA_R + 1 : KOSIK.hw + KOSIK.stena
      const kam: [number, number] = [Math.round(Math.max(okraj, Math.min(SIRKA - okraj, x + nesie.dx))), Math.round(Math.max(co === 'lopta' ? LOPTA_R + 3 : KOSIK.v + 6, Math.min(co === 'lopta' ? STOL - LOPTA_R : STOL, y + nesie.dy)))]
      const nova = { ...volna, [co]: kam }
      // Loptička ani košík sa nedajú položiť do súčiastky, ktorá na stene už je.
      if (!stroj.every((s) => zmestiSa(nova, [], s)) || (Math.abs(nova.lopta[0] - nova.kosik[0]) < 13 && Math.abs(nova.lopta[1] - nova.kosik[1] + 6) < 11)) return
      volna = nova
      obnov()
      return
    }
    if (tah?.id !== e.pointerId) return
    if (!tah.nova && Math.hypot(e.clientX - tah.x0, e.clientY - tah.y0) < 7) return
    const zaciatok = !tah.nova
    const [x, y] = naStene(e)
    const s: Suciastka = { druh: tah.druh, uhol: tah.uhol, x: x + tah.dx, y: y + tah.dy }
    const ostatne = okrem(tah.povodna)
    const nad = s.x > -6 && s.x < SIRKA + 6 && s.y > -6 && s.y < STOL + 4
    tah = { ...tah, nova: true, pristatie: nad ? najblizsie(scena, ostatne, s) : undefined }
    if (zaciatok) {
      sprava = ''
      obnov()
      pripravNesene(tah)
    }
    const [o, [px, py]] = [cela.getBoundingClientRect(), bodNaObrazovke(s.x, s.y)]
    nesene.style.transform = `translate(${px - o.left}px, ${py - o.top}px) translate(-50%, -50%)`
    treba = true
  }

  /** Nesená súčiastka je na vlastnom malom plátne nad všetkým, aby ju bolo vidieť aj mimo steny. */
  function pripravNesene({ druh, uhol }: Tah) {
    const m = platno!.getBoundingClientRect().width / POHLAD.sirka
    const ostrost = Math.min(3, devicePixelRatio || 1)
    const strana = (Math.hypot(TVARY[druh].hw, TVARY[druh].hh) + 7) * 2 * m
    nesene.width = nesene.height = Math.round(strana * ostrost)
    nesene.style.width = nesene.style.height = `${strana}px`
    const c = nesene.getContext('2d')!
    c.setTransform(m * ostrost, 0, 0, m * ostrost, nesene.width / 2, nesene.height / 2)
    const sp = new Sprajty(m * ostrost, obrazky)
    const s: Suciastka = { druh, uhol, x: 0, y: 0 }
    kresliSuciastku(c, sp, s, POKOJ, 2.2)
    kresliSuciastku(c, sp, s, POKOJ)
  }

  function pustil(e: PointerEvent, zrusene = false) {
    if (otaca?.id === e.pointerId) return void (otaca = undefined)
    if (nesie?.id === e.pointerId) {
      nesie = undefined
      zahraj('poloz')
      return uloz()
    }
    if (tah?.id !== e.pointerId) return
    const { povodna, druh, uhol, nova, dx, dy } = tah
    tah = undefined
    if (zrusene) return obnov()
    if (!nova) {
      if (!povodna) return vyloz(druh)
      if (TVARY[druh].po > 0) return otoc(povodna)
      vybrana = povodna
      treba = true
      return
    }
    const [x, y] = naStene(e)
    const s = { druh, uhol, x: x + dx, y: y + dy }
    if (s.x < -6 || s.x > SIRKA + 6 || s.y < -6 || s.y > STOL + 4) {
      if (povodna) vrat(povodna)
      else obnov()
    } else if (!poloz(s, povodna)) obnov()
  }

  // ─────────── klávesnica ───────────

  const SIPKY: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
  function klaves(e: KeyboardEvent) {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    if (e.code === 'Space' || e.key === 'Enter') {
      e.preventDefault()
      return ide ? zastav() : pusti()
    }
    if (ide) return
    if (e.key === 'Tab' && stroj.length > 0) {
      // Tab prejde po súčiastkach na stene a z poslednej ide ďalej.
      const i = (vybrana ? stroj.indexOf(vybrana) : e.shiftKey ? stroj.length : -1) + (e.shiftKey ? -1 : 1)
      const dalsia = stroj[i]
      vybrana = dalsia
      treba = true
      if (!dalsia) return
      e.preventDefault()
      sprava = opis(dalsia)
      return
    }
    if (!vybrana) return
    const sipka = SIPKY[e.key]
    if (sipka) {
      e.preventDefault()
      const o = e.shiftKey ? 1 : 3
      for (let n = 1; n <= 14; n++) {
        // Cez prekážku preskočí na najbližšie voľné miesto za ňou.
        const nova = { ...vybrana, x: vybrana.x + sipka[0] * (o + n - 1), y: vybrana.y + sipka[1] * (o + n - 1) }
        if (!zmestiSa(scena, okrem(vybrana), nova)) continue
        return zmen([...okrem(vybrana), nova], nova)
      }
      zahraj('zle')
    } else if (e.code === 'KeyR' || ['+', '=', '-'].includes(e.key)) {
      e.preventDefault()
      otoc(vybrana, e.key === '-' || (e.code === 'KeyR' && e.shiftKey) ? -1 : 1)
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      vrat(vybrana)
    }
  }

  const ikona = (druh: Druh) => (p: HTMLCanvasElement) => nakresliIkonu(p, druh, obrazky)
  const vyskoc = (p: HTMLElement) => void animuj(p, [{ transform: 'translateY(30px) scale(0.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 500, fill: 'backwards' })
</script>

<svelte:window onpointermove={pohni} onpointerup={(e) => pustil(e)} onpointercancel={(e) => pustil(e, true)} />

<div class="dielna" class:vedla={kde !== 'mapa' && sirka >= 560 && sirka > vyska} class:nizka={vyska > 0 && vyska < 640} bind:clientWidth={sirka} bind:clientHeight={vyska} bind:this={cela} tabindex="-1" role="group" aria-label={level ? t.level(Number(kde) + 1) : t.volna}>
  {#if !pripravene}
    <div></div>
  {:else if kde === 'mapa'}
    <Mapa {hotove} {obrazky} {otvor} />
  {:else}
    <div class="hore">
      <button type="button" class="spat" aria-label={t.mapa} onclick={() => otvor('mapa')}><IkonaHry meno="vlavo" velkost={20} /><b class="cisla">{level ? t.level(Number(kde) + 1) : t.volna}</b></button>
      <p class="rada">{rada}</p>
    </div>
    <div class="miesto" bind:this={miesto}>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
      <div class="plocha" bind:this={plocha} tabindex="0" role="application" aria-label={t.plocha} onpointerdown={chyt} onkeydown={klaves}>
        <canvas bind:this={podklad} aria-hidden="true"></canvas>
        <canvas bind:this={platno} aria-hidden="true"></canvas>
        {#if stroj.length === 0 && !ide && !tah && !duch}<p class="zacni">{t.zacni}</p>{/if}
        {#if neslo && ide}<p class="zacni">{sprava}</p>{/if}
      </div>
      {#if vyhra && level}
        <div class="vyhra" class:dolu={scena.kosik[1] < 78} {@attach vyskoc} role="status">
          <h2>{t.hotovo}</h2>
          {#if vyhra.menej || kde === LEVELY.length - 1}<p>{vyhra.menej ? t.menej : t.vsetky}</p>{/if}
          <div class="dalej">
            <button type="button" class="tl" onclick={zastav}>{htxt().obal.esteRaz}</button>
            <button type="button" class="tl hlavne" onclick={() => otvor(kde === LEVELY.length - 1 ? 'volna' : Number(kde) + 1)}>{kde === LEVELY.length - 1 ? t.volna : t.dalsi}</button>
          </div>
        </div>
      {/if}
    </div>
    <div class="policka" class:vela={druhy.length > 5} class:tlmena={ide} role="group" aria-label={t.policka}>
      {#each druhy as druh (druh)}
        {@const n = ostava(zasoba, stroj, druh) - (tah && !tah.povodna && tah.nova && tah.druh === druh ? 1 : 0)}
        <button
          type="button"
          class:prazdna={n <= 0}
          class:treba={duch?.druh === druh}
          disabled={ide}
          aria-label={t.ostava(t.suciastky[druh], n)}
          onpointerdown={(e) => zPolicky(e, druh)}
          onclick={(e) => {
            if (e.detail !== 0) return
            vyloz(druh)
            plocha?.focus({ preventScroll: true })
          }}
        >
          <canvas {@attach ikona(druh)}></canvas>
          <span class="slovo">{t.suciastky[druh]}</span>
          <span class="pocet cisla">{n}</span>
        </button>
      {/each}
    </div>
    <div class="ovladanie">
      {#if level}<Nastroj ikona="pomoc" text={t.pomoc} klik={poradz} vypnute={ide} />{/if}
      <Nastroj ikona="znova" text={t.otocit} klik={() => otoc(vybrana)} vypnute={ide || !vybrana || TVARY[vybrana.druh].po === 0} />
      <Nastroj ikona="guma" text={t.vyprazdnit} klik={() => (zmen([]), zahraj('spat'))} vypnute={ide || stroj.length === 0} />
      <button type="button" class="pusti" class:ide onclick={ide ? zastav : pusti}>
        {#if ide}<i class="stvorec" aria-hidden="true"></i>{:else}<IkonaHry meno="hrat" velkost={26} />{/if}{ide ? t.zastavit : t.pustit}
      </button>
    </div>
    <p class="len-citacka" aria-live="polite">{sprava}</p>
  {/if}
  <canvas class="nesene" bind:this={nesene} class:vidno={tah?.nova} aria-hidden="true"></canvas>
</div>

<style>
  .dielna {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    min-height: 0;
  }
  .hore {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
  }
  .spat {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 4px;
    min-height: 44px;
    padding: 4px 14px 4px 8px;
    border: 0;
    border-radius: 999px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text);
    font-size: min(var(--p-3), 5vw);
  }
  .rada {
    flex: 1;
    color: var(--text-2);
    font-size: min(0.875rem, 4.2vw);
    line-height: 1.25;
  }
  .miesto {
    position: relative;
    display: grid;
    flex: 1;
    place-items: center;
    min-width: 0;
    min-height: 0;
  }
  .plocha {
    position: absolute;
    overflow: hidden;
    border-radius: 16px;
    box-shadow:
      0 0 0 1px rgb(50 24 8 / 0.55),
      var(--tien-3);
    touch-action: none;
    cursor: grab;
  }
  .plocha canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    filter: var(--cf);
  }
  .plocha:focus-visible {
    outline: 3px solid var(--pero);
    outline-offset: 2px;
  }
  .zacni {
    position: absolute;
    top: 44%;
    left: 50%;
    width: max-content;
    max-width: 84%;
    padding: 10px 18px;
    border-radius: 999px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-3);
    font-weight: 620;
    text-align: center;
    transform: translateX(-50%);
    pointer-events: none;
  }
  .vyhra {
    position: absolute;
    top: 24%;
    display: grid;
    justify-items: center;
    gap: 8px;
    width: min(92%, 340px);
    padding: 16px 18px 18px;
    border-radius: 26px;
    background: var(--papier);
    background-image: var(--povrch);
    box-shadow: var(--hrana), var(--tien-3);
    text-align: center;
  }
  /* Karta nikdy nezakryje košík s loptičkou. */
  .vyhra.dolu {
    top: auto;
    bottom: 11%;
  }
  .vyhra h2 {
    font-size: min(1.75rem, 8vw);
    line-height: 1.15;
  }
  .dalej {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    width: 100%;
    margin-top: 4px;
  }
  .dalej .tl {
    flex: 1 1 auto;
  }
  /* Polička z dosky: súčiastky na nej stoja a mosadzný štítok hovorí, koľko ich ostáva. */
  .policka {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px;
    width: 100%;
    max-width: 620px;
    margin: 0 auto;
    padding: 5px;
    border-radius: 18px;
    background:
      linear-gradient(rgb(255 244 210 / 0.6), transparent 3px),
      repeating-linear-gradient(2deg, rgb(90 44 10 / 0.07) 0 1px, transparent 1px 7px),
      linear-gradient(#eec386, #cf9250 78%, #9c6430);
    box-shadow:
      inset 0 0 0 1px rgb(70 34 8 / 0.35),
      var(--tien-2);
    filter: var(--cf);
  }
  :global([data-rezim='noc']) .policka {
    background:
      linear-gradient(rgb(255 226 170 / 0.3), transparent 3px),
      repeating-linear-gradient(2deg, rgb(20 8 0 / 0.14) 0 1px, transparent 1px 7px),
      linear-gradient(#8a5f3a, #694325 78%, #432813);
  }
  .policka button {
    position: relative;
    display: grid;
    flex: 1 1 58px;
    justify-items: center;
    min-width: 0;
    max-width: 104px;
    min-height: 62px;
    padding: 5px 3px 4px;
    border: 0;
    border-radius: 13px;
    background: #fbebcd;
    box-shadow:
      inset 0 2px 5px rgb(80 36 6 / 0.28),
      inset 0 -1px 0 rgb(255 255 255 / 0.5);
    color: #3d2207;
    cursor: grab;
    touch-action: none;
  }
  :global([data-rezim='noc']) .policka button {
    background: #3b2415;
    box-shadow:
      inset 0 2px 5px rgb(0 0 0 / 0.45),
      inset 0 -1px 0 rgb(255 255 255 / 0.12);
    color: #ffeccc;
  }
  .policka canvas {
    width: 100%;
    max-width: 84px;
    height: 38px;
    pointer-events: none;
  }
  .policka .slovo {
    max-width: 100%;
    overflow: hidden;
    font-size: min(0.75rem, 3.4vw);
    font-weight: 640;
    line-height: 1.15;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .policka .pocet {
    position: absolute;
    top: 2px;
    right: 2px;
    min-width: 21px;
    height: 21px;
    padding: 0 5px;
    border-radius: 999px;
    background: linear-gradient(#fff0b8, #e7b64c 60%, #b98126);
    box-shadow:
      inset 0 0 0 1px rgb(90 52 6 / 0.45),
      0 1px 2px rgb(0 0 0 / 0.3);
    color: #3d2504;
    font-size: 0.8125rem;
    font-weight: 750;
    line-height: 21px;
    text-align: center;
  }
  .prazdna canvas,
  .prazdna .slovo {
    opacity: 0.45;
  }
  .prazdna .pocet {
    filter: saturate(0.2);
  }
  .treba {
    outline: 3px solid #fff0a0;
  }
  .tlmena {
    opacity: 0.55;
  }
  .ovladanie {
    display: flex;
    justify-content: center;
    gap: 8px;
  }
  .pusti {
    display: inline-flex;
    flex: 2 1 0;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-width: 0;
    max-width: 250px;
    min-height: 54px;
    padding: 6px 12px;
    border: 0;
    border-radius: 18px;
    background: linear-gradient(#7fdd93, #35a561 55%, #1c7a47);
    box-shadow:
      inset 0 2px 1px rgb(255 255 255 / 0.5),
      inset 0 -3px 0 rgb(0 50 20 / 0.3),
      var(--tien-2);
    color: #fff;
    font-size: min(1.1875rem, 5.4vw);
    font-weight: 720;
    filter: var(--cf);
    text-shadow: 0 1px 2px rgb(0 50 20 / 0.6);
  }
  .pusti.ide {
    background: linear-gradient(#ff9d80, #dd4f41 55%, #a92a30);
    box-shadow:
      inset 0 2px 1px rgb(255 255 255 / 0.5),
      inset 0 -3px 0 rgb(70 0 10 / 0.3),
      var(--tien-2);
    text-shadow: 0 1px 2px rgb(80 0 10 / 0.6);
  }
  .pusti:active {
    transform: translateY(1px) scale(0.98);
  }
  .stvorec {
    width: 18px;
    height: 18px;
    border-radius: 4px;
    background: currentcolor;
  }
  .nesene {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 6;
    visibility: hidden;
    filter: var(--cf);
    pointer-events: none;
  }
  .nesene.vidno {
    visibility: visible;
  }
  /* Počítač a telefón naležato: stena cez celú výšku, polička a ovládanie vedľa nej. */
  .vedla {
    display: grid;
    grid-template: auto minmax(0, auto) auto minmax(0, 1fr) / minmax(0, 1fr) clamp(236px, 32%, 340px);
    gap: 10px 14px;
  }
  .vedla .miesto {
    grid-row: 1 / 5;
    grid-column: 1;
  }
  .vedla :is(.hore, .policka, .ovladanie) {
    grid-column: 2;
  }
  .vedla .hore {
    flex-wrap: wrap;
  }
  .vedla .rada {
    flex: 1 1 100%;
  }
  .vedla .policka {
    align-content: start;
    overflow-y: auto;
  }
  .vedla .policka button {
    flex-basis: 84px;
    max-width: 50%;
  }
  .vedla:not(.nizka) .ovladanie {
    flex-wrap: wrap;
  }
  .vedla:not(.nizka) .pusti {
    flex: 1 1 100%;
    order: -1;
    max-width: none;
  }
  .vedla.nizka {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
  }
  .vedla.nizka .policka button {
    flex-basis: 74px;
  }
  /* Na malom telefóne ide polička v jednom rade do strany; súčiastka sa z nej berie ťahom hore. */
  .nizka:not(.vedla) .vela {
    flex-wrap: nowrap;
    justify-content: flex-start;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .nizka:not(.vedla) .vela button {
    flex: 1 0 60px;
    touch-action: pan-x;
  }
  .vedla .vela button {
    touch-action: pan-y;
  }
</style>
