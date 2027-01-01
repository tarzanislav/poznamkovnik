<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Výber jedného obrázka z mriežky: zvieratko člena alebo obrázok pochvaly. Pod každým je jeho meno. -->
<script lang="ts" generics="T extends string">
  import type { Snippet } from 'svelte'

  let { popis, moznosti, hodnota, zmena, obrazok }: { popis: string; moznosti: readonly { readonly id: T; readonly text: string }[]; hodnota: string | undefined; zmena: (id: T) => void; obrazok: Snippet<[T]> } = $props()
  const meno = $props.id()
</script>

<fieldset>
  <legend class="popis-pola">{popis}</legend>
  <div>
    {#each moznosti as m (m.id)}
      <label>
        <input type="radio" name={meno} value={m.id} checked={hodnota === m.id} onchange={() => zmena(m.id)} />
        <span class="obrazok" aria-hidden="true">{@render obrazok(m.id)}</span>
        <span class="text">{m.text}</span>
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
  div {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--stlpec, 4.1rem)), 1fr));
    gap: 6px 2px;
  }
  label {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    min-width: 0;
    padding: 7px 1px 5px;
    border: 2px solid transparent;
    border-radius: var(--r-ovladac);
    text-align: center;
    cursor: pointer;
  }
  label:hover {
    background: var(--papier-2);
  }
  label:has(:checked) {
    border-color: var(--pero);
    background: var(--pero-jemne);
  }
  label:has(:focus-visible) {
    outline: 3px solid var(--pero);
    outline-offset: 1px;
  }
  .obrazok {
    display: grid;
    grid-template-columns: 100%;
    place-items: center;
    width: 52px;
    height: 52px;
  }
  .text {
    max-width: 100%;
    /* Dvojnásobné písmo na úzkom telefóne: dva obrázky vedľa seba a mená celé. */
    font-size: min(var(--p-2), 6.8vw);
    line-height: 1.2;
    overflow-wrap: anywhere;
    hyphens: auto;
  }
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
</style>
