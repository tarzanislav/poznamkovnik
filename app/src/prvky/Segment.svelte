<!-- SPDX-License-Identifier: MPL-2.0
     Podľa projektu Kometa, © 2026 tarzanislav, licencia MIT (ui/src/components/Segment.svelte).
     Zmenené: skutočné prepínače (radio), aby šípky a čítačka fungovali bez vlastného kódu. -->
<script lang="ts" generics="T extends string">
  import Ikona from './Ikona.svelte'
  import type { MenoIkony } from './ikony'

  let {
    moznosti,
    hodnota,
    zmena,
    popis,
  }: {
    moznosti: readonly { readonly id: T; readonly text: string; readonly ikona?: MenoIkony }[]
    hodnota: T
    zmena: (v: T) => void
    popis: string
  } = $props()

  const meno = $props.id()
</script>

<fieldset>
  <legend class="len-citacka">{popis}</legend>
  {#each moznosti as m (m.id)}
    <label class:vybrane={hodnota === m.id}>
      <input type="radio" name={meno} value={m.id} checked={hodnota === m.id} onchange={() => zmena(m.id)} />
      {#if m.ikona}<Ikona meno={m.ikona} velkost={20} />{/if}
      <span>{m.text}</span>
    </label>
  {/each}
</fieldset>

<style>
  fieldset {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
    min-width: 0;
    margin: 0;
    padding: 3px;
    border: 0;
    border-radius: calc(var(--r-ovladac) + 3px);
    background: var(--stlacene);
    box-shadow: var(--vtlacene);
  }
  label {
    position: relative;
    display: flex;
    flex: 1 1 auto;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: var(--dotyk);
    padding: 4px 10px;
    border-radius: var(--r-ovladac);
    color: var(--text-2);
    font-weight: 550;
    font-size: var(--p-2);
    line-height: 1.15;
    text-align: center;
    cursor: pointer;
  }
  input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  .vybrane {
    background: var(--papier);
    color: var(--text);
    /* Vybranú možnosť spozná aj ten, kto rozdiel dvoch bledých plôch nevidí. */
    box-shadow: inset 0 0 0 2px var(--pero), var(--tien-2);
    font-weight: 640;
  }
  label:has(:focus-visible) {
    outline: 3px solid var(--pero);
    outline-offset: 1px;
  }
</style>
