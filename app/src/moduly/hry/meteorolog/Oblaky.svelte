<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Atlas desiatich druhov oblakov a hádanie, ktorý je na obrázku. -->
<script lang="ts">
  import { tick, untrack } from 'svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety } from '../iskry'
  import { nahodaZo, novyZarodok, zamiesaj } from '../nahoda'
  import { ukazDalej } from '../objavy/dalej'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { malyPohyb } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { type Oblak, OBLAKY, POSCHODIE } from './mraky'
  import ObrazOblaku from './ObrazOblaku.svelte'
  import type { ObsahMeteorologa } from './typy'

  let { obsah, hra = $bindable() }: { obsah: ObsahMeteorologa; hra: boolean } = $props()
  const t = $derived(htxt().meteorolog)
  let otvoreny = $state<Oblak>()
  const POSCHODIA = ['vysoke', 'stredne', 'nizke'] as const

  // ── Hádanie ──
  const KOL = 8
  const r = nahodaZo(novyZarodok())
  let poradie = $state.raw<readonly Oblak[]>([])
  let moznosti = $state.raw<readonly Oblak[]>([])
  let kolo = $state(0)
  let vybrany = $state<Oblak>()
  let spravne = $state(0)
  const teraz = $derived(poradie[kolo])
  const namiesaj = (o: Oblak) => zamiesaj([o, ...zamiesaj(OBLAKY.filter((x) => x !== o), r).slice(0, 2)], r)
  function zacni() {
    poradie = zamiesaj(OBLAKY, r).slice(0, KOL)
    kolo = spravne = 0
    vybrany = undefined
    moznosti = namiesaj(poradie[0]!)
  }
  $effect(() => {
    if (hra) untrack(zacni)
  })
  function hadaj(o: Oblak) {
    if (vybrany || !teraz) return
    vybrany = o
    if (o === teraz) {
      spravne++
      zahraj('bod', spravne)
      zbierka.objav('meteorolog', `oblak-${o}`)
    } else zahraj('zle')
  }
  function otvor(o: Oblak, karta: HTMLElement) {
    otvoreny = otvoreny === o ? undefined : o
    zbierka.objav('meteorolog', `oblak-${o}`)
    zahraj('otoc')
    // Otvorená karta je cez celú šírku a v nižšom riadku, text pod obrázkom by ostal pod okrajom.
    if (otvoreny) void tick().then(() => karta.scrollIntoView({ block: 'nearest', behavior: malyPohyb() ? 'auto' : 'smooth' }))
  }
  function dalej() {
    kolo++
    vybrany = undefined
    if (teraz) moznosti = namiesaj(teraz)
    else {
      zahrajSilno('vyhra', [30, 50])
      if (spravne >= KOL - 2) konfety()
    }
  }
</script>

{#snippet nazov(o: Oblak)}<b>{obsah.oblaky[o].nazov}</b><span class="male tlmene">{obsah.oblaky[o].ludovo}</span>{/snippet}

{#if hra}
  {#if teraz}
    {#key teraz}<div class="velky"><ObrazOblaku oblak={teraz} sirka={480} /></div>{/key}
    <section class="harok otazka">
      <p class="hlavicka"><span>{t.ktory}</span><span class="cisla">{kolo + 1}/{KOL}</span></p>
      <div class="moznosti">{#each moznosti as o (o)}<button type="button" disabled={!!vybrany} class:dobre={vybrany && o === teraz} class:zle={vybrany === o && o !== teraz} onclick={() => hadaj(o)}>{@render nazov(o)}</button>{/each}</div>
      {#if vybrany}<p class="text" role="status">{obsah.oblaky[teraz].text}</p><button type="button" class="tl hlavne" {@attach ukazDalej} onclick={dalej}>{htxt().objavy.dalej}</button>{/if}
    </section>
  {:else if poradie.length > 0}
    <section class="harok otazka vysledok"><h2 class="cisla">{spravne}/{KOL}</h2><p class="text">{t.hadanieHotove}</p><div class="dvojica"><button type="button" class="tl" onclick={() => (hra = false)}>{t.atlas}</button><button type="button" class="tl hlavne" onclick={zacni}>{htxt().objavy.esteRaz}</button></div></section>
  {/if}
{:else}
  <section class="harok uvod"><p>{t.atlasVeta}</p><button type="button" class="tl hlavne" onclick={() => ((hra = true), zahraj('vyber'))}><IkonaHry meno="hviezdicka" />{t.hadat}</button></section>
  {#each POSCHODIA as p (p)}
    <section>
      <h2 class="nadpis">{t.poschodia[p]}</h2>
      <ul>
        {#each OBLAKY.filter((o) => POSCHODIE[o] === p) as o (o)}
          <li class:cely={otvoreny === o}>
            <button type="button" class="harok karta" aria-expanded={otvoreny === o} onclick={(e) => otvor(o, e.currentTarget)}>
              <span class="obraz"><ObrazOblaku oblak={o} sirka={otvoreny === o ? 480 : 360} /></span>
              <span class="popis">{@render nazov(o)}{#if otvoreny === o}<span class="text">{obsah.oblaky[o].text}</span>{/if}</span>
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
{/if}

<style>
  h2,
  p {
    margin: 0;
  }
  .uvod {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
    padding: 14px 18px;
    border-radius: 22px;
    line-height: 1.35;
  }
  .uvod p {
    flex: 1 1 200px;
  }
  .nadpis {
    width: fit-content;
    margin: 4px 0 8px;
    padding: 4px 14px;
    border-radius: 99px;
    background: var(--papier);
    box-shadow: var(--tien-1);
    font-size: 0.9375rem;
    font-weight: 660;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    grid-auto-flow: dense;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .cely {
    grid-column: 1 / -1;
  }
  .karta {
    display: grid;
    width: 100%;
    max-width: 640px;
    padding: 6px 6px 10px;
    border: 0;
    border-radius: 22px;
    color: var(--text);
    text-align: left;
  }
  .obraz {
    display: block;
    aspect-ratio: 3 / 2;
    border-radius: 17px;
    overflow: hidden;
  }
  .popis {
    display: grid;
    gap: 1px;
    padding: 8px 8px 0;
    line-height: 1.25;
  }
  .text {
    padding-top: 4px;
    line-height: 1.4;
  }
  .velky {
    width: 100%;
    max-width: 720px;
    aspect-ratio: 3 / 2;
    max-height: 46vh;
    margin: 0 auto;
    border-radius: 24px;
    box-shadow: var(--tien-2);
    overflow: hidden;
  }
  .otazka {
    display: grid;
    gap: 10px;
    width: 100%;
    max-width: 720px;
    margin: 0 auto;
    padding: 14px 16px;
    border-radius: 24px;
  }
  .hlavicka {
    display: flex;
    justify-content: space-between;
    font-weight: 640;
  }
  .moznosti {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr));
    gap: 8px;
  }
  .moznosti button {
    display: grid;
    align-content: center;
    min-height: 56px;
    padding: 8px 14px;
    border: 3px solid transparent;
    border-radius: 18px;
    background: var(--papier-2);
    color: var(--text);
    line-height: 1.2;
    text-align: left;
  }
  .moznosti .dobre {
    border-color: #3fa85f;
  }
  .moznosti .zle {
    border-color: #d8674e;
    opacity: 0.8;
  }
  .vysledok {
    justify-items: center;
    text-align: center;
  }
  .vysledok h2 {
    font-size: 2rem;
  }
  .dvojica {
    display: flex;
    gap: 10px;
    width: min(100%, 380px);
  }
  .dvojica .tl {
    flex: 1;
  }
</style>
