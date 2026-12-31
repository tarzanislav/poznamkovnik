<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Mriežka jazykov. Každý je napísaný sám sebou, aby sa z cudzieho jazyka dalo nájsť naspäť. -->
<script lang="ts">
  import { oznamChybu } from '../lib/toasty.svelte'
  import { nastavVzhlad, txt, vzhlad } from '../lib/vzhlad.svelte'
  import { type Jazyk, JAZYKY, MENA_JAZYKOV } from '../texty/jazyky'
  import Nastroj from './Nastroj.svelte'

  const meno = $props.id()

  async function zmen(e: Event, jazyk: Jazyk) {
    const pole = e.currentTarget as HTMLInputElement
    if (await nastavVzhlad({ jazyk })) return
    pole.checked = false
    oznamChybu()
  }
</script>

<fieldset>
  <legend><Nastroj meno="jazyk" ikona="jazyk" />{txt().nastavenia.jazyk}</legend>
  <div>
    {#each JAZYKY as j (j)}
      <label>
        <input type="radio" name={meno} checked={vzhlad.teraz.jazyk === j} onchange={(e) => zmen(e, j)} />
        <span lang={j}>{MENA_JAZYKOV[j]}</span>
      </label>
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
  legend {
    margin-bottom: 8px;
    padding: 0;
    font-size: var(--p-3);
    font-weight: 620;
    display: flex;
    gap: 10px;
    align-items: center;
  }
  div {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 7rem), 1fr));
    gap: 8px;
  }
  label {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 48px;
    padding: 4px 8px;
    border: 2px solid transparent;
    border-radius: var(--r-ovladac);
    background: var(--stlacene);
    color: var(--text-2);
    font-size: var(--p-2);
    font-weight: 550;
    cursor: pointer;
  }
  label:has(:checked) {
    border-color: var(--pero);
    background: none;
    color: var(--text);
  }
  label:has(:focus-visible) {
    outline: 3px solid var(--pero);
    outline-offset: 2px;
  }
  input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
</style>
