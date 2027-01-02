<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Hra bez úvodu a výsledku (Záhradka): stiahne sa hneď pri otvorení a obrazovku si kreslí celú sama. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { spat } from '../../lib/cesta.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { ulozKodHry } from './obrazky'
  import type { Hra } from './rozhranie'
  import { htxt } from './texty.svelte'

  let { hra }: { hra: Hra } = $props()

  const nacitanie = () => hra.nacitaj().then((K) => (ulozKodHry(), K))
  let slub = $state(untrack(nacitanie))
</script>

{#await slub then K}
  <K stol={undefined as never} />
{:catch}
  <!-- Bez internetu sa hra, ktorú tu ešte nikto neotvoril, stiahnuť nedá. -->
  <div class="chyba">
    <button class="tl-ikona" aria-label={txt().spolocne.spat} onclick={() => spat('hry')}><Ikona meno="dozadu" /></button>
    <p role="alert">{htxt().obal.nestiahla}</p>
    <button class="tl hlavne" onclick={() => (slub = nacitanie())}>{txt().spolocne.obnovit}</button>
  </div>
{/await}

<style>
  .chyba {
    display: grid;
    gap: var(--m-4);
    justify-items: start;
    padding: calc(var(--hore) + 12px) 16px;
  }
</style>
