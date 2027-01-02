<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Spoločný rám staníc okrem pokladne: nadpis, čo treba urobiť, obsah a dole tlačidlo, ktorým žiak prácu odovzdá. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import Klaves from '../Klaves.svelte'
  import './stanice.css'

  let { nadpis, veta, vpravo, pata, hotovo, odovzdaj, children }: {
    nadpis: string; veta: string; vpravo?: string | undefined; pata: string; hotovo: boolean; odovzdaj: () => void; children: Snippet
  } = $props()
</script>

<div class="pracovisko">
  <div class="hlava">
    <div>
      <h2>{nadpis}</h2>
      <p>{veta}</p>
    </div>
    {#if vpravo}<strong>{vpravo}</strong>{/if}
  </div>
  <div class="obsah">{@render children()}</div>
  <div class="pata"><Klaves farba="zelena" velky vypnuty={!hotovo} stlac={odovzdaj}>{pata}</Klaves></div>
</div>

<style>
  .pracovisko {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.6em;
    min-height: 0;
  }
  .hlava {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0 1em;
  }
  h2 {
    font-size: 1.6em;
  }
  p {
    color: #c9d7cf;
  }
  strong {
    color: #ffc987;
  }
  .obsah {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .pata {
    display: grid;
  }
</style>
