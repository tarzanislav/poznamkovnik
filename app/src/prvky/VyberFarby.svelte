<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { txt } from '../lib/vzhlad.svelte'

  let { farba, zmena, pastel = false }: { farba: number; zmena: (f: number) => void; /** Farby lístkov na ploche. */ pastel?: boolean } = $props()
  const meno = $props.id()
</script>

<fieldset>
  <legend class="popis-pola">{txt().spolocne.farba}</legend>
  <div>
    {#each [0, 1, 2, 3, 4, 5, 6, 7] as f (f)}
      <label class={pastel ? `pastel${f}` : `f${f}`}>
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
  @media (max-width: 400px) {
    div {
      grid-template-columns: repeat(4, minmax(0, 72px));
    }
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
    background: var(--f-paska, var(--f-chrbat));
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
</style>
