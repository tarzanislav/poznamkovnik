<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import Ikona from '../prvky/Ikona.svelte'
  import { wtxt } from '../moduly/windows/texty.svelte'
  import { BEZ_KRESBY, KRESBY, kresbaPodla } from './kresby'
  import { povedz, stav } from './stav.svelte'
  import { SUBORY_KRESIEB } from './subory-kresieb'

  const t = $derived(wtxt().listok)
  const teraz = $derived(stav.kresba ?? kresbaPodla(stav.hlavicka?.druh, stav.farba))
  const vyber = (kresba: string) => povedz({ co: 'kresba', kresba })
</script>

<fieldset>
  <legend class="popis-pola">{t.kresba}</legend>
  <div>
    <label title={t.bezKresby}><input type="radio" name="kresba" aria-label={t.bezKresby} checked={teraz === BEZ_KRESBY} onchange={() => vyber(BEZ_KRESBY)} /><Ikona meno="zavriet" velkost={20} /></label>
    {#each KRESBY as k, i (k)}
      <label><input type="radio" name="kresba" aria-label="{t.kresba} {i + 1}" checked={teraz === k} onchange={() => vyber(k)} /><img src={SUBORY_KRESIEB[k]} alt="" loading="lazy" draggable="false" /></label>
    {/each}
  </div>
</fieldset>

<style>
  fieldset {
    width: 100%;
    margin: 0;
    padding: 0;
    border: 0;
  }
  div {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(48px, 1fr));
    gap: 4px;
    padding-top: 6px;
  }
  label {
    position: relative;
    display: grid;
    place-items: center;
    height: 46px;
    border-radius: 9px;
    cursor: pointer;
  }
  label:hover {
    background: var(--papier-2);
  }
  img {
    width: 42px;
    height: 38px;
    object-fit: contain;
  }
  input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  label:has(:checked) {
    box-shadow: inset 0 0 0 2.5px var(--pero);
  }
  label:has(:focus-visible) {
    outline: 3px solid var(--pero);
    outline-offset: 1px;
  }
</style>
