<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Okrúhly znak člena: farba a v nej zvieratko, ktoré si vybral, inak prvé písmeno mena. Meno je vždy napísané vedľa. -->
<script lang="ts">
  import { iniciala } from '../lib/text'
  import { obrazokZvierata } from '../lib/zvierata'

  let { meno, farba, zviera, velkost = 36, vTexte = false }: { meno: string; farba: number; zviera?: string | undefined; velkost?: number; /** Medzi slovami: veľký podľa písma. */ vTexte?: boolean } = $props()

  const trieda = $derived(`f${((farba % 8) + 8) % 8}`)
  const obrazok = $derived(obrazokZvierata(zviera))
  /** Bez internetu nemusí byť obrázok v zariadení; vtedy je tu písmeno. */
  let chyba = $state<string>()
</script>

{#if obrazok && chyba !== obrazok}
  <span class="znak {trieda}" class:vTexte style:--znak="{velkost}px"><img src={obrazok} alt="" decoding="async" draggable="false" onerror={() => (chyba = obrazok)} /></span>
{:else}
  <svg width={velkost} height={velkost} viewBox="0 0 36 36" aria-hidden="true" class={trieda} class:vTexte>
    <circle cx="18" cy="18" r="18" />
    <text x="18" y="24" text-anchor="middle">{iniciala(meno)}</text>
  </svg>
{/if}

<style>
  svg,
  .znak {
    display: block;
    flex: none;
  }
  .znak {
    display: grid;
    place-items: center;
    width: var(--znak);
    height: var(--znak);
    border-radius: 50%;
    background: var(--f-plocha);
  }
  img {
    width: 82%;
    height: 82%;
    object-fit: contain;
    filter: var(--cf);
  }
  .vTexte {
    display: inline-grid;
    width: 1.4em;
    height: 1.4em;
    margin-right: 0.3em;
    vertical-align: -0.35em;
  }
  circle {
    fill: var(--f-plocha);
  }
  text {
    fill: var(--text);
    font: 600 16px var(--pismo);
  }
</style>
