<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Herbár: hárky papiera s prilepenými rastlinami. Čo ešte nie je nájdené, je len ceruzkový tieň a miesto, kde hľadať. -->
<script lang="ts">
  import Okno from '../../../prvky/Okno.svelte'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { htxt } from '../texty.svelte'
  import { zahraj } from '../zvuky.svelte'
  import { BYLINY_ID, type IdDruhu, JEDOVATE, LATINSKY, type ObsahRastlin } from './data'
  import Listok from './Listok.svelte'
  import { obraz } from './obrazy'
  import { STROMY } from './stromy'

  let { obsah, ist }: { obsah: ObsahRastlin; ist: (id: IdDruhu) => void } = $props()
  const t = $derived(htxt().rastliny)
  let otvoreny = $state<IdDruhu>()
  const ma = (id: IdDruhu) => zbierka.ma('rastliny', id)
</script>

{#each [{ n: t.byliny, z: BYLINY_ID }, { n: t.dreviny, z: STROMY }] as s (s.n)}
  <section>
    <h2>{s.n}</h2>
    <ul>
      {#each s.z as id (id)}
        {@const je = ma(id)}
        <li><button type="button" class:je onclick={() => (zahraj('otoc'), (otvoreny = id))}>
          <span class="papier"><img src={obraz('druh', id)} alt="" loading="lazy" />{#if je && JEDOVATE.includes(id)}<b class="jed" aria-hidden="true">!</b>{/if}</span>
          <span class="meno">{#if je}{obsah.druhy[id].nazov}{:else}{t.hladajKde}{/if}</span>
        </button></li>
      {/each}
    </ul>
  </section>
{/each}
<p class="harok poznamka">{t.netrhaj}</p>

{#if otvoreny}
  {@const id = otvoreny}
  <Okno nadpis={ma(id) ? obsah.druhy[id].nazov : t.hladajKde} zavri={() => (otvoreny = undefined)}><Listok {id} {obsah} {ist} latinsky={LATINSKY[id]} /></Okno>
{/if}

<style>
  section {
    padding: 12px;
    border-radius: 22px;
    background: linear-gradient(150deg, #a5683a, #7a4522);
    box-shadow:
      inset 0 1px 0 rgb(255 220 180 / 0.5),
      var(--tien-2);
    filter: var(--cf);
  }
  h2 {
    width: fit-content;
    margin: 0 0 10px;
    padding: 5px 14px 6px;
    border-radius: 6px;
    background: #fbf3dd;
    box-shadow: 0 2px 4px rgb(40 20 0 / 0.35);
    color: #4a2f12;
    font-size: var(--p-3);
    line-height: 1.2;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(30%, 132px), 1fr));
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
  }
  button {
    display: grid;
    grid-template-rows: 1fr auto;
    gap: 0;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: 5px;
    background: linear-gradient(140deg, #fffaea, #ecddb8);
    box-shadow: 0 3px 7px rgb(40 20 0 / 0.4);
    color: #43300f;
    cursor: pointer;
    transition: transform var(--pohyb) var(--krivka);
  }
  li:nth-child(3n + 1) button {
    transform: rotate(-0.8deg);
  }
  li:nth-child(4n + 2) button {
    transform: rotate(0.9deg);
  }
  @media (hover: hover) {
    li button:hover {
      transform: translateY(-4px) rotate(0);
    }
  }
  .papier {
    position: relative;
    display: block;
    aspect-ratio: 3 / 3.8;
    padding: 7px 5px 3px;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    filter: brightness(0) opacity(0.13);
  }
  .je img {
    filter: drop-shadow(1px 2px 1px rgb(70 50 10 / 0.35)) saturate(0.92);
  }
  .jed {
    position: absolute;
    top: 6px;
    right: 6px;
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: #b3261e;
    color: #fff;
    font-weight: 800;
  }
  .meno {
    display: grid;
    place-items: center;
    min-height: 42px;
    margin: 0 6px 6px;
    padding: 3px 4px;
    border-top: 1px solid #cdb582;
    font-size: min(0.8125rem, 3.5vw);
    font-weight: 600;
    line-height: 1.15;
    hyphens: auto;
    overflow-wrap: anywhere;
  }
  button:not(.je) .meno {
    color: #6b5730;
    font-weight: 500;
  }
  .poznamka {
    margin: 0;
    padding: 12px 16px;
    border-radius: 18px;
    font-size: 0.9375rem;
    line-height: 1.35;
  }
</style>
