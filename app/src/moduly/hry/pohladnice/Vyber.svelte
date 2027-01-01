<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Úvod pohľadníc: navrchu moje rozrobené, pod nimi predlohy podľa príležitosti; tá, ktorá je v kalendári najbližšie, je prvá. -->
<script lang="ts">
  import Ikona from '../../../prvky/Ikona.svelte'
  import { malyPohyb } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { zahraj } from '../zvuky.svelte'
  import { type Karta, type Prilezitost, sirka, type VlastnaNalepka, vyska } from './logika'
  import { nahladKarty } from './nahlady'
  import { poradiePrilezitosti, PREDLOHY } from './predlohy'

  let { karty, vlastne, predloha, zacni, otvor, zmaz }: {
    karty: readonly Karta[]
    vlastne: readonly VlastnaNalepka[]
    predloha: (p: Prilezitost, i: number, id: string) => Karta
    zacni: (p: Prilezitost, i: number) => void
    otvor: (k: Karta) => void
    zmaz: (k: Karta) => void
  } = $props()

  const t = $derived(htxt().pohladnice)
  const poradie = poradiePrilezitosti(new Date())
  let vyber = $state<HTMLElement>()
  function skoc(p: Prilezitost) {
    zahraj('vyber')
    const s = vyber?.querySelector(`[data-pre="${p}"]`)
    s?.scrollIntoView({ behavior: malyPohyb() ? 'auto' : 'smooth', block: 'start' })
    s?.querySelector('button')?.focus({ preventScroll: true })
  }
</script>

{#snippet pohladnica(k: Karta, popis: string, klik: () => void)}
  <button type="button" class="karta" style:--p={sirka(k) / vyska(k)} aria-label={popis} onclick={klik}>{#key k}<canvas {@attach nahladKarty(k, vlastne)} aria-hidden="true"></canvas>{/key}</button>
{/snippet}

<div class="vyber" bind:this={vyber}>
  <!-- Skok k príležitosti; prázdna je tak po ruke bez dlhého posúvania. -->
  <div class="skoky">{#each poradie as p (p)}<button type="button" onclick={() => skoc(p)}>{t.prilezitosti[p]}</button>{/each}</div>
  {#if karty.length > 0}
    <section>
      <h2>{t.moje}</h2>
      <div class="rad">
        {#each karty as k, i (k.id)}
          <div class="moja">
            {@render pohladnica(k, t.rozrobena(t.prilezitosti[k.pre], i + 1), () => otvor(k))}
            <button type="button" class="kos" aria-label={t.zmazatKartu(t.rozrobena(t.prilezitosti[k.pre], i + 1))} onclick={() => zmaz(k)}><span><Ikona meno="kos" velkost={19} /></span></button>
          </div>
        {/each}
      </div>
      {#if karty.length > 8}<p class="male tlmene">{t.ostava}</p>{/if}
    </section>
  {/if}
  {#each poradie as p (p)}
    <section data-pre={p}>
      <h2>{t.prilezitosti[p]}</h2>
      <div class="rad">{#each PREDLOHY[p] as _, i (i)}{@render pohladnica(predloha(p, i, `${p}${i}`), t.predloha(t.prilezitosti[p], i + 1), () => zacni(p, i))}{/each}</div>
    </section>
  {/each}
</div>

<style>
  .vyber {
    display: grid;
    gap: 18px;
    padding: 6px 0 20px;
  }
  .skoky {
    display: flex;
    gap: 8px;
    margin-bottom: -6px;
    padding: 4px 8px 10px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .skoky::-webkit-scrollbar {
    display: none;
  }
  .skoky button {
    flex: none;
    min-height: 44px;
    padding: 0 15px;
    border: 0;
    border-radius: 22px;
    background: var(--lesk), var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text);
    font-size: 0.9375rem;
    font-weight: 560;
  }
  section {
    min-width: 0;
    scroll-margin-top: 8px;
  }
  h2 {
    padding: 0 8px 6px;
    font-size: var(--p-4);
  }
  /* Rad presahuje okraj, aby bolo vidno, že sa dá posunúť. */
  .rad {
    display: flex;
    gap: 14px;
    padding: 4px 8px 16px;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
    scroll-snap-type: x proximity;
  }
  .rad::-webkit-scrollbar {
    display: none;
  }
  .karta {
    position: relative;
    flex: none;
    height: clamp(176px, 34dvh, 262px);
    aspect-ratio: var(--p);
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: 7px;
    background: var(--papier-2);
    box-shadow:
      0 1px 2px oklch(20% 0.03 300 / 0.22),
      0 8px 18px -5px oklch(20% 0.03 300 / 0.36);
    scroll-snap-align: center;
    transition: transform var(--rychlo) var(--krivka);
  }
  .karta:active {
    transform: scale(0.97);
  }
  .karta:focus-visible {
    outline: 3px solid var(--pero);
    outline-offset: 3px;
  }
  @media (hover: hover) {
    .karta:hover {
      transform: translateY(-3px) rotate(-0.6deg);
    }
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    filter: var(--cf);
  }
  .moja {
    position: relative;
    flex: none;
  }
  .kos {
    position: absolute;
    right: -6px;
    bottom: -10px;
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--text-2);
  }
  .kos span {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
  }
  p {
    padding: 0 8px;
  }
  @media (min-width: 900px) {
    .rad {
      flex-wrap: wrap;
      overflow: visible;
    }
    .skoky {
      flex-wrap: wrap;
    }
  }
</style>
