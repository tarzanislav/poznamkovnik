<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { SYMBOLY_FAREBNE, SYMBOLY_NA_ZAFARBENIE } from '../lib/symboly'
  import Symbol from './Symbol.svelte'

  let { symbol, farba, popis, zmena }: { symbol: string | undefined; farba: number; popis: string; zmena: (symbol: string) => void } = $props()
  const meno = $props.id()
  let miesto: HTMLDivElement
  // Symbol, ktorý sa vybral sám, býva v polovici zoznamu; človek ho má vidieť hneď.
  $effect(() => {
    void symbol
    const l = miesto.querySelector<HTMLElement>('label:has(:checked)')
    if (l && (l.offsetTop < miesto.scrollTop || l.offsetTop + l.offsetHeight > miesto.scrollTop + miesto.clientHeight)) miesto.scrollTop = l.offsetTop - miesto.clientHeight / 2 + l.offsetHeight / 2
  })
  const VSETKY = [...SYMBOLY_NA_ZAFARBENIE, ...SYMBOLY_FAREBNE]
</script>

<fieldset>
  <legend class="popis-pola">{popis}</legend>
  <div bind:this={miesto}>
    {#each VSETKY as s, i (s)}
      <label><input type="radio" name={meno} aria-label="{popis} {i + 1}" checked={symbol === s} onchange={() => zmena(s)} /><Symbol meno={s} {farba} /></label>
    {/each}
  </div>
</fieldset>

<style>
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  div {
    position: relative;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(52px, 1fr));
    gap: 4px;
    max-height: 236px;
    overflow-y: auto;
    padding: 6px 2px;
  }
  label {
    position: relative;
    padding: 5px;
    border-radius: 11px;
    cursor: pointer;
  }
  label:hover {
    background: var(--papier-2);
  }
  input {
    position: absolute;
    inset: 0;
    z-index: 1;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  label:has(:checked) {
    box-shadow: inset 0 0 0 2.5px var(--pero);
  }
  label:has(:focus-visible) {
    outline: 3px solid var(--pero);
    outline-offset: -1px;
  }
</style>
