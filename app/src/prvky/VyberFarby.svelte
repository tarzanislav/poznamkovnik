<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { txt } from '../lib/vzhlad.svelte'

  let { farba, zmena }: { farba: number; zmena: (f: number) => void } = $props()
  const meno = $props.id()
</script>

<fieldset>
  <legend class="popis-pola">{txt().spolocne.farba}</legend>
  <div>
    {#each [0, 1, 2, 3, 4, 5, 6, 7] as f (f)}
      <label class="f{f}">
        <input type="radio" name={meno} aria-label="{txt().spolocne.farba} {f + 1}" checked={farba === f} onchange={() => zmena(f)} />
      </label>
    {/each}
  </div>
</fieldset>

<style>
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
  }
  div {
    display: grid;
    grid-template-columns: repeat(8, minmax(0, 46px));
    margin: 0 -6px;
  }
  label {
    position: relative;
    display: grid;
    place-items: center;
    height: 46px;
    cursor: pointer;
  }
  label::before {
    content: '';
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--vzorka);
  }
  input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  label:has(:checked)::before {
    box-shadow:
      0 0 0 3px var(--papier),
      0 0 0 6px var(--pero);
  }
  label:has(:focus-visible) {
    border-radius: 10px;
    outline: 3px solid var(--pero);
  }
  .f0 { --vzorka: var(--f0); }
  .f1 { --vzorka: var(--f1); }
  .f2 { --vzorka: var(--f2); }
  .f3 { --vzorka: var(--f3); }
  .f4 { --vzorka: var(--f4); }
  .f5 { --vzorka: var(--f5); }
  .f6 { --vzorka: var(--f6); }
  .f7 { --vzorka: var(--f7); }
</style>
