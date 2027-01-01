<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Rodinná záhradka (0030). Obrazovka je celá záhrada; pod ňou je krhla a jedna veta, čo sa dá práve urobiť. -->
<script lang="ts">
  import type { MiestoOzdoby, Priestor, ZasadenaRastlina } from '@poznamkovnik/jadro'
  import { onDestroy, tick, untrack } from 'svelte'
  import { jadro, skus } from '../../../lib/app.svelte'
  import { denSuboru } from '../../../lib/cas'
  import { spat } from '../../../lib/cesta.svelte'
  import { obdobie } from '../../../lib/krajina'
  import { sleduj } from '../../../lib/sleduj.svelte'
  import { txt } from '../../../lib/vzhlad.svelte'
  import Ikona from '../../../prvky/Ikona.svelte'
  import Menu from '../../../prvky/Menu.svelte'
  import Znak from '../../../prvky/Znak.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety, pripojIskry, vybuchZ } from '../iskry'
  import { obrazokHry, pripravObrazky } from '../obrazky'
  import { animuj, malyPohyb, pockaj, uspavaj } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { otvorZvuky, pripravZvuky, zahraj, zahrajSilno, zvuk } from '../zvuky.svelte'
  import { castDna, DORASTENA, type IdOzdoby, jeRastlina, kvapiek, mojeKvapky, naZahone, odomknute, RASTLINY, rozmiestni, spolocneKvapky, stadium, type Udalost, volneMiesto } from './logika'
  import { rozmery } from './kresli'
  import Okna, { type Otvorene } from './Okna.svelte'
  import Rastlinka from './Rastlinka.svelte'
  import Scena from './Scena.svelte'
  import { KLUC_RIADKU, priZmeneVeci, type Riadok, udalosti } from './veci'

  const t = $derived(htxt().zahradka)

  // ───────── Údaje ─────────

  const rodina = sleduj(() => jadro().rodina.priestor)
  const clenovia = sleduj(() => jadro().rodina.clenovia)
  const priestor = $derived<Priestor | undefined>(rodina.nacitane ? (rodina.hodnota ?? jadro().sukromny) : undefined)
  const stav = sleduj(() => priestor?.zahrada.stav)
  const riadok = sleduj(() => jadro().nastavenia.zariadenie<Riadok>(KLUC_RIADKU, ''))
  /** Na spoločnom zariadení sa na záhradu len pozerá: nie je to človek a kvapky nemá. */
  const ja = $derived(jadro().sukromny ? priestor?.zahrada.ja : undefined)

  interface Clovek { readonly id: string; readonly meno: string; readonly farba: number; readonly zviera?: string | undefined }
  const ludia = $derived.by((): readonly Clovek[] => {
    if (!priestor) return []
    if (!rodina.hodnota) return [{ id: ja!, meno: '', farba: 2 }]
    const vsetci = (clenovia.hodnota ?? []).filter((c) => c.odobrany === undefined && c.rola !== 'zariadenie')
    // Môj záhon je vpredu, preto posledný.
    return [...vsetci.filter((c) => !c.somToJa), ...vsetci.filter((c) => c.somToJa)].map((c) => ({ id: c.id, meno: c.somToJa ? velke(txt().spolocne.ja) : c.meno, farba: c.farba, zviera: c.zviera }))
  })
  const velke = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
  const nacitane = $derived(priestor !== undefined && stav.nacitane && stav.hodnota !== undefined && ludia.length > 0)
  const s = $derived(stav.hodnota ?? { rastliny: [], kvapky: [], ozdoby: {} })

  let teraz = $state(new Date())
  const dnes = $derived(denSuboru(teraz))
  let veci = $state.raw<readonly Udalost[]>([])
  async function obnovVeci() {
    teraz = new Date()
    if (rodina.nacitane) veci = await udalosti(rodina.hodnota)
  }
  $effect(() => {
    if (!rodina.nacitane) return
    const r = rodina.hodnota
    // Prvé ohlásenie príde hneď pri prihlásení. Minúta je kvôli dennej dobe a polnoci.
    const zrus = untrack(() => priZmeneVeci(r, () => void obnovVeci()))
    const c = setInterval(() => document.visibilityState === 'visible' && void obnovVeci(), 60_000)
    return () => (zrus(), clearInterval(c))
  })
  // Kto mal záhradku, kým bol sám, nájde v rodinnej to, čo si vypestoval.
  $effect(() => {
    const [r, moj] = [rodina.hodnota, jadro().sukromny]
    if (r && moj && stav.nacitane && !untrack(() => s.rastliny.some((x) => x.clen === r.zahrada.ja))) untrack(() => void r.zahrada.prenesZo(moj.zahrada).catch(() => {}))
  })
  onDestroy(otvorZvuky())
  // Vrecká so semienkami majú obrázok aj vtedy, keď ich človek prvý raz otvorí bez internetu.
  void pripravObrazky(RASTLINY.map((id) => obrazokHry(`${id}-4`) ?? ''))

  const mojaR = $derived(ja === undefined ? undefined : naZahone(s, ja))
  const kvapky = $derived(ja === undefined ? [] : mojeKvapky(veci, s, ja, dnes))
  const spolu = $derived(spolocneKvapky(s))
  const ozdoby = $derived(odomknute(spolu))
  const nazov = (druh: string) => (jeRastlina(druh) ? t.rastliny[druh] : t.neznama)
  const dorastla = (r: ZasadenaRastlina) => kvapiek(s, r) >= DORASTENA

  // ───────── Rozloženie ─────────

  let w = $state(0)
  let h = $state(0)
  const obdobi = $derived(obdobie(teraz))
  const cast = $derived(castDna(teraz, obdobi))
  const r = $derived(rozmery(w, h))
  const zemH = $derived(h - r.obzor)
  const siroko = $derived(w > h)
  const miesta = $derived(rozmiestni(ludia.length, siroko))
  const radov = $derived(new Set(miesta.map((m) => m.y)).size)
  const S = $derived(Math.max(70, Math.min(w * (siroko ? (ludia.length > 4 ? 0.2 : 0.25) : [0.66, 0.56, 0.46, 0.46, 0.46][ludia.length - 1] ?? 0.36), zemH * [0.78, 0.66, 0.46, 0.38, 0.32][Math.min(4, radov - 1)]!, 300)))
  const polohy = $derived(ludia.map((c, i) => {
    const m = miesta[i]!
    const rx = S * 0.34 * m.mierka
    // Pod záhonom musí ostať miesto na meno.
    return { x: m.x * w, y: Math.min(r.obzor + m.y * zemH, h - rx * 0.5 - (c.meno ? 38 : 12)), v: S * m.mierka, rx }
  }))
  const zahony = $derived(ludia.map((c, i) => ({ c, i, ...polohy[i]!, rastie: naZahone(s, c.id) })))
  /** Text sa porovná hodnotou: scéna sa prekreslí, len keď sa záhony naozaj pohnú, nie pri každej kvapke. */
  const kreslenych = $derived(JSON.stringify(polohy.map(({ x, y, rx }) => ({ x, y, rx }))))
  const kreslene = $derived(JSON.parse(kreslenych) as readonly { x: number; y: number; rx: number }[])
  /** Vyššie ozdoby väčšie; násobok veľkosti rastlinky vpredu. */
  const MIERKA: Readonly<Record<IdOzdoby, number>> = { motyle: 0.46, lampas: 0.66, budka: 0.74, jezko: 0.36, lavicka: 0.7, strasiak: 0.78, jazierko: 0.8, vcelin: 0.54, mostik: 0.8, hojdacka: 0.9, sklenik: 1 }
  const O = $derived(Math.min(S, 210))
  const naMieste = (id: IdOzdoby, m: MiestoOzdoby) => {
    const v = O * MIERKA[id] * (0.62 + 0.42 * m.y)
    return { v, x: Math.min(w - v / 2, Math.max(v / 2, m.x * w)), y: Math.max(r.obzor + zemH * (0.07 + 0.9 * m.y), id === 'jazierko' || id === 'mostik' ? r.obzor + v * 0.8 : 0) }
  }

  // ───────── Polievanie ─────────

  let platnoR = $state<HTMLElement>()
  let krhla = $state<HTMLElement>()
  let kvapkuje = $state<HTMLElement>()
  /** Práve sa niečo deje; ďalšie ťuknutie počká. */
  let polieva = $state(false)
  let leje = $state(false)
  let mieri = $state<string>()
  let taha = $state<{ readonly id: number; readonly x: number; readonly y: number; readonly sx: number; readonly sy: number; readonly pohol: boolean }>()
  let sprava = $state('')
  let nova = $state<IdOzdoby>()
  let otvorene = $state<Otvorene>()

  const K = $derived(Math.max(84, Math.min(118, S * 0.62)))
  const prvok = (clen: string) => platnoR?.querySelector<HTMLElement>(`[data-zahon="${clen}"]`)

  async function polej(z: (typeof zahony)[number], odkial?: { readonly x: number; readonly y: number }) {
    const { rastie } = z
    if (polieva || !rastie || !priestor) return
    pripravZvuky()
    const kluc = kvapky[0]
    if (!kluc || dorastla(rastie)) {
      sprava = ''
      await tick()
      sprava = dorastla(rastie) ? t.dorastla : t.bezKvapky
      zahraj('vyber')
      void animuj(prvok(z.c.id)?.querySelector('.kvetinac'), [{ transform: 'rotate(0)' }, { transform: 'rotate(-2deg)' }, { transform: 'rotate(2deg)' }, { transform: 'rotate(0)' }], { duration: 320 })
      return
    }
    polieva = true
    leje = true
    nova = undefined
    const predtym = ozdoby.length
    try {
      // Krhla má kropidlo vľavo, preto stojí napravo a nakloní sa nad stred záhona.
      const [kx, ky] = [z.x + z.v * 0.12, z.y - z.v * 0.66 - K * 0.55]
      const p = odkial ?? { x: w * 0.16, y: h - 8 }
      await tick()
      void animuj(krhla, [{ transform: `translate(${p.x - K / 2}px, ${p.y - K / 2}px)`, opacity: odkial ? 1 : 0.2 }, { transform: `translate(${kx}px, ${ky}px) rotate(-2deg)`, opacity: 1 }], { duration: odkial ? 260 : 460, fill: 'forwards' })
      await pockaj(odkial ? 240 : 430)
      void animuj(krhla, [{ transform: `translate(${kx}px, ${ky}px) rotate(-2deg)` }, { transform: `translate(${kx}px, ${ky}px) rotate(-33deg)`, offset: 0.22 }, { transform: `translate(${kx}px, ${ky}px) rotate(-29deg)`, offset: 0.8 }, { transform: `translate(${kx}px, ${ky - 6}px) rotate(0deg)` }], { duration: 1250, fill: 'forwards' })
      await pockaj(230)
      zahraj('voda')
      prsi(kx + K * 0.05, ky + K * 0.62, z)
      await pockaj(720)
      const pred = stadium(kvapiek(s, rastie))
      const vysledok = await skus(() => priestor.zahrada.vylej(kluc, rastie))
      if (vysledok === undefined) return
      const po = naZahone(stav.hodnota!, z.c.id)
      sprava = ''
      await tick()
      sprava = `${t.poliata}. ${z.c.meno ? `${z.c.meno}: ` : ''}${nazov(rastie.druh)}, ${t.stadia[stadium(po ? kvapiek(stav.hodnota!, po) : 0) - 1]}.`
      await pockaj(po && stadium(kvapiek(stav.hodnota!, po)) !== pred ? 900 : 320)
      const pribudla = odomknute(spolocneKvapky(stav.hodnota!))
      if (pribudla.length > predtym) {
        nova = pribudla.at(-1)
        zahrajSilno('hviezda')
        sprava = t.novaOzdoba(t.ozdoby[nova!])
      }
    } finally {
      polieva = false
      leje = false
      for (const a of krhla?.getAnimations() ?? []) a.cancel()
    }
  }

  /** Kvapky z kropidla: padajú rôzne rýchlo a pri zemi sa rozstreknú. */
  function prsi(x: number, y: number, z: { readonly x: number; readonly y: number; readonly rx: number }) {
    if (malyPohyb() || !kvapkuje) return
    for (let i = 0; i < 24; i++) {
      const k = document.createElement('span')
      k.className = 'kvap'
      kvapkuje.append(k)
      const [ox, dx] = [x + Math.random() * K * 0.16, z.x + (Math.random() - 0.5) * z.rx * 1.3]
      const dy = z.y + (Math.random() - 0.6) * z.rx * 0.36
      const m = 0.6 + Math.random() * 0.6
      void k.animate(
        [{ transform: `translate(${ox}px, ${y}px) scale(${m * 0.6})`, opacity: 0 }, { transform: `translate(${ox + (dx - ox) * 0.3}px, ${y + (dy - y) * 0.16}px) scale(${m})`, opacity: 1, offset: 0.2 }, { transform: `translate(${dx}px, ${dy}px) scale(${m})`, opacity: 1, offset: 0.82 }, { transform: `translate(${dx}px, ${dy}px) scale(${m * 2}, ${m * 0.25})`, opacity: 0 }],
        { duration: 430 + Math.random() * 160, delay: i * 30, easing: 'cubic-bezier(0.5, 0.1, 0.85, 0.75)', fill: 'both' },
      ).finished.then(() => k.remove(), () => k.remove())
    }
  }

  const bod = (e: PointerEvent) => {
    const o = platnoR!.getBoundingClientRect()
    return { x: e.clientX - o.left, y: e.clientY - o.top }
  }
  const najblizsi = (x: number, y: number) => zahony.filter((z) => z.rastie).map((z) => ({ z, d: Math.hypot(z.x - x, z.y - z.v * 0.32 - y) })).filter(({ z, d }) => d < z.v * 0.72).sort((a, b) => a.d - b.d)[0]?.z

  function chyt(e: PointerEvent) {
    if (polieva || kvapky.length === 0 || e.button !== 0) return
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    pripravZvuky()
    const { x, y } = bod(e)
    taha = { id: e.pointerId, x, y, sx: x, sy: y, pohol: false }
  }
  function tahaj(e: PointerEvent) {
    if (!taha || e.pointerId !== taha.id) return
    const { x, y } = bod(e)
    taha = { ...taha, x, y, pohol: taha.pohol || Math.hypot(x - taha.sx, y - taha.sy) > 8 }
    if (taha.pohol) mieri = najblizsi(x - K * 0.3, y + K * 0.2)?.c.id
  }
  function pust() {
    const [kde, na] = [taha, zahony.find((z) => z.c.id === mieri)]
    taha = undefined
    mieri = undefined
    if (kde?.pohol) potiahnute = true
    if (kde?.pohol && na) void polej(na, kde)
  }
  /** Po ťahaní príde aj ťuknutie; to už polievať nemá. */
  let potiahnute = false
  function tukni() {
    if (potiahnute) return void (potiahnute = false)
    const moj = zahony.find((z) => z.c.id === ja)
    if (moj?.rastie) void polej(moj)
  }

  // ───────── Sadenie a oberanie ─────────

  async function zasad(druh: string) {
    otvorene = undefined
    pripravZvuky()
    const ok = await skus(async () => (await priestor!.zahrada.zasad(druh), true))
    if (!ok) return
    if ((await jadro().nastavenia.nacitajZariadenie<Riadok>(KLUC_RIADKU, '')) === '') void jadro().nastavenia.nastavZariadenie(KLUC_RIADKU, 'ano')
    zahrajSilno('dvojica', 14)
    await tick()
    const el = prvok(ja!)?.querySelector('.kvetinac')
    vybuchZ(el, { pocet: 12, sila: 120, tvar: 'lupen', farby: ['#8d5331', '#6b3b1d', '#a9714a'], kruh: false })
    void animuj(el, [{ transform: 'scale(0.2, 0)' }, { transform: 'scale(1.08, 1.12)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 620 })
    void obnovVeci()
  }

  async function ober() {
    const moja = mojaR
    if (!moja || polieva) return
    polieva = true
    pripravZvuky()
    zahrajSilno('vyhra', [30, 60, 30])
    const [el, kam] = [prvok(ja!)?.querySelector<HTMLElement>('.kvetinac'), albumTl]
    vybuchZ(el, { pocet: 30, sila: 300, velkost: 4 })
    konfety()
    if (el && kam) {
      const [a, b] = [el.getBoundingClientRect(), kam.getBoundingClientRect()]
      const [dx, dy] = [b.left + b.width / 2 - a.left - a.width / 2, b.top + b.height / 2 - a.top - a.height * 0.5]
      await animuj(el, [{ transform: 'none' }, { transform: 'translateY(-14%) scale(1.14)', offset: 0.34 }, { transform: `translate(${dx * 0.4}px, ${dy * 0.7}px) scale(0.7) rotate(9deg)`, offset: 0.72 }, { transform: `translate(${dx}px, ${dy}px) scale(0.12) rotate(18deg)`, opacity: 0.4 }], { duration: 1500, easing: 'ease-in-out', fill: 'forwards' })
      void animuj(kam, [{ transform: 'scale(1)' }, { transform: 'scale(1.22)' }, { transform: 'scale(1)' }], { duration: 380 })
    }
    await skus(() => priestor!.zahrada.ober(moja.cislo))
    for (const a of el?.getAnimations() ?? []) a.cancel()
    polieva = false
    await pockaj(500)
    otvorene = 'semienka'
  }
  let albumTl = $state<HTMLElement>()

  // ───────── Ozdoby ─────────

  let stavia = $state<{ readonly id: IdOzdoby; readonly m: MiestoOzdoby }>()
  function postav(id: IdOzdoby) {
    otvorene = undefined
    nova = undefined
    stavia = { id, m: s.ozdoby[id] ?? volneMiesto([...miesta, ...Object.values(s.ozdoby)]) }
    void tick().then(() => platnoR?.querySelector<HTMLElement>('.ozdoba.stavana')?.focus())
  }
  async function dostav() {
    const co = stavia
    if (!co) return
    zahrajSilno('poloz')
    await skus(() => priestor!.zahrada.postav(co.id, co.m))
    stavia = undefined
  }
  const odloz = (id: IdOzdoby) => {
    stavia = undefined
    void skus(() => priestor!.zahrada.postav(id, null))
  }
  const medze = (n: number) => Math.min(1, Math.max(0, n))
  function posunOzdobu(e: PointerEvent) {
    if (!stavia || !(e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) return
    const { x, y } = bod(e)
    const v = naMieste(stavia.id, stavia.m).v
    stavia = { ...stavia, m: { x: medze(x / w), y: medze(((y + v * 0.4 - r.obzor) / zemH - 0.07) / 0.9) } }
  }
  function klavesOzdoby(e: KeyboardEvent) {
    const o = { ArrowLeft: [-0.03, 0], ArrowRight: [0.03, 0], ArrowUp: [0, -0.04], ArrowDown: [0, 0.04] }[e.key]
    if (e.key === 'Enter') void dostav()
    if (!o || !stavia) return
    e.preventDefault()
    stavia = { ...stavia, m: { x: medze(stavia.m.x + o[0]!), y: medze(stavia.m.y + o[1]!) } }
  }
  const postavene = $derived([...Object.entries(s.ozdoby).filter(([id]) => id in MIERKA && id !== stavia?.id), ...(stavia ? [[stavia.id, stavia.m] as const] : [])] as readonly (readonly [IdOzdoby, MiestoOzdoby])[])
</script>

<svelte:document onvisibilitychange={() => document.visibilityState === 'visible' && void obnovVeci()} />

<div class="zahradka" {@attach (p: HTMLElement) => uspavaj(p)}>
  <header>
    <button class="tl-ikona" aria-label={txt().spolocne.spat} onclick={() => spat('hry')}><Ikona meno="dozadu" /></button>
    <h1>{htxt().hry['zahradka']!.nazov}</h1>
    <button class="tl-ikona" aria-label={htxt().obal.zvuk} aria-pressed={zvuk.zapnuty} onclick={zvuk.prepni}><IkonaHry meno={zvuk.zapnuty ? 'zvuk' : 'ticho'} /></button>
    <Menu
      popis={txt().spolocne.viac}
      polozky={[
        { text: t.slovami, ikona: 'odrazky', akcia: () => (otvorene = 'slovami') },
        { text: t.ako, ikona: 'info', akcia: () => (otvorene = 'ako') },
        ...(riadok.hodnota ? [{ text: t.naPrehlade, ikona: riadok.hodnota === 'ano' ? ('fajka' as const) : ('zavriet' as const), akcia: () => void jadro().nastavenia.nastavZariadenie(KLUC_RIADKU, riadok.hodnota === 'ano' ? 'nie' : 'ano') }] : []),
      ]}
    />
  </header>

  <div class="stol {cast}" bind:this={platnoR} bind:clientWidth={w} bind:clientHeight={h} role="group" aria-label={htxt().hry['zahradka']!.nazov} data-kvapky={kvapky.length}>
    {#if nacitane && w > 0 && h > 0}
      <Scena {w} {h} {cast} obdobie={obdobi} zahony={kreslene} stoji={otvorene !== undefined}>
        {#each postavene as [id, m] (id)}
          {@const o = naMieste(id, m)}
          {#if stavia?.id === id}
            <button
              class="ozdoba {id} stavana" style:width="{o.v}px" style:height="{o.v}px" style:transform="translate({o.x - o.v / 2}px, {o.y - o.v * 0.93}px)" style:z-index="700" aria-label="{t.ozdoby[id]}. {t.kamChces}"
              onpointerdown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onpointermove={posunOzdobu} onkeydown={klavesOzdoby}
            ><img src={obrazokHry(id)} alt="" draggable="false" /></button>
          {:else}
            <span class="ozdoba {id}" style:width="{o.v}px" style:height="{o.v}px" style:transform="translate({o.x - o.v / 2}px, {o.y - o.v * 0.93}px)" style:z-index={Math.round((o.y / h) * 300)}>
              {#if id === 'lampas' && cast !== 'den'}<span class="svetlo"></span>{/if}
              <img src={obrazokHry(id)} alt={t.ozdoby[id]} draggable="false" />
            </span>
          {/if}
        {/each}

        {#each zahony as z (z.c.id)}
          {@const kv = z.rastie ? kvapiek(s, z.rastie) : 0}
          <button
            class="zahon" class:mieri={mieri === z.c.id}
            style:left="{z.x - z.v / 2}px" style:top="{z.y - z.v * 0.93}px" style:width="{z.v}px" style:height="{z.v}px" style:z-index={Math.round(z.y / h * 300)}
            data-zahon={z.c.id} data-kvapiek={kv}
            disabled={stavia !== undefined || (!z.rastie && z.c.id !== ja)}
            aria-label="{z.c.meno ? `${z.c.meno}: ` : ''}{z.rastie ? `${nazov(z.rastie.druh)}, ${t.stadia[stadium(kv) - 1]}. ${kv >= DORASTENA && z.c.id === ja ? t.obrat : t.poliat}` : `${t.zahon}${z.c.id === ja ? `. ${t.zasadit}` : ''}`}"
            onclick={() => (!z.rastie ? (otvorene = 'semienka') : kv >= DORASTENA && z.c.id === ja ? void ober() : void polej(z))}
          >
            {#if z.rastie}
              <span class="kvetinac">{#key z.rastie.cislo}<Rastlinka druh={z.rastie.druh} kvapiek={kv} oneskorenie={z.i * 1.3} />{/key}</span>
            {/if}
          </button>
          {#if z.c.meno}
            <span class="meno" class:moje={z.c.id === ja} style:transform="translate({z.x}px, {z.y + z.rx * 0.5}px) translateX(-50%)" style:max-width="{Math.min(w * 0.46, Math.max(92, z.v))}px" aria-hidden="true">
              <Znak meno={z.c.meno} farba={z.c.farba} zviera={z.c.zviera} velkost={24} /><span>{z.c.meno}</span>
            </span>
          {/if}
        {/each}
        <span class="kvapky" bind:this={kvapkuje}></span>
      </Scena>

      <button class="roh album" bind:this={albumTl} onclick={() => (otvorene = 'album')}><img src={obrazokHry('tulipan-4')} alt="" /><span>{t.album}</span></button>
      <button class="roh ozd" onclick={() => (otvorene = 'ozdoby')}><img src={obrazokHry('budka')} alt="" /><span>{t.ozdobyNazov}</span>{#if ozdoby.some((o) => !(o in s.ozdoby))}<i></i>{/if}</button>
      <img class="krhla" class:vidno={leje || taha?.pohol} bind:this={krhla} src={obrazokHry('krhla')} alt="" draggable="false" style:width="{K}px" style:transform={taha ? `translate(${taha.x - K / 2}px, ${taha.y - K / 2}px) rotate(${mieri ? -16 : 0}deg)` : null} />
    {/if}
    <canvas class="iskry" {@attach pripojIskry} aria-hidden="true"></canvas>
  </div>

  {#if nacitane}
    <div class="dole harok">
      {#if stavia}
        {@const id = stavia.id}
        <p>{t.kamChces}</p>
        {#if id in s.ozdoby}<button class="tl" onclick={() => odloz(id)}>{t.odlozit}</button>{/if}
        <button class="tl hlavne" onclick={dostav}>{txt().spolocne.hotovo}</button>
      {:else if ja === undefined}
        <p>{t.ozdobyDalsie}</p>
      {:else if !mojaR}
        <p>{t.prazdny}</p>
        <button class="tl hlavne" onclick={() => (otvorene = 'semienka')}>{t.zasadit}</button>
      {:else}
        <button class="nadoba" class:prazdna={kvapky.length === 0} class:vonku={leje || taha?.pohol} aria-label="{t.krhla(kvapky.length)}. {t.poliat}" onpointerdown={chyt} onpointermove={tahaj} onpointerup={pust} onpointercancel={pust} onclick={tukni}>
          <img src={obrazokHry('krhla')} alt="" draggable="false" />
          <span class="zasoba" aria-hidden="true">{#each kvapky.slice(0, 5) as k (k)}<svg viewBox="0 0 12 16"><path d="M6 .8C8 4.3 11 7.2 11 10.300a5 5 0 0 1-10 0C1 7.2 4 4.3 6 .8Z" /><path class="lesk" d="M3.4 9.200c0 1.9.9 3 2.2 3.4" /></svg>{/each}</span>
        </button>
        {#if nova}
          {@const id = nova}
          <p>{t.novaOzdoba(t.ozdoby[id])}</p>
          <button class="tl hlavne" onclick={() => postav(id)}>{t.postavit}</button>
        {:else if dorastla(mojaR)}
          <p>{t.dorastla}</p>
          <button class="tl hlavne" disabled={polieva} onclick={ober}>{t.obrat}</button>
        {:else}
          <p>{kvapky.length > 0 ? t.potiahni : t.bezKvapky}</p>
        {/if}
      {/if}
    </div>
  {/if}
  <p class="len-citacka" role="status">{sprava}</p>
</div>

{#if otvorene && nacitane}
  <Okna
    co={otvorene} zavri={() => (otvorene = undefined)} {s} {ludia} {ja} {ozdoby} maKvapku={kvapky.length > 0} {zasad} {postav} {odloz}
    polej={(clen) => {
      otvorene = undefined
      const z = zahony.find((x) => x.c.id === clen)
      if (z) void polej(z)
    }}
  />
{/if}

<style>
  .zahradka {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    min-height: 0;
    padding: calc(var(--hore) + 8px) calc(8px + var(--vpravo)) calc(var(--dole) + 8px) calc(8px + var(--vlavo));
  }
  header {
    position: relative;
    z-index: 4;
    display: flex;
    align-items: center;
    gap: 2px;
    min-height: 52px;
    padding: 4px;
    border-radius: 18px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  h1 {
    flex: 1;
    min-width: 0;
    padding-left: 2px;
    font-size: min(var(--p-4), 6.4vw);
    line-height: 1.15;
  }
  .stol {
    --svetlo: none;
    position: relative;
    /* Ponuka z hlavičky musí ostať nad tlačidlami v rohoch. */
    isolation: isolate;
    flex: 1;
    min-height: 200px;
    border-radius: 22px;
    background: var(--papier-2);
    box-shadow: var(--tien-2);
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .vecer {
    --svetlo: brightness(0.96) saturate(1.05) sepia(0.16);
  }
  .noc {
    --svetlo: brightness(0.68) saturate(0.82) hue-rotate(6deg);
  }
  .zahon {
    position: absolute;
    padding: 0;
    border: 0;
    border-radius: 40% 40% 24px 24px;
    background: none;
    touch-action: manipulation;
  }
  .zahon::before {
    position: absolute;
    inset: 62% 2% -12%;
    border-radius: 50%;
    background: radial-gradient(rgb(255 250 200 / 0.85), rgb(255 240 150 / 0) 70%);
    opacity: 0;
    transition: opacity var(--pohyb);
    content: '';
  }
  .mieri::before {
    opacity: 1;
  }
  .zahon:focus-visible,
  .ozdoba:focus-visible {
    outline: 3px solid #fff;
    outline-offset: 2px;
    box-shadow: 0 0 0 6px var(--pero);
  }
  .kvetinac {
    position: absolute;
    inset: 0;
    transform-origin: 50% 97%;
  }
  /* Mená sú nad rastlinkami, aby ich vyššia vpredu nezakryla. */
  .meno {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 350;
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 2px 10px 2px 3px;
    border-radius: 99px;
    background: var(--papier);
    box-shadow: 0 1px 2px rgb(20 40 10 / 0.35), 0 3px 8px rgb(20 40 10 / 0.22);
    color: var(--text);
    font-size: min(var(--p-2), 5vw);
    font-weight: 600;
    line-height: 1.2;
    white-space: nowrap;
    pointer-events: none;
  }
  .meno > span:last-child {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .moje {
    box-shadow: 0 0 0 2px var(--pero), 0 3px 8px rgb(20 40 10 / 0.3);
  }
  .ozdoba {
    position: absolute;
    top: 0;
    left: 0;
    padding: 0;
    border: 0;
    border-radius: 18px;
    background: none;
    pointer-events: none;
  }
  .ozdoba::before {
    position: absolute;
    inset: 78% 6% -7%;
    border-radius: 50%;
    background: radial-gradient(rgb(20 44 10 / 0.42), rgb(20 44 10 / 0) 68%);
    content: '';
  }
  .motyle::before {
    display: none;
  }
  .ozdoba img {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    filter: var(--svetlo);
    -webkit-user-drag: none;
  }
  .noc .lampas img,
  .vecer .lampas img {
    filter: brightness(1.05);
  }
  .svetlo {
    position: absolute;
    inset: -70% -90% -40%;
    border-radius: 50%;
    background: radial-gradient(rgb(255 220 130 / 0.8), rgb(255 196 90 / 0.32) 34%, rgb(255 180 60 / 0) 66%);
    animation: plamen calc(var(--pohyb) * 15) ease-in-out infinite alternate;
  }
  .stavana {
    outline: 3px dashed #fff;
    outline-offset: 4px;
    cursor: grab;
    pointer-events: auto;
    touch-action: none;
  }
  .kvapky {
    position: absolute;
    inset: 0;
    z-index: 650;
    pointer-events: none;
  }
  .kvapky :global(.kvap) {
    position: absolute;
    top: 0;
    left: 0;
    width: 9px;
    height: 12px;
    border-radius: 60% 60% 50% 50% / 80% 80% 40% 40%;
    background: radial-gradient(circle at 35% 62%, #d9f3ff 12%, #62bdf4 48%, #2b86d6);
  }
  .krhla {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 6;
    opacity: 0;
    filter: saturate(var(--cs)) drop-shadow(0 8px 7px rgb(10 30 10 / 0.32));
    transform-origin: 60% 50%;
    pointer-events: none;
  }
  .krhla.vidno {
    opacity: 1;
  }
  .iskry {
    position: absolute;
    inset: 0;
    z-index: 8;
    width: 100%;
    height: 100%;
    filter: var(--cf);
    pointer-events: none;
  }
  .roh {
    position: absolute;
    top: 10px;
    z-index: 5;
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 44px;
    max-width: calc(50% - 14px);
    padding: 3px 13px 3px 5px;
    border: 0;
    border-radius: 99px;
    background: var(--lesk), var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--text);
    font-size: min(var(--p-2), 4.6vw);
    font-weight: 600;
    line-height: 1.1;
    transition: transform var(--rychlo) var(--krivka);
  }
  .roh span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .roh:active {
    transform: scale(0.95);
  }
  .roh img {
    flex: none;
    width: 36px;
    height: 36px;
    filter: var(--cf);
  }
  /* „Украшения“ a „Decorations“ sú dlhšie než „Album“, na úzkom telefóne dostanú viac miesta. */
  .album {
    left: 10px;
    max-width: calc(44% - 14px);
  }
  .ozd {
    right: 10px;
    max-width: calc(56% - 14px);
  }
  .roh i {
    position: absolute;
    top: 0;
    right: 4px;
    width: 12px;
    height: 12px;
    border: 2px solid var(--papier);
    border-radius: 50%;
    background: var(--pero);
  }
  .dole {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 12px;
    min-height: 80px;
    padding: 8px 14px 8px 10px;
    border-radius: 22px;
  }
  .dole p {
    flex: 1 1 8rem;
    padding-left: 4px;
    font-size: min(var(--p-3), 6.4vw);
    line-height: 1.35;
    text-wrap: balance;
  }
  .dole .tl {
    min-height: 50px;
    border-radius: 16px;
  }
  .nadoba {
    position: relative;
    flex: none;
    width: 88px;
    height: 64px;
    padding: 0;
    border: 0;
    border-radius: 18px;
    background: radial-gradient(120% 100% at 30% 0, #e6f5ff, #b9def5);
    box-shadow: var(--hrana), var(--tien-1);
    cursor: grab;
    touch-action: none;
  }
  .nadoba img {
    position: absolute;
    top: 3px;
    left: 4px;
    width: 58px;
    filter: var(--cf);
    transition: opacity 0.15s, transform var(--rychlo) var(--krivka);
    -webkit-user-drag: none;
  }
  .nadoba:active img {
    transform: scale(0.94);
  }
  .prazdna {
    background: var(--papier-2);
  }
  .vonku img {
    opacity: 0;
  }
  .zasoba {
    position: absolute;
    top: 50%;
    right: 6px;
    display: grid;
    grid-auto-flow: column;
    grid-template-rows: repeat(3, auto);
    gap: 2px;
    transform: translateY(-50%);
  }
  .zasoba svg {
    display: block;
    width: 11px;
    fill: #2f8fdc;
    filter: var(--cf);
  }
  .lesk {
    fill: none;
    stroke: #d6f0ff;
    stroke-width: 1.4;
    stroke-linecap: round;
  }
  @keyframes plamen {
    to {
      opacity: 0.72;
      transform: scale(0.96);
    }
  }
  /* Telefón naležato: záhrada na celú výšku, ovládanie vedľa nej. */
  @media (max-height: 480px) and (min-width: 560px) {
    .zahradka {
      display: grid;
      grid-template: auto 1fr / minmax(0, 1fr) 15.5rem;
    }
    .stol {
      grid-row: 1 / 3;
      grid-column: 1;
    }
    header,
    .dole {
      grid-column: 2;
    }
    .dole {
      align-content: center;
      justify-content: center;
    }
    .dole p {
      flex-basis: 100%;
      text-align: center;
    }
  }
  @media (min-width: 900px) {
    .zahradka {
      padding: 14px 20px 16px 8px;
    }
  }
</style>
