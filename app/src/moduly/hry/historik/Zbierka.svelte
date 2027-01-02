<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zbierka: čo človek na Rieke času našiel. Čo ešte nenašiel, je obrys a vedie k zastávke. -->
<script lang="ts">
  import { zbierka } from '../objavy/zbierka.svelte'
  import { htxt } from '../texty.svelte'
  import { zahraj } from '../zvuky.svelte'
  import Kresbicka from './Kresbicka.svelte'
  import { kluc, ZASTAVKY } from './logika'
  import type { ObsahHistorika } from './typy'

  let { obsah, naRieku }: { obsah: ObsahHistorika; naRieku: (i: number) => void } = $props()
  const t = $derived(htxt().historik)
  let vybrane = $state<string>()
  const PODKLAD = { jar: '#b8d89c', leto: '#a8d0e4', jesen: '#e8c48c', zima: '#c4d4e8' } as const
</script>

{#each ZASTAVKY as z, i (z.id)}
  {@const o = obsah.zastavky[z.id]!}
  {@const veci = z.veci.filter((v) => v.id)}
  {@const otvorena = veci.find((v) => kluc(z, v) === vybrane)}
  <section class="harok">
    <h2>{o.nazov} <span class="tlmene cisla">{o.kedy}</span></h2>
    <div class="veci">
      {#each veci as v (v)}
        {@const k = kluc(z, v)}
        {@const ma = zbierka.ma('historik', k)}
        <button type="button" aria-expanded={ma ? vybrane === k : undefined} class:vybrana={vybrane === k} onclick={() => (ma ? ((vybrane = vybrane === k ? undefined : k), zahraj('vyber')) : naRieku(i))}>
          <span class="obrazok"><Kresbicka meno={v.vec} farba={PODKLAD[z.obdobie]} tien={!ma} /></span>
          <span class="nazov">{ma ? o.veci[v.id!]!.nazov : t.hladaj}</span>
        </button>
      {/each}
    </div>
    {#if otvorena}<p>{o.veci[otvorena.id!]!.text}</p>{/if}
  </section>
{/each}

<style>
  section {
    display: grid;
    gap: 10px;
    padding: 14px;
    border-radius: 22px;
  }
  h2 {
    display: flex;
    flex-wrap: wrap;
    gap: 0 10px;
    align-items: baseline;
    margin: 0;
    font-size: 1.125rem;
    line-height: 1.25;
  }
  h2 span {
    font-size: 0.9375rem;
    font-weight: 500;
  }
  .veci {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(30%, 150px), 1fr));
    gap: 8px;
  }
  button {
    display: grid;
    gap: 5px;
    align-content: start;
    min-width: 0;
    padding: 5px 5px 8px;
    border: 2px solid transparent;
    border-radius: 18px;
    background: var(--papier-2);
    color: var(--text);
    font-size: 0.8125rem;
    font-weight: 600;
    line-height: 1.2;
    text-align: center;
  }
  .vybrana {
    border-color: var(--pero);
  }
  .obrazok {
    display: block;
    aspect-ratio: 5 / 4;
    border-radius: 13px;
    overflow: hidden;
  }
  .nazov {
    hyphens: auto;
    overflow-wrap: break-word;
  }
  p {
    margin: 0;
    line-height: 1.4;
  }
</style>
