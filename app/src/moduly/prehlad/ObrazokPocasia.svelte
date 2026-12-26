<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Obrázok počasia. Kým nie je po ruke (bez internetu) a pri vyššom kontraste je na jeho mieste jednoduchá kresba. -->
<script lang="ts" module>
  const SUBORY = import.meta.glob<string>('../../obrazky/pocasie-*.webp', { eager: true, query: '?url', import: 'default' })
</script>

<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity'
  import { ulozNaNeskor } from '../../lib/pismo'
  import Ikona from '../../prvky/Ikona.svelte'
  import { ikonaPocasia, obrazokPocasia } from './pocasie'

  let { kod, noc = false, velkost }: { kod: number; noc?: boolean | undefined; velkost: number } = $props()

  const kontrast = new MediaQuery('(prefers-contrast: more) or (forced-colors: active)')
  const subor = $derived(SUBORY[`../../obrazky/pocasie-${obrazokPocasia(kod, noc)}.webp`])
  let chyba = $state<string>()
  const obrazok = $derived(kontrast.current || chyba === subor ? undefined : subor)
</script>

<span style:width="{velkost}px" style:height="{velkost}px">
  {#if obrazok}
    <img src={obrazok} alt="" width={velkost} height={velkost} decoding="async" onload={() => ulozNaNeskor(obrazok)} onerror={() => (chyba = subor)} />
  {:else}
    <Ikona meno={ikonaPocasia(kod, noc)} velkost={Math.round(velkost * 0.7)} />
  {/if}
</span>

<style>
  span {
    display: grid;
    flex: none;
    place-items: center;
  }
  img {
    display: block;
  }
</style>
