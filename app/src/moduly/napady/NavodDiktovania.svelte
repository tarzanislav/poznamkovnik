<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kde je mikrofón na klávesnici tohto zariadenia a kto reč spracuje. -->
<script lang="ts">
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { sposobDiktovania } from './logika'
  import { ntxt } from './texty.svelte'

  let { zavri }: { zavri: () => void } = $props()
  const sposob = sposobDiktovania(navigator)
</script>

{#if sposob}
  <div class="navod" role="status">
    <p><b>{ntxt().diktovanie[sposob]}</b> {ntxt().diktovanie.spracuje}</p>
    <button type="button" class="tl-ikona" aria-label={txt().spolocne.zavriet} onclick={zavri}><Ikona meno="zavriet" velkost={20} /></button>
  </div>
{/if}

<style>
  .navod {
    display: flex;
    gap: 4px;
    align-items: flex-start;
    padding: 4px 4px 4px var(--m-4);
    border-radius: 14px;
    background: var(--papier-2);
    font-size: var(--p-2);
    line-height: 1.4;
  }
  p {
    flex: 1;
    min-width: 0;
    padding: 9px 0;
  }
</style>
