<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Obrázok obrazovky: titulok aktivity, časť receptov alebo znak z menu. Je to ozdoba, názov stojí vždy vedľa. -->
<script lang="ts">
  import { obrazokCasti } from './katalog'

  let { kam, lenivo = false }: { kam: string; lenivo?: boolean } = $props()
  const subor = $derived(obrazokCasti(kam))
</script>

<span class="obrazok" aria-hidden="true">{#if subor}<img src={subor} alt="" loading={lenivo ? 'lazy' : undefined} decoding="async" draggable="false" />{/if}</span>

<style>
  .obrazok {
    display: grid;
    flex: none;
    place-items: center;
    width: var(--o, 52px);
    aspect-ratio: 1;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
</style>
