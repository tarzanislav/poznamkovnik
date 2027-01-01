<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Návrh izby. Pravidlá kladenia sú v logika.ts, nábytok vo veci.ts a tvary.ts, obraz v scena.ts a kresli.ts; tu je
     výber, ťahanie, klávesnica, história a to, čo sa pamätá. Izba sa kreslí, len keď sa zmení. -->
<script lang="ts">
  import { onMount, tick, untrack } from 'svelte'
  import { spat } from '../../../lib/cesta.svelte'
  import { oznam } from '../../../lib/toasty.svelte'
  import { txt } from '../../../lib/vzhlad.svelte'
  import Ikona from '../../../prvky/Ikona.svelte'
  import Okno from '../../../prvky/Okno.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { animuj, malyPohyb } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import Ram from '../tvorive/Ram.svelte'
  import { nacitaj, ukladac, ulozObrazok } from '../tvorive/ulozenie'
  import { pripravZvuky, zahraj, zahrajSilno } from '../zvuky.svelte'
  import { type Obdlznik, Platno, type Pohlad } from './kresli'
  import { type Historia, type IdIzby, type Izba, IZBY, kdeStoji, krokSpat, krokZnova, type Kus, najblizsie, NATERY, type Nater, NAJVIAC, naObrazovke, novyKus, otocKus, podBodom, PODLAHY, type Podlaha, podorys, posun, precitaj, premiestni, pridaj, skupina, type Velkost, VELKOSTI, type Vzor, VZORY, zacni, zapamataj, zapis, zmaz, zmenKus, zmenVelkost } from './logika'
  import { naX, naY } from './pohlad'
  import { nakresliPodorys } from './podorys'
  import { celaIzba, ikona, Kresliar, latkaSteny, obrys, pozadie, PODLAHA, STENY, umiestni, vyrez, type Vyrez, vzorka, ziara } from './scena'
  import { prazdna, UKAZKY } from './ukazky'
  import { type Farba, FARBY, type IdVeci, type Skupina, SKUPINY, VECI, vSkupine } from './veci'

  const t = $derived(htxt().izba)
  const kluce = <T extends string>(o: Readonly<Record<T, unknown>>) => Object.keys(o) as unknown as readonly T[]
  const pokoj = malyPohyb()

  type Zalozka = 'steny' | 'podlaha' | 'velkost' | Skupina
  const PRVA: Readonly<Record<IdIzby, Zalozka>> = { detska: 'spanie', obyvacka: 'sedenie', kuchyna: 'kuchyna', pracovna: 'stoly', kupelna: 'kupelna' }
  let id = $state<IdIzby>('detska')
  let noc = $state(false)
  let izby = $state.raw<Readonly<Record<IdIzby, Historia>>>(Object.fromEntries(IZBY.map((i) => [i, zacni(UKAZKY[i])])) as Record<IdIzby, Historia>)
  const h = $derived(izby[id])
  const izba = $derived(h.teraz)
  let nacitane = $state(false)
  let zalozka = $state<Zalozka>('spanie')
  let vybrany = $state<number>()
  let farby = $state(false)
  let okno = $state<'izby' | 'nova' | 'ulozit'>()
  let sprava = $state('')

  const uklad = ukladac('izba')
  const uloz = () => uklad.zmena(() => ({ izba: id, noc, izby: Object.fromEntries(IZBY.map((i) => [i, zapis(izby[i].teraz)])) }))
  void nacitaj('izba').then((x) => {
    const u = (typeof x === 'object' && x !== null ? x : {}) as { izba?: unknown; noc?: unknown; izby?: Readonly<Record<string, unknown>> }
    id = IZBY.find((i) => i === u.izba) ?? 'detska'
    noc = u.noc === true
    izby = Object.fromEntries(IZBY.map((i) => [i, zacni(precitaj(u.izby?.[i]) ?? UKAZKY[i])])) as Record<IdIzby, Historia>
    zalozka = PRVA[id]
    nacitane = true
  })
  $effect(() => () => uklad.hned())

  // ─────────── plátno ───────────

  let miesto = $state<HTMLElement>()
  let spodok: HTMLCanvasElement
  let platno: HTMLCanvasElement
  let stare: HTMLCanvasElement
  let znacky: HTMLCanvasElement
  let podPrstom: HTMLCanvasElement
  let w = $state(0)
  let v = $state(0)
  /** Bodov plátna na bod obrazovky. */
  let ostrost = $state(2)
  let P: Platno | undefined
  let kresliar: Kresliar | undefined
  let pohlad = $state.raw<Pohlad>({ m: 1, x0: 0, y0: 0 })
  let beh = 0
  let nakreslene = false
  let rozmerIzby: Velkost | undefined
  /** Kusy, ktoré má človek práve pod prstom, v izbe chýbajú. */
  let zdvihnute: ReadonlySet<number> = new Set()

  $effect(() => {
    if (!miesto) return
    const s = new ResizeObserver(() => ((w = miesto!.clientWidth), (v = miesto!.clientHeight)))
    s.observe(miesto)
    return () => s.disconnect()
  })
  const velkost = $derived(izba.velkost)
  $effect(() => {
    void velkost
    if (w < 60 || v < 60 || !nacitane) return
    untrack(rozmery)
  })
  function rozmery() {
    const dpr = devicePixelRatio || 1
    // Na hrubom displeji sa kreslí dvojnásobne a zmenší, aby boli hrany hladké; veľké okno má strop.
    ostrost = Math.min(dpr >= 2 ? Math.min(3, dpr) : 2, Math.sqrt(2.3e6 / (w * v)))
    const [W, H] = [Math.round(w * ostrost), Math.round(v * ostrost)]
    // Na novom plátne a v inak veľkej izbe sa najprv ukáže hrubší obraz.
    if (platno.width !== W || platno.height !== H || rozmerIzby !== izba.velkost) nakreslene = false
    rozmerIzby = izba.velkost
    for (const c of [spodok, platno, stare, znacky]) if (c.width !== W || c.height !== H) ((c.width = W), (c.height = H))
    if (P?.w !== W || P.h !== H) P = new Platno(W, H, Math.max(2, Math.round(ostrost)))
    const u = umiestni(izba, W, H, 6 * ostrost)
    hranice()
    pohlad = { m: u.m * zoom, x0: W / 2 + (u.x0 - W / 2) * zoom + px * ostrost, y0: H / 2 + (u.y0 - H / 2) * zoom + py * ostrost }
    nakresleny = [zoom, px, py]
    // Nepriblížená izba ostáva v pamäti, návrat k nej je hneď.
    if (zoom === 1) kresliar = cela = cela?.m === pohlad.m ? cela : new Kresliar(pohlad.m)
    else if (kresliar?.m !== pohlad.m) kresliar = new Kresliar(pohlad.m)
    pozadie(spodok.getContext('2d')!, W, H, pohlad, izba, noc)
    void prekresli()
  }

  // ─────────── priblíženie ───────────

  let zoom = $state(1)
  let [px, py] = [0, 0]
  let nakresleny: readonly [number, number, number] = [1, 0, 0]
  let cela: Kresliar | undefined
  let vrstvy: HTMLElement
  let ostro: ReturnType<typeof setTimeout> | undefined
  function hranice() {
    const [mx, my] = [(w / 2) * (zoom - 0.7), (v / 2) * (zoom - 0.7)]
    px = zoom === 1 ? 0 : Math.max(-mx, Math.min(mx, px))
    py = zoom === 1 ? 0 : Math.max(-my, Math.min(my, py))
  }
  /** Pri približovaní sa hýbe hotový obraz, ostrý sa dokreslí, keď sa prsty zastavia. */
  function pribliz(o: number, cx = w / 2, cy = v / 2, dx = 0, dy = 0) {
    const z = Math.max(1, Math.min(2.2, zoom * o))
    const q = z / zoom
    px = cx - w / 2 - (cx - w / 2 - px) * q + dx
    py = cy - v / 2 - (cy - v / 2 - py) * q + dy
    zoom = z < 1.04 ? 1 : z
    hranice()
    const k = zoom / nakresleny[0]
    vrstvy.style.transform = `translate(${px - nakresleny[1] * k}px, ${py - nakresleny[2] * k}px) scale(${k})`
    lista = undefined
    clearTimeout(ostro)
    ostro = setTimeout(rozmery, 140)
  }
  function lupa() {
    zahraj('otoc')
    if (zoom > 1) return pribliz(0)
    const q = kus && kresliar ? ram(kus) : undefined
    pribliz(1.8, w / 2, v / 2, q ? (w / 2 - q.x - q.w / 2) * 1.8 : 0, q ? (v / 2 - q.y - q.h / 2) * 1.8 : 0)
  }
  function koliesko(e: WheelEvent) {
    e.preventDefault()
    const o = miesto!.getBoundingClientRect()
    pribliz(Math.exp(-e.deltaY * 0.0016), e.clientX - o.left, e.clientY - o.top)
  }

  const snimka = () => new Promise((s) => requestAnimationFrame(s))
  /** Dobehne výpočet po kúskoch, aby sa stránka nezasekla; `false`, keď ho medzitým nahradil novší. */
  async function dobehni(g: Generator<undefined, void>, b: number, naraz = 14): Promise<boolean> {
    for (let dokedy = performance.now() + naraz; !g.next().done; ) {
      if (performance.now() < dokedy) continue
      await snimka()
      if (b !== beh) return false
      dokedy = performance.now() + naraz
    }
    return true
  }
  function ukaz([x, y, x1, y1]: Obdlznik) {
    const k = platno.getContext('2d')!
    k.putImageData(P!.obraz, 0, 0, x, y, x1 - x, y1 - y)
    if (!noc) return
    k.save()
    k.beginPath()
    k.rect(x, y, x1 - x, y1 - y)
    k.clip()
    ziara(k, pohlad, izba, zdvihnute)
    k.restore()
  }
  /** Nedokreslená časť plátna: keď kreslenie predbehne ďalšia zmena, dokreslí sa s ňou. */
  let dlh: Obdlznik | undefined
  const spoj = (p: Obdlznik | undefined, q: Obdlznik): Obdlznik => (p ? [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3])] : q)
  /** Hneď ukáže celú izbu v tretinovom rozlíšení, ostrý obraz ju potom plynulo vystrieda. */
  async function hruby(b: number): Promise<boolean> {
    const [x, y] = [Math.ceil(P!.w / 3), Math.ceil(P!.h / 3)]
    const p = { m: pohlad.m / 3, x0: pohlad.x0 / 3, y0: pohlad.y0 / 3 }
    const maly = new Platno(x, y, 1)
    const kr = new Kresliar(p.m)
    const c = document.createElement('canvas')
    c.width = x
    c.height = y
    const k = platno.getContext('2d')!
    k.imageSmoothingQuality = 'high'
    // Steny sú hotové skoro hneď, nábytok chvíľu trvá.
    for (const i of [{ ...izba, kusy: [] }, izba]) {
      while (!kr.priprav(i, noc, performance.now() + 50)) {
        await snimka()
        if (b !== beh) return false
      }
      if (!(await dobehni(kr.maluj(maly, p, i, noc, zdvihnute), b, 50))) return false
      c.getContext('2d')!.putImageData(maly.obraz, 0, 0)
      k.clearRect(0, 0, platno.width, platno.height)
      k.drawImage(c, 0, 0, x * 3, y * 3)
      if (noc) ziara(k, pohlad, i, zdvihnute)
      await snimka()
      if (b !== beh) return false
    }
    vrstvy.style.transform = ''
    vidno = true
    return true
  }
  /** Prekreslí izbu, alebo len okolie kusov, ktoré sa zmenili. */
  async function prekresli(plynulo = false, zmenene?: readonly Kus[]) {
    const b = ++beh
    if (!P || !kresliar) return
    const cele: Obdlznik = [0, 0, P.w, P.h]
    if (!nakreslene) {
      if (!(await hruby(b))) return
      plynulo = true
    }
    const oblast = (dlh = spoj(dlh, zmenene && nakreslene ? zmenene.map((k) => kresliar!.oblast(pohlad, k)).reduce(spoj, undefined as never) : cele))
    while (!kresliar.priprav(izba, noc, performance.now() + 14)) {
      await snimka()
      if (b !== beh) return
    }
    if (!(await dobehni(kresliar.maluj(P, pohlad, izba, noc, zdvihnute, oblast), b))) return
    if (plynulo && !pokoj) {
      const s = stare.getContext('2d')!
      s.clearRect(0, 0, stare.width, stare.height)
      s.drawImage(platno, 0, 0)
      void animuj(stare, [{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: 'ease' })
    }
    const o: Obdlznik = [Math.max(0, oblast[0]), Math.max(0, oblast[1]), Math.min(P.w, oblast[2]), Math.min(P.h, oblast[3])]
    ukaz(o)
    dlh = undefined
    vrstvy.style.transform = ''
    nakreslene = true
    if (!tah) podPrstom.style.visibility = 'hidden'
    oznac()
    // V noci posunutý kus zmení aj tiene ďaleko od seba.
    if (zmenene && noc && !tah && izba.kusy.some((k) => k.s)) void prekresli(true)
  }
  function zmenNoc() {
    noc = !noc
    zahraj('pomoc')
    pozadie(spodok.getContext('2d')!, spodok.width, spodok.height, pohlad, izba, noc)
    uloz()
    void prekresli(true)
  }

  // ─────────── vybraný kus ───────────

  const kus = $derived(vybrany === undefined ? undefined : izba.kusy[vybrany])
  /** Kde je vybraný kus na obrazovke, v bodoch obrazovky. */
  const ram = (k: Kus) => {
    const s = kresliar!.sprajt(k, noc)
    return { x: (pohlad.x0 + naX(k.a, k.b) * pohlad.m + s.x) / ostrost, y: (pohlad.y0 + naY(k.a, k.b, k.z) * pohlad.m + s.y) / ostrost, w: s.w / ostrost, h: s.h / ostrost }
  }
  let lista = $state.raw<{ readonly x: number; readonly y: number }>()
  function oznac() {
    if (!kresliar || !P) return
    const c = znacky.getContext('2d')!
    c.clearRect(0, 0, znacky.width, znacky.height)
    lista = undefined
    if (tah) return znackaTahu(c)
    if (!kus) return
    const r = Math.ceil(4 * ostrost)
    const s = kresliar.sprajt(kus, noc)
    const o = obrys(s, r, [['#2c6bd6', 3.4 * ostrost], ['#ffffff', 2 * ostrost]])
    c.drawImage(o, Math.round(pohlad.x0 + naX(kus.a, kus.b) * pohlad.m) + s.x - r, Math.round(pohlad.y0 + naY(kus.a, kus.b, kus.z) * pohlad.m) + s.y - r)
    const q = ram(kus)
    const sirka = farby ? sirkaFarieb : VECI[kus.id].svetlo ? 196 : 148
    const nad = q.y - 58
    const y = Math.max(4, Math.min(v - 58, nad > 4 ? nad : q.y + q.h + 8))
    // Vpravo hore sú tlačidlá dňa a lupy, dole krok späť a uloženie; lišta im uhne do strany.
    const [od, po] = y < 118 ? [4, w - 62] : y > v - 112 && w - 224 >= sirka ? [112, w - 112] : [4, w - 4]
    lista = { x: Math.max(od, Math.min(po - sirka, q.x + q.w / 2 - sirka / 2)), y }
  }
  /** Klávesnicou sa dá dostať aj na vec mimo priblíženého výrezu, pohľad sa za ňou posunie. */
  function zameraj(i: number) {
    vybrany = i
    if (zoom === 1 || !kresliar) return
    const q = ram(izba.kusy[i]!)
    const [x, y] = [q.x + q.w / 2, q.y + q.h / 2]
    if (x < 30 || x > w - 30 || y < 60 || y > v - 60) pribliz(1, w / 2, v / 2, w / 2 - x, v / 2 - y)
  }
  const sirkaFarieb = $derived(kus ? VECI[kus.id].f.length * 44 + 54 : 0)
  $effect(() => {
    void [vybrany, farby]
    untrack(oznac)
  })
  const cely = $derived(nacitane ? izba.kusy.map((k, i) => [k, i] as const) : [])
  const kde = (i: number): string => {
    const q = kdeStoji(izba, i)
    return 'na' in q ? t.naNabytku(t.veci[izba.kusy[q.na]!.id]) : 'stena' in q ? t.stena[q.stena] : t.casti[q.cast]
  }
  const popis = (k: Kus, i: number) => `${t.veci[k.id]}, ${kde(i)}${VECI[k.id].svetlo ? `, ${k.s ? t.svieti : t.nesvieti}` : ''}`

  /** Zapíše zmenu. Keď sa zmenili len niektoré kusy, prekreslí sa len ich okolie. */
  function zmena(n: Izba, plynulo = false) {
    const pred = izba
    izby = { ...izby, [id]: zapamataj(h, n) }
    uloz()
    void prekresli(plynulo, rozdiel(pred, n))
  }
  function rozdiel(p: Izba, q: Izba): readonly Kus[] | undefined {
    if (p.velkost !== q.velkost || p.vzor !== q.vzor || p.nater !== q.nater || p.podlaha !== q.podlaha) return undefined
    const [a, b] = [new Set(p.kusy), new Set(q.kusy)]
    const r = [...p.kusy.filter((k) => !b.has(k)), ...q.kusy.filter((k) => !a.has(k))]
    // Lampa a okno svietia ďaleko, vtedy sa prekreslí všetko.
    return r.length === 0 || r.some((k) => VECI[k.id].svetlo ?? VECI[k.id].sklo) ? undefined : r
  }
  /** Krátka správa nad paletou, sama zmizne. */
  let hlaska = $state('')
  let hlaskaCas: ReturnType<typeof setTimeout> | undefined
  function povedz(x: string) {
    sprava = hlaska = x
    clearTimeout(hlaskaCas)
    hlaskaCas = setTimeout(() => (hlaska = ''), 1900)
  }
  const nejde = (x = t.nezmesti) => (povedz(x), zahraj('zle'), void animuj(miesto, [{ transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }], { duration: 160 }))
  function otoc() {
    if (vybrany === undefined) return
    const n = otocKus(izba, vybrany)
    if (!n) return nejde()
    zahraj('otoc')
    zmena(n)
    sprava = popis(n.kusy[vybrany]!, vybrany)
  }
  function odstran() {
    if (vybrany === undefined || !kus) return
    sprava = t.zmazane(t.veci[kus.id])
    const n = zmaz(izba, vybrany)
    zahraj('spat')
    vybrany = undefined
    farby = false
    zmena(n, true)
  }
  function prefarbi(f: Farba) {
    if (vybrany === undefined) return
    zahraj('vyber')
    zmena(zmenKus(izba, vybrany, { f }), true)
  }
  function prepni(i: number) {
    const s = !izba.kusy[i]!.s
    zahraj(s ? 'pomoc' : 'vyber')
    zmena(zmenKus(izba, i, { s }), true)
    sprava = s ? t.svieti : t.nesvieti
  }
  function historia(kam: (x: Historia) => Historia) {
    const n = kam(h)
    if (n === h) return
    const zmenene = rozdiel(izba, n.teraz)
    izby = { ...izby, [id]: n }
    sprava = ''
    vybrany = undefined
    farby = false
    zahraj('spat')
    uloz()
    void prekresli(true, zmenene)
  }
  function pridajTuknutim(co: IdVeci) {
    pripravZvuky()
    const n = pridaj(izba, co, undefined, vybrany)
    if (!n) return nejde(izba.kusy.length >= NAJVIAC ? t.plna : t.nezmesti)
    zahrajSilno('poloz', 10)
    farby = false
    vybrany = n.kusy.length - 1
    zmena(n)
    sprava = popis(n.kusy.at(-1)!, n.kusy.length - 1)
  }

  // ─────────── ťahanie ───────────

  const zdvihnuteKusy = () => (tah ? [...tah.cleny].map((j) => tah!.izba.kusy[j]!) : undefined)
  interface Tah {
    readonly izba: Izba
    readonly i: number
    readonly cleny: ReadonlySet<number>
    readonly obraz: Vyrez
    readonly dx: number
    readonly dy: number
    readonly nova: boolean
    kus: Kus
    presne: Kus
    dobre: boolean
    vnutri: boolean
  }
  let tah: Tah | undefined
  let prst: { readonly id: number; readonly x: number; readonly y: number; readonly i: number | undefined; readonly z: IdVeci | undefined } | undefined
  const bod = (e: { clientX: number; clientY: number }): readonly [number, number] => {
    const o = miesto!.getBoundingClientRect()
    return [(e.clientX - o.left) * ostrost, (e.clientY - o.top) * ostrost]
  }
  const doCm = (x: number, y: number) => [(x - pohlad.x0) / pohlad.m, (y - pohlad.y0) / pohlad.m] as const

  /** Kus pod prstom; drobnosť sa dá chytiť aj tesne vedľa. */
  function ktory(e: PointerEvent): number | undefined {
    if (!P) return undefined
    const [x, y] = bod(e).map(Math.round) as [number, number]
    const na = (p: number, q: number) => (p < 0 || q < 0 || p >= P!.w || q >= P!.h ? 0 : P!.kto[q * P!.w + p]!)
    const presne = na(x, y)
    if (presne && VECI[izba.kusy[presne - 1]!.id].kde === 'male') return presne - 1
    const dosah = (e.pointerType === 'mouse' ? 4 : 11) * ostrost
    for (let r = ostrost * 2; r <= dosah; r += ostrost * 2)
      for (let u = 0; u < 12; u++) {
        const k = na(Math.round(x + Math.cos(u * 0.5236) * r), Math.round(y + Math.sin(u * 0.5236) * r))
        if (k && VECI[izba.kusy[k - 1]!.id].kde === 'male') return k - 1
      }
    return presne ? presne - 1 : undefined
  }
  /** Druhý prst: približovanie. Čo bolo zdvihnuté, vráti sa na svoje miesto. */
  let druhy: { readonly id: number; x: number; y: number } | undefined
  let prvy: { readonly id: number; x: number; y: number } | undefined
  let posuva = false
  function dole(e: PointerEvent) {
    if (e.button !== 0 || !nacitane) return
    if (prst && !prst.z && !druhy && e.pointerType === 'touch') {
      miesto!.setPointerCapture(e.pointerId)
      druhy = { id: e.pointerId, x: e.clientX, y: e.clientY }
      if (tah) zrusTah()
      posuva = true
      return
    }
    if (prst) return
    pripravZvuky()
    miesto!.setPointerCapture(e.pointerId)
    prvy = { id: e.pointerId, x: e.clientX, y: e.clientY }
    posuva = false
    prst = { id: e.pointerId, x: e.clientX, y: e.clientY, i: ktory(e), z: undefined }
  }
  function zdvihni(e: PointerEvent, nad: number) {
    if (!kresliar || !prst) return
    const i = prst.i
    const nova = prst.z !== undefined
    const s: Izba = nova ? { ...izba, kusy: [...izba.kusy, novyKus(prst.z!)] } : izba
    const n = nova ? s.kusy.length - 1 : i!
    const k = s.kusy[n]!
    const cleny = nova ? new Set([n]) : skupina(s.kusy, n)
    const poradie = [n, ...[...cleny].filter((j) => j !== n)]
    const obraz = vyrez(poradie.map((j) => s.kusy[j]!), (q) => kresliar!.sprajt(q, noc), pohlad.m, Math.max(2, Math.round(ostrost)))
    podPrstom.width = obraz.platno.width
    podPrstom.height = obraz.platno.height
    podPrstom.style.width = `${obraz.platno.width / ostrost}px`
    podPrstom.style.height = `${obraz.platno.height / ostrost}px`
    podPrstom.getContext('2d')!.drawImage(obraz.platno, 0, 0)
    // Chytený kus ide za prstom tak, ako bol chytený; nový je kúsok nad prstom, aby ho ruka nezakryla.
    const [x, y] = doCm(...bod({ clientX: prst.x, clientY: prst.y }))
    const [sx, sy] = naObrazovke(k)
    tah = { izba: s, i: n, cleny, obraz, dx: nova ? 0 : sx - x, dy: nova ? (-nad * ostrost) / pohlad.m + VECI[k.id].r[2] * 0.2 : sy - y, nova, kus: k, presne: k, dobre: !nova, vnutri: true }
    vybrany = undefined
    farby = false
    zdvihnute = nova ? new Set() : cleny
    zahraj('vyber')
    tahaj(e)
    podPrstom.style.visibility = 'visible'
    if (!nova) requestAnimationFrame(() => void prekresli(false, zdvihnuteKusy()))
  }
  function tahaj(e: PointerEvent) {
    if (!tah) return
    const [px, py] = bod(e)
    const [x, y] = doCm(px, py)
    const { presne, kus: k } = podBodom(tah.izba, tah.kus, x + tah.dx, y + tah.dy, tah.cleny)
    // Na druhej stene je kus otočený ináč, treba ho nakresliť znova.
    if (k.r !== tah.kus.r && kresliar) {
      const obraz = vyrez([k], (q) => kresliar!.sprajt(q, noc), pohlad.m, Math.max(2, Math.round(ostrost)))
      podPrstom.width = obraz.platno.width
      podPrstom.height = obraz.platno.height
      podPrstom.style.width = `${obraz.platno.width / ostrost}px`
      podPrstom.style.height = `${obraz.platno.height / ostrost}px`
      podPrstom.getContext('2d')!.drawImage(obraz.platno, 0, 0)
      tah = { ...tah, obraz }
    }
    tah.kus = k
    tah.presne = presne
    tah.vnutri = !tah.nova || (py < v * ostrost && px > 0 && px < w * ostrost)
    tah.dobre = tah.vnutri && premiestni(tah.izba, tah.i, k) !== undefined
    const X = pohlad.x0 + naX(presne.a, presne.b) * pohlad.m - tah.obraz.x
    const Y = pohlad.y0 + naY(presne.a, presne.b, presne.z + 5) * pohlad.m - tah.obraz.y
    podPrstom.style.transform = `translate(${X / ostrost}px, ${Y / ostrost}px)`
    podPrstom.style.opacity = tah.vnutri ? (tah.dobre ? '1' : '0.62') : '0.35'
    oznac()
  }
  /** Kam vec dosadne: svetlá plocha na zemi, na stole či na stene, tehlová, keď tam niečo prekáža. */
  function znackaTahu(c: CanvasRenderingContext2D) {
    if (!tah?.vnutri) return
    const k = tah.kus
    const [sw, sd] = podorys(k)
    const q = (a: number, b: number, z: number) => [pohlad.x0 + naX(a, b) * pohlad.m, pohlad.y0 + naY(a, b, z) * pohlad.m] as const
    const vys = VECI[k.id].r[2]
    const body = VECI[k.id].kde === 'stena' ? (k.r ? [q(0, k.b, k.z), q(0, k.b + sd, k.z), q(0, k.b + sd, k.z + vys), q(0, k.b, k.z + vys)] : [q(k.a, 0, k.z), q(k.a + sw, 0, k.z), q(k.a + sw, 0, k.z + vys), q(k.a, 0, k.z + vys)]) : [q(k.a, k.b, k.z), q(k.a + sw, k.b, k.z), q(k.a + sw, k.b + sd, k.z), q(k.a, k.b + sd, k.z)]
    c.beginPath()
    for (const [x, y] of body) c.lineTo(x, y)
    c.closePath()
    c.lineJoin = 'round'
    c.fillStyle = tah.dobre ? 'rgb(255 255 255 / 0.42)' : 'rgb(216 92 70 / 0.34)'
    c.fill()
    c.lineWidth = 4 * ostrost
    c.strokeStyle = '#fff'
    c.stroke()
    c.lineWidth = 2 * ostrost
    c.strokeStyle = tah.dobre ? '#2c6bd6' : '#c4442c'
    c.stroke()
  }
  function zrusTah() {
    tah = undefined
    zdvihnute = new Set()
    podPrstom.style.visibility = 'hidden'
    void prekresli()
  }
  function pohni(e: PointerEvent) {
    if (druhy && prvy && (e.pointerId === druhy.id || e.pointerId === prvy.id)) {
      const [a, b] = e.pointerId === druhy.id ? [druhy, prvy] : [prvy, druhy]
      const o = miesto!.getBoundingClientRect()
      const [pred, po] = [Math.hypot(a.x - b.x, a.y - b.y), Math.hypot(e.clientX - b.x, e.clientY - b.y)]
      pribliz(pred > 10 ? po / pred : 1, (e.clientX + b.x) / 2 - o.left, (e.clientY + b.y) / 2 - o.top, (e.clientX - a.x) / 2, (e.clientY - a.y) / 2)
      a.x = e.clientX
      a.y = e.clientY
      return
    }
    if (!prst || e.pointerId !== prst.id) return
    if (tah) return tahaj(e)
    if (!posuva && Math.hypot(e.clientX - prst.x, e.clientY - prst.y) < 7) return
    if (prst.i !== undefined && !posuva) return zdvihni(e, 0)
    // Priblížená izba sa za prázdne miesto posúva.
    posuva = true
    if (zoom > 1 && prvy) pribliz(1, 0, 0, e.clientX - prvy.x, e.clientY - prvy.y)
    if (prvy) ((prvy.x = e.clientX), (prvy.y = e.clientY))
  }
  function pust(e: PointerEvent) {
    if (druhy?.id === e.pointerId || (druhy && prst?.id === e.pointerId)) {
      // Kým sa nezdvihnú oba prsty, nič sa nevyberá ani neťahá.
      if (druhy.id !== e.pointerId) ((prst = { ...prst!, id: druhy.id }), (prvy = druhy))
      druhy = undefined
      return
    }
    if (!prst || e.pointerId !== prst.id) return
    const p = prst
    prst = undefined
    const q = tah
    tah = undefined
    if (!q) {
      if (e.type !== 'pointerup' || p.z || posuva) return
      farby = false
      if (p.i === undefined) return void (vybrany = undefined)
      vybrany = p.i
      if (VECI[izba.kusy[p.i]!.id].svetlo && p.i !== undefined) prepni(p.i)
      else ((sprava = popis(izba.kusy[p.i]!, p.i)), zahraj('vyber'))
      return
    }
    zdvihnute = new Set()
    const n = e.type === 'pointerup' && q.vnutri ? (premiestni(q.izba, q.i, q.kus) ?? najblizsie(q.izba, q.i, q.kus, 40)) : undefined
    if (!n) {
      if (q.vnutri && e.type === 'pointerup') (povedz(t.nezmesti), zahraj('zle'))
      podPrstom.style.visibility = 'hidden'
      if (!q.nova) void prekresli(false, [...q.cleny].map((j) => q.izba.kusy[j]!))
      return oznac()
    }
    zahrajSilno('poloz', 10)
    // Kým sa izba prekreslí, ostáva kus pod prstom už na svojom mieste.
    const k = n.kusy[q.i]!
    podPrstom.style.opacity = '1'
    podPrstom.style.transform = `translate(${(pohlad.x0 + naX(k.a, k.b) * pohlad.m - q.obraz.x) / ostrost}px, ${(pohlad.y0 + naY(k.a, k.b, k.z) * pohlad.m - q.obraz.y) / ostrost}px)`
    vybrany = q.i
    zmena(n)
    sprava = popis(k, q.i)
  }

  // Z palety: do strany sa paleta posúva, nahor (na šírku doľava) sa vec ťahá do izby.
  function zPalety(e: PointerEvent, co: IdVeci) {
    if (e.button !== 0 || prst) return
    pripravZvuky()
    // Myš môže z dlaždice vybehnúť skôr, než sa pohne o osem bodov.
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    prst = { id: e.pointerId, x: e.clientX, y: e.clientY, i: undefined, z: co }
  }
  let potiahnute = false
  function pohniPaletou(e: PointerEvent) {
    if (!prst?.z || e.pointerId !== prst.id) return
    if (tah) return tahaj(e)
    const [dx, dy] = [e.clientX - prst.x, e.clientY - prst.y]
    if (Math.hypot(dx, dy) < 8) return
    potiahnute = true
    zdvihni(e, e.pointerType === 'mouse' ? 0 : 46)
  }
  function pustPaletu(e: PointerEvent) {
    pust(e)
    setTimeout(() => (potiahnute = false))
  }

  // ─────────── klávesnica ───────────

  const SIPKY: Readonly<Record<string, readonly [number, number]>> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }
  let zoznam = $state<HTMLElement>()
  function klaves(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'z' || e.code === 'KeyZ')) {
      e.preventDefault()
      return historia(e.shiftKey ? krokZnova : krokSpat)
    }
    if (e.ctrlKey || e.metaKey || e.altKey || vybrany === undefined) return
    const i = vybrany
    const s = SIPKY[e.key]
    if (s) {
      e.preventDefault()
      const n = posun(izba, i, s[0], s[1])
      if (!n) return nejde()
      zahraj('vyber')
      zmena(n)
      sprava = popis(n.kusy[i]!, i)
    } else if (e.key.toLowerCase() === 'r' || e.code === 'KeyR') otoc()
    else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      odstran()
      void tick().then(() => (zoznam?.querySelectorAll('button')[Math.min(i, izba.kusy.length - 1)] as HTMLElement | undefined)?.focus({ preventScroll: true }))
    } else if (e.key === 'Escape') ((vybrany = undefined), (farby = false))
  }

  // ─────────── steny, izby, obrázok ───────────

  let zalozky = $state<HTMLElement>()
  /** Vybraná skupina je v riadku vždy celá v strede. */
  $effect(() => {
    void [zalozka, w]
    const z = zalozky
    const b = z?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (z && b) z.scrollTo({ left: b.offsetLeft - (z.clientWidth - b.offsetWidth) / 2, behavior: pokoj ? 'auto' : 'smooth' })
  })

  const zmenIzbu = (z: Partial<Izba>) => (zahraj('otoc'), zmena({ ...izba, ...z }, true))
  function inaVelkost(x: Velkost) {
    if (x === izba.velkost) return
    const { izba: n, vypadlo } = zmenVelkost(izba, x)
    vybrany = undefined
    izby = { ...izby, [id]: zapamataj(h, n) }
    zahraj('otoc')
    uloz()
    if (vypadlo) oznam(t.vypadlo(vypadlo), { ms: 5000 })
  }
  function otvorIzbu(i: IdIzby) {
    okno = undefined
    zahraj('otoc')
    if (i === id) return
    id = i
    vybrany = undefined
    farby = false
    zalozka = PRVA[i]
    zoom = 1
    uloz()
    void tick().then(() => prekresli(true))
  }
  function novaIzba(n: Izba) {
    okno = undefined
    vybrany = undefined
    zahraj('hviezda')
    izby = { ...izby, [id]: zapamataj(h, n) }
    uloz()
    void tick().then(() => prekresli(true))
  }
  const metre = (x: number) => (x / 100).toLocaleString(document.documentElement.lang || 'sk', { maximumFractionDigits: 1 })
  const rozmer = (x: Velkost) => `${metre(VELKOSTI[x].a)} × ${metre(VELKOSTI[x].b)} m`

  /** Obrázky v palete a v oknách vznikajú po jednom, aby sa posúvanie nesekalo. */
  const fronta: (() => void)[] = []
  let ide = false
  /** Paleta počká, kým je vidieť izbu. */
  let vidno = false
  function zarad(f: () => void) {
    fronta.push(f)
    if (ide) return
    ide = true
    const krok = () => {
      const do_ = performance.now() + 9
      while (vidno && fronta.length > 0 && performance.now() < do_) fronta.shift()!()
      if (fronta.length > 0) requestAnimationFrame(krok)
      else ide = false
    }
    requestAnimationFrame(krok)
  }
  const obrazok = (urob: (w: number, h: number) => HTMLCanvasElement, zaradit = true) => (p: HTMLCanvasElement) => {
    let zije = true
    const f = () => {
      const o = Math.min(3, devicePixelRatio || 1)
      if (!zije || p.clientWidth < 8) return
      const c = urob(Math.round(p.clientWidth * o), Math.round(p.clientHeight * o))
      p.width = Math.round(p.clientWidth * o)
      p.height = Math.round(p.clientHeight * o)
      const q = Math.min(1, p.width / c.width, p.height / c.height)
      const k = p.getContext('2d')!
      k.imageSmoothingQuality = 'high'
      k.drawImage(c, (p.width - c.width * q) / 2, (p.height - c.height * q) / 2, c.width * q, c.height * q)
    }
    if (zaradit) zarad(f)
    else f()
    return () => void (zije = false)
  }
  const nahlad = (n: Izba) => obrazok((a, b) => celaIzba(n, noc, a, b, 2, 4))
  onMount(() => () => ((beh = -1), clearTimeout(ostro), clearTimeout(hlaskaCas)))
</script>

<svelte:document onvisibilitychange={() => document.visibilityState === 'hidden' && uklad.hned()} />

{#snippet vecKocka(co: IdVeci)}
  <button
    type="button"
    class="vec"
    aria-label={t.veci[co]}
    onpointerdown={(e) => zPalety(e, co)}
    onpointermove={pohniPaletou}
    onpointerup={pustPaletu}
    onpointercancel={pustPaletu}
    onclick={() => !potiahnute && pridajTuknutim(co)}
    oncontextmenu={(e) => e.preventDefault()}
  >
    <canvas {@attach obrazok((a, b) => ikona(co, VECI[co].f[0]!, a, b))} aria-hidden="true"></canvas>
    <span>{t.veci[co]}</span>
  </button>
{/snippet}

<Ram id="izba" nazov={htxt().hry['izba']!.nazov} spat={() => spat('hry')}>
  <div class="navrh">
    <div class="vnutro" class:noc>
      <div class="stred">
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="miesto" bind:this={miesto} data-kusov={nacitane ? izba.kusy.length : undefined} onpointerdown={dole} onpointermove={pohni} onpointerup={pust} onpointercancel={pust} onkeydown={klaves} onwheel={koliesko} oncontextmenu={(e) => e.preventDefault()}>
        <canvas bind:this={spodok} aria-hidden="true"></canvas>
        <div class="vrstvy" bind:this={vrstvy}>
          <canvas bind:this={platno} aria-hidden="true"></canvas>
          <canvas bind:this={stare} style:opacity="0" aria-hidden="true"></canvas>
          <canvas bind:this={znacky} aria-hidden="true"></canvas>
          <canvas bind:this={podPrstom} class="podprstom" aria-hidden="true"></canvas>
        </div>
        <div class="kusy" role="group" aria-label={t.plocha} bind:this={zoznam}>
          {#each cely as [k, i] (i)}
            <button type="button" aria-label={popis(k, i)} aria-pressed={vybrany === i} onfocus={() => zameraj(i)} onclick={() => VECI[k.id].svetlo && prepni(i)} style:left="{(pohlad.x0 + naObrazovke(k)[0] * pohlad.m) / ostrost - 12}px" style:top="{(pohlad.y0 + naObrazovke(k)[1] * pohlad.m) / ostrost - 24}px"></button>
          {/each}
        </div>
      </div>

      <div class="roh lh">
        <button type="button" class="izbaTl" onclick={() => ((okno = 'izby'), zahraj('vyber'))}><span>{t.mena[id]}</span><IkonaHry meno="dole" velkost={18} /></button>
      </div>
      <div class="roh ph">
        <button type="button" class="okruhle" class:tma={noc} aria-pressed={noc} aria-label={t.noc} onclick={zmenNoc}><IkonaHry meno={noc ? 'mesiac' : 'slnko'} /></button>
        <button type="button" class="okruhle" aria-pressed={zoom > 1} aria-label={htxt().stavby.blizsie} onclick={lupa}><IkonaHry meno={zoom > 1 ? 'oddialit' : 'priblizit'} /></button>
      </div>
      <div class="roh ld">
        <button type="button" class="okruhle" aria-label={htxt().stavby.spat} disabled={h.spat.length === 0} onclick={() => historia(krokSpat)}><IkonaHry meno="spat" /></button>
        <button type="button" class="okruhle" aria-label={htxt().stavby.znova} disabled={h.znova.length === 0} onclick={() => historia(krokZnova)}><IkonaHry meno="dopredu" /></button>
      </div>
      <div class="roh pd">
        <button type="button" class="okruhle" aria-label={t.nova} onclick={() => ((okno = 'nova'), zahraj('vyber'))}><IkonaHry meno="novy" /></button>
        <button type="button" class="okruhle" aria-label={txt().spolocne.ulozit} onclick={() => ((okno = 'ulozit'), (vybrany = undefined), zahraj('vyber'))}><IkonaHry meno="stiahnut" /></button>
      </div>

      {#if hlaska}<p class="hlaska" aria-hidden="true">{hlaska}</p>{/if}
      {#if kus && lista && vybrany !== undefined}
        {@const i = vybrany}
        <div class="lista" role="group" aria-label={t.veci[kus.id]} style:left="{lista.x}px" style:top="{lista.y}px">
          {#if farby}
            {#each VECI[kus.id].f as f, n (f)}
              <button type="button" class="farba" aria-pressed={kus.f === f} aria-label={kus.id === 'obraz' || kus.id === 'plagat' ? t.motiv(n + 1) : t.farby[f]} onclick={() => prefarbi(f)}>
                {#if kus.id === 'obraz' || kus.id === 'plagat'}<canvas {@attach obrazok((a, b) => ikona(kus!.id, f, a, b), false)} aria-hidden="true"></canvas>{:else}<span style:--f="rgb({FARBY[f].f.join(' ')})"></span>{/if}
              </button>
            {/each}
            <button type="button" aria-label={txt().spolocne.zavriet} onclick={() => (farby = false)}><Ikona meno="zavriet" /></button>
          {:else}
            <button type="button" aria-label={t.otocit} onclick={otoc}><IkonaHry meno="znova" /></button>
            <button type="button" aria-label={t.farba} onclick={() => ((farby = true), zahraj('vyber'))}><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="8.6" cy="14.600" r="5.400" fill="#e0785a" /><circle cx="15.400" cy="14.600" r="5.400" fill="#5d8ac0" fill-opacity="0.9" /><circle cx="12" cy="8.800" r="5.400" fill="#eab04a" fill-opacity="0.92" /></svg></button>
            {#if VECI[kus.id].svetlo}<button type="button" aria-pressed={kus.s} aria-label={kus.s ? t.zhasnut : t.zapnut} onclick={() => prepni(i)}><IkonaHry meno="pomoc" /></button>{/if}
            <button type="button" aria-label={t.zmazat} onclick={odstran}><Ikona meno="kos" /></button>
          {/if}
        </div>
      {/if}

      </div>
      <div class="paleta">
        <div class="zalozky" role="group" aria-label={t.paleta} bind:this={zalozky}>
          {#each ['steny', 'podlaha', 'velkost', ...SKUPINY] as const as z (z)}
            <button type="button" aria-pressed={zalozka === z} onclick={() => ((zalozka = z), zahraj('vyber'))}>{z === 'steny' || z === 'podlaha' || z === 'velkost' ? t[z] : t.skupiny[z]}</button>
          {/each}
        </div>
        {#key zalozka}
          <div class="veci">
            {#if zalozka === 'steny'}
              {#each kluce<Vzor>(VZORY) as x (x)}
                <button type="button" class="vec vzor" aria-pressed={izba.vzor === x} onclick={() => zmenIzbu({ vzor: x })}>{#key izba.nater}<canvas {@attach obrazok((a, b) => vzorka(latkaSteny(x, izba.nater), a, b, a / 74))} aria-hidden="true"></canvas>{/key}<span>{t.vzory[x]}</span></button>
              {/each}
              {#each kluce<Nater>(NATERY) as x (x)}
                <button type="button" class="vec nater" aria-pressed={izba.nater === x} aria-label={t.natery[x]} onclick={() => zmenIzbu({ nater: x })}><i style:--f="rgb({STENY[x][0].join(' ')})"></i></button>
              {/each}
            {:else if zalozka === 'podlaha'}
              {#each kluce<Podlaha>(PODLAHY) as x (x)}
                <button type="button" class="vec vzor" aria-pressed={izba.podlaha === x} onclick={() => zmenIzbu({ podlaha: x })}><canvas {@attach obrazok((a, b) => vzorka(PODLAHA[x], a, b, a / 84))} aria-hidden="true"></canvas><span>{t.podlahy[x]}</span></button>
              {/each}
            {:else if zalozka === 'velkost'}
              {#each kluce<Velkost>(VELKOSTI) as x (x)}
                <button type="button" class="vec rozmer" aria-pressed={izba.velkost === x} onclick={() => inaVelkost(x)}>
                  <svg viewBox="0 0 60 44" aria-hidden="true"><rect x={30 - VELKOSTI[x].a / 20} y={22 - VELKOSTI[x].b / 20} width={VELKOSTI[x].a / 10} height={VELKOSTI[x].b / 10} rx="2" /></svg>
                  <span>{t.velkosti[x]}<br />{rozmer(x)}</span>
                </button>
              {/each}
            {:else}
              {#each vSkupine(zalozka) as co (co)}{@render vecKocka(co)}{/each}
            {/if}
          </div>
        {/key}
      </div>
    </div>
    <p class="len-citacka" aria-live="polite">{sprava}</p>
  </div>
</Ram>

{#if okno === 'izby'}
  <Okno nadpis={t.vyberIzbu} zavri={() => (okno = undefined)}>
    <ul class="izby">
      {#each IZBY as i (i)}
        <li><button type="button" class:teraz={i === id} onclick={() => otvorIzbu(i)}><canvas {@attach nahlad(izby[i].teraz)} aria-hidden="true"></canvas><span>{t.mena[i]}</span></button></li>
      {/each}
    </ul>
  </Okno>
{:else if okno === 'nova'}
  <Okno nadpis="{t.nova}?" zavri={() => (okno = undefined)}>
    <p class="otazka">{t.novaText}</p>
    <ul class="izby dve">
      <li><button type="button" onclick={() => novaIzba(UKAZKY[id])}><canvas {@attach nahlad(UKAZKY[id])} aria-hidden="true"></canvas><span>{t.ukazka}</span></button></li>
      <li><button type="button" onclick={() => novaIzba(prazdna(izba.velkost))}><canvas {@attach nahlad(prazdna(izba.velkost))} aria-hidden="true"></canvas><span>{t.prazdna}</span></button></li>
    </ul>
    <button type="button" class="tl siroke" onclick={() => (okno = undefined)}>{txt().spolocne.zrusit}</button>
  </Okno>
{:else if okno === 'ulozit'}
  <Okno nadpis={txt().spolocne.ulozit} zavri={() => (okno = undefined)}>
    <ul class="izby dve">
      <li><button type="button" onclick={() => ((okno = undefined), void ulozObrazok(t.subor, () => celaIzba(izba, noc, 1600, 1500, 3)))}><canvas {@attach nahlad(izba)} aria-hidden="true"></canvas><span>{t.akoObrazok}</span><small>{t.akoObrazokVeta}</small></button></li>
      <li><button type="button" onclick={() => ((okno = undefined), void ulozObrazok(`${t.subor}-plan`, () => nakresliPodorys(izba, 1600, 1500, `${t.mena[id]}, ${rozmer(izba.velkost)}`)))}><canvas {@attach obrazok((a, b) => nakresliPodorys(izba, a * 2, b * 2))} aria-hidden="true"></canvas><span>{t.akoPodorys}</span><small>{t.akoPodorysVeta}</small></button></li>
    </ul>
  </Okno>
{/if}

<style>
  .navrh {
    height: 100%;
    container-type: size;
  }
  .vnutro {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
    height: 100%;
  }
  .stred {
    position: relative;
    flex: 1;
    min-width: 0;
    min-height: 0;
  }
  .miesto {
    position: absolute;
    inset: 0;
    overflow: hidden;
    border-radius: 20px;
    background: #f6e6cd;
    box-shadow: var(--tien-2);
    touch-action: none;
    cursor: grab;
  }
  .noc .miesto {
    background: #262c58;
  }
  .vrstvy {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .miesto canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    filter: var(--cf);
    pointer-events: none;
  }
  .vrstvy .podprstom {
    inset: 0 auto auto 0;
    visibility: hidden;
    filter: var(--cf) drop-shadow(0 10px 7px rgb(40 24 20 / 0.34));
    transform-origin: 0 0;
  }
  .noc .vrstvy .podprstom {
    filter: var(--cf) brightness(0.8) saturate(0.9) drop-shadow(0 10px 7px rgb(0 0 20 / 0.5));
  }
  .kusy button {
    position: absolute;
    width: 24px;
    height: 24px;
    padding: 0;
    border: 0;
    background: none;
    opacity: 0;
    pointer-events: none;
  }
  .roh {
    position: absolute;
    z-index: 2;
    display: flex;
    gap: 8px;
  }
  .lh {
    top: 8px;
    left: 8px;
  }
  .ph {
    top: 8px;
    right: 8px;
    flex-direction: column;
  }
  .ld {
    bottom: 8px;
    left: 8px;
  }
  .pd {
    right: 8px;
    bottom: 8px;
  }
  .okruhle,
  .izbaTl {
    display: grid;
    place-items: center;
    width: 46px;
    height: 46px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--lesk), var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--text);
  }
  .okruhle:disabled {
    background: var(--papier-2);
    box-shadow: none;
    color: var(--text-3);
  }
  .okruhle.tma {
    background: #27306e;
    color: #ffe6a0;
  }
  .izbaTl {
    display: flex;
    align-items: center;
    gap: 6px;
    width: auto;
    padding: 0 12px 0 16px;
    border-radius: 99px;
    font-size: 1rem;
    font-weight: 640;
  }
  .hlaska {
    position: absolute;
    inset: auto 0 66px;
    z-index: 2;
    width: fit-content;
    max-width: 90%;
    margin: 0 auto;
    padding: 8px 18px;
    border-radius: 99px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
    font-weight: 600;
    text-align: center;
    pointer-events: none;
  }
  .lista {
    position: absolute;
    z-index: 3;
    display: flex;
    padding: 3px;
    border-radius: 99px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-3);
  }
  .lista button {
    display: grid;
    flex: none;
    place-items: center;
    width: 47px;
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: 99px;
    background: none;
    color: var(--text);
  }
  .lista button[aria-pressed='true']:not(.farba) {
    background: #ffe39a;
    color: #5a3c05;
  }
  .lista .farba {
    width: 44px;
  }
  .farba span {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: radial-gradient(circle at 34% 26%, oklch(100% 0 0 / 0.42), transparent 46%), var(--f);
    box-shadow: inset 0 0 0 1px oklch(0% 0 0 / 0.18), 0 1px 3px oklch(0% 0 0 / 0.24);
    forced-color-adjust: none;
  }
  .farba canvas {
    width: 38px;
    height: 40px;
    filter: var(--cf);
  }
  .farba[aria-pressed='true'] :is(span, canvas) {
    border-radius: 50%;
    outline: 3px solid var(--pero);
    outline-offset: 2px;
  }
  .farba[aria-pressed='true'] canvas {
    border-radius: 8px;
    outline-offset: -2px;
  }
  .paleta {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    padding: 4px 0 6px;
    border-radius: 20px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .zalozky,
  .veci {
    position: relative;
    display: flex;
    gap: 2px;
    padding-inline: 6px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .zalozky button {
    flex: none;
    min-height: 44px;
    padding: 0 13px;
    border: 0;
    border-radius: 99px;
    background: none;
    background-clip: content-box;
    color: var(--text-2);
    font-size: 0.9375rem;
    font-weight: 620;
    white-space: nowrap;
  }
  .zalozky button[aria-pressed='true'] {
    background: var(--pero-jemne);
    box-shadow: inset 0 0 0 2px var(--pero);
    color: var(--text);
  }
  .vec {
    display: grid;
    flex: none;
    grid-template-rows: 62px minmax(28px, auto);
    justify-items: center;
    align-items: center;
    width: 84px;
    padding: 4px 2px;
    border: 0;
    border-radius: 14px;
    background: none;
    color: var(--text);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.15;
    touch-action: pan-x;
    user-select: none;
    -webkit-user-select: none;
  }
  /* Dlhé slovo (nemčina) sa rozdelí, nevybehne na susednú dlaždicu. */
  .vec span {
    max-width: 100%;
    overflow-wrap: anywhere;
    hyphens: auto;
    hyphenate-limit-chars: 10 4 4;
  }
  .vec canvas {
    width: 74px;
    height: 62px;
    filter: var(--cf);
    pointer-events: none;
  }
  .vzor canvas {
    height: 56px;
    border-radius: 11px;
    box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.1), var(--tien-1);
  }
  .vec[aria-pressed='true'] {
    background: var(--pero-jemne);
    box-shadow: inset 0 0 0 2.5px var(--pero);
  }
  .nater {
    grid-template-rows: 1fr;
    width: 56px;
  }
  .nater i {
    width: 42px;
    height: 42px;
    border-radius: 50%;
    background: radial-gradient(circle at 34% 26%, oklch(100% 0 0 / 0.42), transparent 46%), var(--f);
    box-shadow: inset 0 0 0 1px oklch(0% 0 0 / 0.16), 0 2px 4px oklch(0% 0 0 / 0.2);
    forced-color-adjust: none;
  }
  .rozmer {
    width: 104px;
  }
  .rozmer svg {
    width: 74px;
    height: 54px;
    fill: color-mix(in oklab, var(--pero) 18%, var(--papier));
    stroke: var(--pero);
    stroke-width: 2;
  }
  .vec:focus-visible,
  .zalozky button:focus-visible,
  .lista button:focus-visible,
  .okruhle:focus-visible,
  .izbaTl:focus-visible {
    outline: 3px solid var(--pero);
    outline-offset: -2px;
  }
  .izby {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .izby button {
    display: grid;
    width: 100%;
    height: 100%;
    align-content: start;
    justify-items: center;
    gap: 2px;
    padding: 0 0 10px;
    overflow: hidden;
    border: 0;
    border-radius: 18px;
    background: var(--papier-2);
    box-shadow: var(--tien-1);
    color: var(--text);
    font-weight: 640;
    line-height: 1.2;
  }
  .izby .teraz {
    outline: 3px solid var(--pero);
  }
  .izby canvas {
    width: 100%;
    aspect-ratio: 1.16;
    margin-bottom: 6px;
    filter: var(--cf);
  }
  .izby small {
    padding-inline: 8px;
    font-size: 0.8125rem;
    font-weight: 440;
  }
  .otazka {
    margin: 0 0 12px;
  }
  .dve + .tl {
    margin-top: 14px;
  }
  @container (width > 640px) and (orientation: landscape) {
    .vnutro {
      flex-direction: row;
      gap: 14px;
    }
    .paleta {
      width: clamp(268px, 30cqw, 344px);
      padding: 8px 4px;
    }
    .zalozky {
      flex: none;
      flex-wrap: wrap;
      gap: 0;
    }
    .zalozky button {
      padding-inline: 11px;
    }
    .veci {
      display: grid;
      flex: 1;
      grid-template-columns: repeat(auto-fill, minmax(80px, 1fr));
      align-content: start;
      justify-items: center;
      min-height: 0;
      overflow: hidden auto;
      scrollbar-width: thin;
    }
    .vec {
      touch-action: pan-y;
    }
    .rozmer {
      width: 100%;
    }
  }
  /* Telefón naležato: skupiny v jednom riadku, aby ostalo miesto na nábytok. */
  @container (width > 640px) and (orientation: landscape) and (height < 460px) {
    .zalozky {
      flex-wrap: nowrap;
    }
  }
</style>
