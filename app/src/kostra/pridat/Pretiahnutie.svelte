<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kým človek ťahá niečo nad oknom aplikácie, vidí, že to sem môže pustiť. -->
<script lang="ts">
  import Ikona from '../../prvky/Ikona.svelte'
  import { pdtxt } from './texty.svelte'

  let { stav }: { stav: { readonly taha: boolean } } = $props()
</script>

{#if stav.taha}<div class="pusti" aria-hidden="true"><b><Ikona meno="plus" velkost={26} />{pdtxt().pusti}</b></div>{/if}

<style>
  /* Myš cez nápis prejde až na stránku, inak by sa pretiahnutie samo prerušilo. */
  .pusti {
    position: fixed;
    inset: 10px;
    z-index: 90;
    display: grid;
    place-items: center;
    border: 3px dashed var(--pero);
    border-radius: 22px;
    background: color-mix(in oklab, var(--pero-jemne) 82%, transparent);
    pointer-events: none;
  }
  b {
    display: flex;
    align-items: center;
    padding: 14px 22px;
    border-radius: 16px;
    background: var(--pero);
    color: var(--na-pere);
    font-size: var(--p-4, 1.25rem);
    gap: 10px;
  }
</style>
