<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kto z rodiny už má v tejto výzve nálepky. V poradí, v akom sú v rodine; žiadne počty ani víťazi. -->
<script lang="ts">
  import type { Clen, Karticka } from '@poznamkovnik/jadro'
  import { cesticka } from '../../../lib/vyzvy'
  import Znak from '../../../prvky/Znak.svelte'
  import Nalepka from './Nalepka.svelte'
  import { vtxt } from './texty.svelte'

  let { karticka: k, ludia, najviac }: { karticka: Karticka; ludia: readonly Clen[]; /** Koľko posledných nálepiek sa ukáže. */ najviac: number } = $props()
  const maju = $derived(ludia.map((clen) => ({ clen, nalepky: cesticka(k, clen.id).filter((m) => m.nalepka !== undefined) })).filter((x) => x.nalepky.length > 0))
</script>

{#if maju.length > 0}
  <ul aria-label={vtxt().rodina}>
    {#each maju as { clen, nalepky } (clen.id)}
      <li>
        <Znak meno={clen.meno} farba={clen.farba} zviera={clen.zviera} velkost={30} />
        <span class="meno">{clen.meno}</span>
        <span class="nalepky" role="img" aria-label={nalepky.slice(-najviac).map((m) => (vtxt().nalepky as Record<string, string>)[m.nalepka!] ?? vtxt().nalepka).join(', ')}>
          {#each nalepky.slice(-najviac) as m (m.id)}<span class="jedna"><Nalepka id={m.nalepka!} miesto={m.id} mala /></span>{/each}
        </span>
      </li>
    {/each}
  </ul>
{/if}

<style>
  ul {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    min-width: 0;
  }
  .meno {
    min-width: 0;
    font-weight: 550;
    overflow-wrap: anywhere;
  }
  .nalepky {
    display: flex;
    flex-wrap: wrap;
    padding-left: 6px;
  }
  /* Ako nálepky, ktoré sa trochu prekrývajú. */
  .jedna {
    width: 28px;
    margin: 0 0 0 -6px;
  }
</style>
