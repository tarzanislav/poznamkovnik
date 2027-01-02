<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Číselný blok: poradie číslic ako na pokladnici, siedmička hore. -->
<script lang="ts">
  import Klaves from './Klaves.svelte'
  import { ptxt } from './texty.svelte'

  let { cislica, uber, vymaz, potvrd, krat, dvojnula = true }: {
    cislica: (c: string) => void; uber: () => void; vymaz: () => void; potvrd: () => void; krat?: (() => void) | undefined; dvojnula?: boolean
  } = $props()
  const t = $derived(ptxt().klavesy)
</script>

<div class="blok">
  {#each ['7', '8', '9'] as c (c)}<Klaves farba="cislo" stlac={() => cislica(c)}>{c}</Klaves>{/each}
  <Klaves farba="cervena" popis={t.vymazat} stlac={vymaz}>C</Klaves>
  {#each ['4', '5', '6'] as c (c)}<Klaves farba="cislo" stlac={() => cislica(c)}>{c}</Klaves>{/each}
  <Klaves farba="siva" popis="⌫" stlac={uber}>⌫</Klaves>
  {#each ['1', '2', '3'] as c (c)}<Klaves farba="cislo" stlac={() => cislica(c)}>{c}</Klaves>{/each}
  {#if krat}<Klaves farba="jantar" velky popis={t.krat} stlac={krat}>×</Klaves>{:else}<span></span>{/if}
  <Klaves farba="cislo" stlac={() => cislica('0')}>0</Klaves>
  {#if dvojnula}<Klaves farba="cislo" stlac={() => (cislica('0'), cislica('0'))}>00</Klaves>{:else}<span></span>{/if}
  <div class="potvrd"><Klaves farba="zelena" stlac={potvrd}>{t.potvrdit}</Klaves></div>
</div>

<style>
  .blok {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.4em;
  }
  .potvrd {
    display: grid;
    grid-column: span 2;
  }
</style>
