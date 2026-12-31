<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Obrázok pochvaly; kým nie je alebo sa nenačíta, podobný symbol. Veľkosť dáva ten, kto ho použije. -->
<script lang="ts">
  import { obrazokPochvaly, symbolPochvaly } from '../../lib/pochvaly'
  import Symbol from '../../prvky/Symbol.svelte'

  let { id }: { id: string | undefined } = $props()
  const subor = $derived(obrazokPochvaly(id))
  const symbol = $derived(symbolPochvaly(id))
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
