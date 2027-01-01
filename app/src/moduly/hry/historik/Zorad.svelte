<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zoraď dejiny: kartu udalosti človek vloží ťahaním alebo ťuknutím medzi karty, ktoré už na osi ležia. Chyba sa netrestá,
     karta si na správne miesto preletí sama a povie svoj rok. -->
<script lang="ts">
  import { onMount, tick, untrack } from 'svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety, vybuchZ } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import Odznova from '../objavy/Odznova.svelte'
  import { rozrobene } from '../objavy/rozrobene'
  import { animuj, malyPohyb } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import Kresbicka from './Kresbicka.svelte'
  import { hviezdyZa, jeSpravne, type Kolo, rozdaj, rozdajVsetko, spravneMiesto, type Udalost, ZIVOTY } from './logika'
  import { postup } from './postup.svelte'
  import type { ObsahHistorika } from './typy'

  let { obsah, kolo, dalsie, spat }: { obsah: ObsahHistorika; /** Bez kola je to hra bez konca. */ kolo?: Kolo | undefined; dalsie?: (() => void) | undefined; spat: () => void } = $props()
  const t = $derived(htxt().historik)

  const nove = () => (kolo ? rozdaj(kolo, nahodaZo(novyZarodok())) : rozdajVsetko(nahodaZo(novyZarodok())))
  interface NaOsi {
    readonly os: readonly Udalost[]
    readonly balik: readonly Udalost[]
    readonly chyb: number
    readonly polozenych: number
    readonly posledna: { readonly id: string; readonly dobre: boolean } | undefined
  }
  const naNovo = (): NaOsi => {
    const k = nove()
    return { os: k.slice(0, 1), balik: k.slice(1), chyb: 0, polozenych: 0, posledna: undefined }
  }
  const kluc = untrack(() => `zorad-${kolo?.id ?? 'bez-konca'}`)
  const prve = untrack(() => rozrobene.vezmi<NaOsi>(kluc) ?? naNovo())
  let os = $state.raw(prve.os)
  let balik = $state.raw(prve.balik)
  let chyb = $state(prve.chyb)
  let polozenych = $state(prve.polozenych)
  let posledna = $state.raw(prve.posledna)
  let otvorena = $state<string>()
  let koniec = $state(false)
  let rekord = $state(false)
  let zamknute = $state(false)
  const karta = $derived(balik[0])
  const spolu = $derived(kolo ? kolo.pocet - 1 : 0)

  const rok = (u: Udalost): string => {
    const r = u.rok < 0 ? t.predKr(-u.rok) : String(u.rok)
    return u.asi ? t.asi(r) : r
  }
  const popis = (u: Udalost) => obsah.udalosti[u.id]!

  let pult = $state<HTMLElement>()
  let zoznam = $state<HTMLElement>()
  const riadok = (id: string) => zoznam?.querySelector<HTMLElement>(`[data-id="${id}"]`)

  async function vlozNa(i: number) {
    const u = karta
    if (!u || zamknute) return
    zamknute = true
    const dobre = jeSpravne(os, i, u)
    const odkial = pult?.getBoundingClientRect()
    if (!dobre) {
      chyb++
      zahraj('zle')
      await animuj(pult, [{ translate: `${dx}px ${dy}px` }, { translate: `${dx - 9}px ${dy}px` }, { translate: `${dx + 9}px ${dy}px` }, { translate: `${dx - 5}px ${dy}px` }, { translate: `${dx}px ${dy}px` }], { duration: 260, easing: 'linear' })
    }
    const kam = dobre ? i : spravneMiesto(os, u)
    os = os.toSpliced(kam, 0, u)
    balik = balik.slice(1)
    posledna = { id: u.id, dobre }
    otvorena = u.id
    dx = dy = 0
    nad = undefined
    if (dobre) polozenych++
    await tick()
    const r = riadok(u.id)
    r?.scrollIntoView({ block: 'center', behavior: malyPohyb() ? 'auto' : 'smooth' })
    const kde = r?.getBoundingClientRect()
    if (kde && odkial) void animuj(r, [{ transform: `translate(${odkial.left - kde.left}px, ${odkial.top - kde.top}px) scale(1.04)`, zIndex: 9 }, { transform: 'none', zIndex: 9 }], { duration: dobre ? 320 : 620 })
    if (dobre) {
      if (u.ticha) zahraj('poloz')
      else {
        zahraj('bod', polozenych % 7)
        setTimeout(() => vybuchZ(riadok(u.id)?.querySelector('.obrazok'), { pocet: 12, sila: 130 }), 300)
      }
    } else zahraj('poloz')
    zamknute = false
    if (balik.length === 0 || (!kolo && chyb >= ZIVOTY)) setTimeout(zaver, u.ticha || !dobre ? 1500 : 1000)
  }
  let odisiel = false
  function zaver() {
    if (koniec) return
    koniec = true
    // Kto medzitým odišiel, tomu sa kolo zapíše bez konfiet na inej obrazovke.
    if (odisiel) return void (kolo ? postup.kolo(kolo.id, hviezdyZa(chyb)) : postup.bezKonca(polozenych))
    if (kolo) {
      postup.kolo(kolo.id, hviezdyZa(chyb))
      if (chyb <= 2) (zahrajSilno('vyhra'), konfety())
      else zahraj('hviezda')
    } else {
      rekord = postup.bezKonca(polozenych)
      if (rekord) (zahrajSilno('vyhra'), konfety())
      else zahraj('hviezda')
    }
  }
  function nastav(x: NaOsi) {
    ;({ os, balik, chyb, polozenych, posledna } = x)
    otvorena = undefined
    koniec = rekord = false
  }
  function odznova() {
    const pred = { os, balik, chyb, polozenych, posledna }
    nastav(naNovo())
    return () => nastav(pred)
  }

  // ── Ťahanie ──
  let dx = $state(0)
  let dy = $state(0)
  let taha = $state(false)
  let nad = $state<number>()
  let zaciatok: { x: number; y: number; id: number } | undefined
  let posuv = 0
  let prst = { x: 0, y: 0 }
  function najdiMedzeru() {
    if (!zoznam) return
    const o = zoznam.getBoundingClientRect()
    if (prst.x < o.left - 30 || prst.x > o.right + 30 || prst.y < o.top - 40 || prst.y > o.bottom + 8) return void (nad = undefined)
    let [naj, kto] = [1e9, 0]
    zoznam.querySelectorAll<HTMLElement>('.medzera').forEach((m, i) => {
      const r = m.getBoundingClientRect()
      const d = Math.abs(r.top + r.height / 2 - prst.y)
      if (d < naj) [naj, kto] = [d, i]
    })
    if (nad !== kto) {
      nad = kto
      navigator.vibrate?.(6)
    }
  }
  function posuvaj() {
    if (!taha || !zoznam) return
    const o = zoznam.getBoundingClientRect()
    const [h, d] = [prst.y - o.top, o.bottom - prst.y]
    if (h < 64 && h > -60) zoznam.scrollTop -= (64 - Math.max(0, h)) * 0.16
    else if (d < 64 && d > -6) zoznam.scrollTop += (64 - Math.max(0, d)) * 0.16
    najdiMedzeru()
    posuv = requestAnimationFrame(posuvaj)
  }
  function dole(e: PointerEvent) {
    if (!karta || zamknute || (e.pointerType === 'mouse' && e.button !== 0)) return
    zaciatok = { x: e.clientX, y: e.clientY, id: e.pointerId }
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
  }
  function pohyb(e: PointerEvent) {
    if (!zaciatok || zaciatok.id !== e.pointerId) return
    dx = e.clientX - zaciatok.x
    dy = e.clientY - zaciatok.y
    prst = { x: e.clientX, y: e.clientY }
    if (!taha && Math.hypot(dx, dy) > 7) {
      taha = true
      zahraj('vyber')
      posuv = requestAnimationFrame(posuvaj)
    }
  }
  function hore(e: PointerEvent) {
    if (!zaciatok || zaciatok.id !== e.pointerId) return
    zaciatok = undefined
    cancelAnimationFrame(posuv)
    const bola = taha
    taha = false
    if (bola && nad !== undefined && e.type === 'pointerup') return void vlozNa(nad)
    const [x, y] = [dx, dy]
    dx = dy = 0
    nad = undefined
    if (bola) void animuj(pult, [{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: 260 })
  }
  onMount(() => () => {
    odisiel = true
    cancelAnimationFrame(posuv)
    // Dohrané alebo nezačaté kolo sa nabudúce rozdá znova.
    const dohrane = koniec || balik.length === 0 || (!kolo && chyb >= ZIVOTY)
    rozrobene.nechaj(kluc, dohrane || os.length < 2 ? undefined : ({ os, balik, chyb, polozenych, posledna } satisfies NaOsi))
  })
  const menoMedzery = (i: number) => (i === 0 ? t.pred(popis(os[0]!).nazov) : i === os.length ? t.za(popis(os[i - 1]!).nazov) : t.medzi(popis(os[i - 1]!).nazov, popis(os[i]!).nazov))
</script>

<div class="zorad" class:koniec>
  <div class="os" bind:this={zoznam} class:taha>
    {#each os as u, i (u.id)}
      <button type="button" class="medzera" class:nad={nad === i} disabled={koniec || !karta} aria-label={menoMedzery(i)} onclick={() => void vlozNa(i)}><span>{#if i === 0}{t.skorNezTo}{:else}<IkonaHry meno="plus" velkost={18} />{/if}</span></button>
      <button type="button" class="udalost" class:nova={posledna?.id === u.id} class:zle={posledna?.id === u.id && !posledna.dobre} data-id={u.id} aria-expanded={otvorena === u.id} onclick={() => (otvorena = otvorena === u.id ? undefined : u.id)}>
        <span class="obrazok"><Kresbicka meno={u.kresba} farba={u.farba} /></span>
        <span class="text"><b class="cisla">{rok(u)}</b><span>{popis(u).nazov}</span>{#if otvorena === u.id}<small>{popis(u).text}</small>{/if}</span>
      </button>
    {/each}
    <button type="button" class="medzera" class:nad={nad === os.length} disabled={koniec || !karta} aria-label={menoMedzery(os.length)} onclick={() => void vlozNa(os.length)}><span>{t.neskorNezTo}</span></button>
  </div>
  <div class="spodok">
    {#if koniec}
      <section class="harok zaver">
        {#if kolo}
          <p class="hviezdy" role="img" aria-label={t.hviezd(hviezdyZa(chyb))}>{#each [1, 2, 3] as h (h)}<svg viewBox="0 0 24 24" class:ma={hviezdyZa(chyb) >= h}><path d="M12 2.6 14.9 8.7l6.7.9-4.900 4.600 1.200 6.600L12 17.600l-5.900 3.200 1.200-6.600L2.400 9.600l6.700-.9Z" /></svg>{/each}</p>
          <h2>{chyb === 0 ? t.bezChyby : t.osJeHotova}</h2>
        {:else}
          <h2>{t.polozil(polozenych)}</h2>
          <p class="male">{rekord ? t.novyRekord : t.rekord(postup.rekord)}</p>
        {/if}
        <div class="dvojica">
          <button type="button" class="tl" onclick={() => (nastav(naNovo()), zahraj('zamiesaj'))}>{htxt().objavy.esteRaz}</button>
          {#if dalsie}<button type="button" class="tl hlavne" onclick={dalsie}>{t.dalsieKolo}</button>{:else}<button type="button" class="tl hlavne" onclick={spat}>{htxt().objavy.hotovo}</button>{/if}
        </div>
      </section>
    {:else if karta}
      <div class="stav">
        <span class="stitok">{#if kolo}{t.zKariet(os.length, spolu)}{:else}<span class="srdcia" role="img" aria-label={t.pokusov(ZIVOTY - chyb)}>{#each { length: ZIVOTY } as _, i (i)}<svg viewBox="0 0 24 22" class:prec={i >= ZIVOTY - chyb}><path d="M12 21C3 14 1 9 2.500 5 4.500.500 10 .5 12 5 14 .5 19.500.500 21.500 5 23 9 21 14 12 21Z" /></svg>{/each}</span><b class="cisla">{polozenych}</b>{/if}</span>
        <span class="stitok vyzva" aria-live="polite">{#if posledna && !posledna.dobre}{t.skoroTam}{:else if posledna}{t.sedi}{:else}{t.kamPatri}{/if}</span>
        <Odznova zacate={os.length > 1} zacni={odznova} vypnute={zamknute || (!kolo && chyb >= ZIVOTY)} />
      </div>
      {#key karta.id}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="pult" class:taha style:translate="{dx}px {dy}px" bind:this={pult} onpointerdown={dole} onpointermove={pohyb} onpointerup={hore} onpointercancel={hore}>
          <span class="obrazok"><Kresbicka meno={karta.kresba} farba={karta.farba} /></span>
          <span class="text"><span class="nazov" aria-live="polite">{popis(karta).nazov}</span></span>
          <svg class="chyt" viewBox="0 0 12 20" aria-hidden="true">{#each [3, 10, 17] as y (y)}<circle cx="3" cy={y} r="1.700" /><circle cx="9" cy={y} r="1.700" />{/each}</svg>
        </div>
      {/key}
    {/if}
  </div>
</div>

<style>
  .zorad {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .os {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    padding: 4px 6px 10px;
    border-radius: 24px;
    background:
      linear-gradient(90deg, transparent 48px, oklch(70% calc(0.09 * var(--cs)) 75) 48px, oklch(58% calc(0.09 * var(--cs)) 65) 53px, transparent 53px),
      linear-gradient(var(--papier-2), var(--papier-2));
    box-shadow: var(--vtlacene, inset 0 1px 4px #0002);
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .os > * {
    flex: none;
  }
  .os::before,
  .os::after {
    content: '';
    margin: auto;
  }
  .medzera {
    display: flex;
    align-items: center;
    width: 100%;
    min-height: 44px;
    padding: 0 0 0 30px;
    border: 0;
    background: none;
    color: var(--text);
    transition: min-height var(--rychlo) ease-out;
  }
  .medzera span {
    display: grid;
    place-items: center;
    min-width: 30px;
    height: 30px;
    margin-left: 0;
    padding: 0 6px;
    border: 2px solid oklch(66% calc(0.1 * var(--cs)) 72);
    border-radius: 99px;
    background: var(--papier);
    font-size: 0.8125rem;
    font-weight: 640;
  }
  .medzera:has(+ .udalost):first-child span,
  .medzera:last-child span {
    padding: 0 14px;
  }
  .medzera:hover:not(:disabled) span {
    border-color: var(--pero);
    background: var(--pero-jemne);
  }
  .medzera:disabled {
    visibility: hidden;
  }
  .koniec .medzera {
    min-height: 10px;
  }
  .medzera.nad {
    min-height: 84px;
  }
  .medzera.nad span {
    width: calc(100% - 10px);
    height: 68px;
    margin-left: -24px;
    border: 3px dashed var(--pero);
    border-radius: 18px;
    background: var(--pero-jemne);
  }
  .udalost,
  .pult {
    display: flex;
    gap: 12px;
    align-items: center;
    padding: 7px 14px 7px 7px;
    border: 0;
    border-radius: 20px;
    background: var(--papier);
    color: var(--text);
    box-shadow: var(--hrana), var(--tien-1);
    text-align: left;
  }
  .udalost {
    position: relative;
  }
  .nova {
    box-shadow: 0 0 0 3px #3aa76a, var(--tien-2);
  }
  .zle {
    box-shadow: 0 0 0 3px #e0955a, var(--tien-2);
  }
  .obrazok {
    flex: none;
    width: 82px;
    height: 66px;
    border-radius: 14px;
    overflow: hidden;
  }
  .text {
    display: grid;
    gap: 1px;
    min-width: 0;
    line-height: 1.22;
  }
  .text b {
    font-size: 1.1875rem;
    font-weight: 760;
  }
  .text small {
    margin-top: 3px;
    color: var(--text-2);
    font-size: 0.875rem;
    line-height: 1.35;
    text-wrap: pretty;
  }
  .spodok {
    display: grid;
    flex: none;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    align-content: end;
  }
  .stav {
    display: flex;
    gap: 6px;
    align-items: center;
    justify-content: space-between;
  }
  .stav .stitok {
    flex: none;
  }
  /* Pri tlačidle Odznova sa dlhšia veta na úzkom telefóne zalomí. */
  .stav .vyzva {
    flex: 0 1 auto;
    min-width: 0;
    border-radius: 20px;
    text-align: center;
  }
  .stitok {
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 5px 14px;
    border-radius: 99px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    font-size: 0.9375rem;
    font-weight: 600;
    line-height: 1.25;
  }
  .srdcia {
    display: flex;
    gap: 3px;
  }
  .srdcia svg {
    width: 19px;
    fill: #ee5a62;
  }
  .srdcia .prec {
    fill: var(--stlacene);
  }
  .pult {
    position: relative;
    z-index: 6;
    min-height: 104px;
    padding: 9px 14px 9px 9px;
    border-radius: 24px;
    box-shadow: var(--hrana), var(--tien-3, var(--tien-2));
    cursor: grab;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
  }
  .pult .obrazok {
    width: 124px;
    height: 88px;
    border-radius: 17px;
  }
  .pult .text {
    flex: 1;
    min-width: 0;
  }
  .nazov {
    font-size: min(1.1875rem, 5.2vw);
    font-weight: 700;
    text-wrap: balance;
    overflow-wrap: break-word;
  }
  .pult.taha {
    opacity: 0.94;
    rotate: -1.5deg;
    scale: 0.88;
    cursor: grabbing;
    pointer-events: auto;
  }
  .chyt {
    flex: none;
    width: 12px;
    fill: var(--text-3);
  }
  @media (prefers-reduced-motion: no-preference) {
    .pult:not(.taha) {
      animation: pride var(--pohyb) cubic-bezier(0.2, 0.9, 0.3, 1.15);
    }
  }
  @keyframes pride {
    from {
      opacity: 0;
      transform: translateY(40px);
    }
  }
  .zaver {
    display: grid;
    gap: 8px;
    justify-items: center;
    padding: 14px 16px 16px;
    border-radius: 24px;
    text-align: center;
  }
  .zaver h2,
  .zaver p {
    margin: 0;
  }
  .hviezdy {
    display: flex;
    gap: 6px;
  }
  .hviezdy svg {
    width: 46px;
    height: 46px;
    fill: var(--papier-2);
    stroke: var(--text-3);
    stroke-linejoin: round;
  }
  .hviezdy .ma {
    fill: #ffc93d;
    stroke: #c98a0b;
  }
  .dvojica {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    width: 100%;
  }
  .dvojica .tl {
    flex: 1 1 130px;
  }
  /* Najužší telefón: dlhé slovo na karte sa zmestí vedľa menšieho obrázka. */
  @media (max-width: 359px) {
    .pult {
      gap: 9px;
      padding-right: 10px;
    }
    .pult .obrazok {
      width: 98px;
      height: 74px;
    }
    .pult .nazov {
      font-size: min(1.1875rem, 4.8vw);
    }
  }
  @media (max-height: 620px) and (max-width: 679px) {
    .stitok {
      padding: 4px 11px;
      font-size: 0.875rem;
    }
    .pult {
      min-height: 84px;
    }
    .pult .obrazok {
      width: 98px;
      height: 68px;
    }
  }
  /* Široký displej alebo telefón naležato: karta vedľa osi. */
  @media (min-width: 680px) {
    .zorad {
      flex-direction: row-reverse;
      gap: 12px;
      width: min(100%, 1040px);
      margin: 0 auto;
    }
    .spodok {
      align-content: center;
      width: min(42%, 380px);
    }
    .pult {
      flex-direction: column;
      align-items: stretch;
      padding: 10px 10px 16px;
    }
    .pult .obrazok {
      width: 100%;
      height: min(30vh, 210px);
    }
    .pult .text {
      padding: 0 10px;
      text-align: center;
    }
    .chyt {
      display: none;
    }
  }
</style>
