<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Recept alebo jedálniček na lístku. Len sa číta, mení sa v Poznámkovníku. -->
<script lang="ts">
  import Obrazok from './Obrazok.svelte'
  import { stav } from './stav.svelte'
</script>

<div class="posun">
  {#each stav.citanie?.casti ?? [] as c, i (i)}
    {#if c.nadpis}<h2>{c.nadpis}</h2>{/if}
    <svelte:element this={c.cislovane ? 'ol' : 'ul'}>{#each c.riadky as r, j (j)}<li>{r}</li>{/each}</svelte:element>
  {:else}
    <p>{stav.citanie?.prazdne}</p>
  {/each}
  <Obrazok />
</div>

<style>
  .posun {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
  }
  .posun > :global(:not(.miesto)) {
    flex: none;
  }
  h2 {
    padding: 6px 14px 1px;
    color: var(--text-2);
    font-size: var(--p-1);
    font-weight: 700;
  }
  ul,
  ol {
    margin: 0;
    padding: 0 14px 2px;
    list-style: none;
  }
  ol {
    padding-left: 34px;
    list-style: decimal;
  }
  li {
    padding: 2px 0;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  p {
    margin: 0;
    padding: 2px 14px;
    color: var(--text-2);
  }
</style>
