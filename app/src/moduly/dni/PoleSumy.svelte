<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Suma a mena vedľa seba. -->
<script lang="ts">
  import type { Mena } from '@poznamkovnik/jadro'
  import { dtxt } from './texty.svelte'

  let { nazov, suma = $bindable(), mena = $bindable(), popis }: { nazov: string; suma: string; mena: Mena; popis?: string } = $props()
</script>

<div>
  <label class="suma"><span class="popis-pola">{nazov}</span><input class="pole" bind:value={suma} inputmode="decimal" maxlength="12" autocomplete="off" /></label>
  <label class="mena"><span class="popis-pola">{dtxt().darceky.mena}</span><select class="pole" bind:value={mena}><option value="EUR">€</option><option value="CZK">Kč</option></select></label>
  {#if popis}<p class="male tlmene">{popis}</p>{/if}
</div>

<style>
  div {
    display: flex;
    flex-wrap: wrap;
    gap: 0 8px;
  }
  .suma {
    flex: 2 1 7rem;
    min-width: 0;
  }
  .mena {
    flex: 1 1 5rem;
  }
  p {
    flex-basis: 100%;
    margin-top: 6px;
  }
</style>
