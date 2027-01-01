<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Dvanásť remesiel: ktoré človek uhádol, tie sú farebné a majú príbeh, ostatné sú len tieň a vedú do hry s nástrojmi. -->
<script lang="ts">
  import Okno from '../../../prvky/Okno.svelte'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { obrazokHry } from '../obrazky'
  import { htxt } from '../texty.svelte'
  import { zahraj } from '../zvuky.svelte'
  import { REMESLA, type Remeslo } from './KresbaNastroja.svelte'
  import type { ObsahRemesiel } from './typy'

  let { obsah, hadat }: { obsah: ObsahRemesiel; hadat: () => void } = $props()
  const t = $derived(htxt().remeselnik)
  let otvorene = $state<Remeslo>()
  const ma = (c: Remeslo) => zbierka.ma('remeselnik', c)
</script>

<section class="harok">
  <h2><img src={obrazokHry(REMESLA.every(ma) ? 'titul-odznak' : 'titul-zbierka')} alt="" draggable="false" />{htxt().objavy.objavene(REMESLA.filter(ma).length, REMESLA.length)}</h2>
  <ul>
    {#each REMESLA as c (c)}
      <li><button type="button" class:je={ma(c)} aria-label={ma(c) ? undefined : t.nastroje} onclick={() => (ma(c) ? (zahraj('vyber'), (otvorene = c)) : hadat())}>
        <span class="obr"><img src={obrazokHry(`remeslo-${c}`)} alt="" loading="lazy" decoding="async" draggable="false" /></span>
        <span class="meno">{ma(c) ? obsah.remesla[c].nazov : '?'}</span>
      </button></li>
    {/each}
  </ul>
</section>

{#if otvorene}
  {@const r = obsah.remesla[otvorene]}
  <Okno nadpis={r.nazov} zavri={() => (otvorene = undefined)}>
    <div class="karta">
      <figure class="obr"><img src={obrazokHry(`remeslo-${otvorene}`)} alt="" draggable="false" /></figure>
      <p><b>{r.nastroj}</b> {r.text}</p>
    </div>
  </Okno>
{/if}

<style>
  section {
    display: grid;
    gap: 10px;
    padding: 12px;
    border-radius: 26px;
  }
  h2 {
    display: flex;
    gap: 10px;
    align-items: center;
    margin: 0 4px;
    font-size: var(--p-3);
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(max(92px, 15%), 1fr));
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li button {
    display: grid;
    grid-template-rows: auto 1fr;
    width: 100%;
    height: 100%;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: 16px;
    background: var(--papier-2);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text);
    cursor: pointer;
  }
  .obr {
    --s1: #fff6dd;
    --s2: #f0d9b4;
    --s3: #d3a873;
    display: grid;
    place-items: center;
    padding: 8px;
    background:
      radial-gradient(70% 60% at 24% 6%, var(--s1), transparent),
      linear-gradient(var(--s2), var(--s3));
    filter: var(--cf);
  }
  :global([data-rezim='noc']) .obr {
    --s1: #a3805a;
    --s2: #7b5d42;
    --s3: #523b29;
  }
  button:not(.je) .obr {
    background: none;
  }
  h2 img {
    width: 46px;
    height: 46px;
    object-fit: contain;
    filter: var(--cf);
  }
  .obr img {
    display: block;
    width: min(100%, 92px);
    aspect-ratio: 1;
    object-fit: contain;
    filter: drop-shadow(0 4px 3px rgb(58 30 8 / 0.35));
    transition: transform var(--pohyb) var(--krivka);
  }
  button:not(.je) img {
    filter: brightness(0) opacity(0.22);
  }
  :global([data-rezim='noc']) button:not(.je) img {
    filter: brightness(0) invert(1) opacity(0.22);
  }
  @media (hover: hover) {
    button:hover img {
      transform: translateY(-2px) scale(1.04);
    }
  }
  .meno {
    display: grid;
    place-items: center;
    min-height: 36px;
    padding: 4px 5px;
    font-size: 0.8125rem;
    font-weight: 600;
    line-height: 1.15;
    text-align: center;
    overflow-wrap: anywhere;
    hyphens: auto;
  }
  button:not(.je) .meno {
    color: var(--text-2);
  }
  .karta {
    display: grid;
    gap: var(--m-3);
  }
  figure {
    margin: 0;
    padding: 16px;
    border-radius: 22px;
  }
  /* Obrázok má 280 bodov; na jemnom displeji je menší, aby ostal ostrý. */
  figure img {
    width: 140px;
  }
  @media (min-resolution: 2.5dppx) {
    figure img {
      width: 112px;
    }
  }
  p {
    margin: 0;
    font-size: var(--p-3);
    line-height: 1.45;
  }
</style>
