<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Titulný obrázok výzvy; kým nie je alebo sa nenačíta, podobný symbol. Veľkosť dáva ten, kto ho použije. -->
<script lang="ts">
  import { obrazokVyzvy, symbolVyzvy } from '../../../lib/vyzvy'
  import Symbol from '../../../prvky/Symbol.svelte'

  let { id }: { id: string | undefined } = $props()
  const subor = $derived(obrazokVyzvy(id))
  const symbol = $derived(symbolVyzvy(id))
  let chyba = $state<string>()
</script>

<span>
  {#if subor && chyba !== subor}<img src={subor} alt="" loading="lazy" decoding="async" draggable="false" onerror={() => (chyba = subor)} />{:else}<Symbol meno={symbol.symbol} farba={symbol.farba} />{/if}
</span>

<style>
  span {
    display: block;
    width: 100%;
    aspect-ratio: 1;
    filter: var(--cf);
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
</style>
