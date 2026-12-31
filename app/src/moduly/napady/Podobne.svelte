<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Najviac tri staršie nápady podobné tomu, čo človek práve píše. -->
<script lang="ts">
  import { podobneNapady } from '@poznamkovnik/jadro'
  import { ntxt } from './texty.svelte'
  import type { SledovaneNapady } from './zdroje.svelte'

  let { text, napady, otvor }: { text: string; napady: SledovaneNapady; /** Bez neho sa len ukážu. */ otvor?: (id: string) => void } = $props()

  const podobne = $derived(podobneNapady(text, napady.vsetky, 3))
</script>

{#if podobne.length > 0}
  <div class="podobne" role="group" aria-label={ntxt().zapis.podobne}>
    <p class="male tlmene">{ntxt().zapis.podobne}</p>
    <ul>
      {#each podobne as n (n.id)}
        <li>{#if otvor}<button type="button" onclick={() => otvor(n.id)}><span>{n.text}</span></button>{:else}<span class="male">{n.text}</span>{/if}</li>
      {/each}
    </ul>
  </div>
{/if}

<style>
  .podobne {
    max-height: calc(var(--vyska, 100dvh) - 170px);
    padding: 10px var(--m-4);
    border-radius: 16px;
    background: var(--papier);
    overflow-y: auto;
    box-shadow: var(--hrana), var(--tien-1);
  }
  button {
    display: flex;
    align-items: center;
    width: 100%;
    min-height: var(--dotyk);
    padding: 4px 0;
    border: 0;
    background: none;
    font-size: var(--p-2);
    text-align: left;
  }
  button:focus-visible {
    outline-offset: -3px;
  }
  span {
    display: -webkit-box;
    overflow: hidden;
    line-height: 1.35;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow-wrap: anywhere;
  }
</style>
