<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Komu vec patrí. Kto rodinu nemá, o tejto voľbe sa vôbec nedozvie. -->
<script lang="ts">
  import type { Clen } from '@poznamkovnik/jadro'
  import { jadro, jeSpolocne } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Znak from '../../prvky/Znak.svelte'
  import type { Komu } from './logika'
  import { ptxt } from './texty.svelte'

  let { komu = $bindable(), clenovia, lenRodina }: { komu: Komu; clenovia: readonly Clen[]; /** Vec sa z rodiny vziať nesmie. */ lenRodina: boolean } = $props()
  const meno = $props.id()
  const stav = sleduj(() => jadro().upozornenia.dorucovanie.stav)
  /** Členovi zazvoní hneď (0022), celej rodine nie. Kde server upozornenia nedoručuje, sľubovať sa to nesmie. */
  const zazvoni = $derived(komu !== 'rodina' && !(stav.hodnota?.stav === 'vypnute' && stav.hodnota.preco === 'server'))
  /** Tablet v kuchyni nič nevybaví. Seba tu človek vidí, len keď si vec už vzal: „Len mne“ a jeho meno vedľa seba by mýlili. */
  const ludia = $derived(clenovia.filter((c) => c.rola !== 'zariadenie' && (!c.somToJa || komu === c.id)))
</script>

{#snippet volba(id: Komu, text: string, clen?: Clen)}
  <label>
    <input type="radio" name={meno} checked={komu === id} onchange={() => (komu = id)} />
    {#if clen}<Znak meno={clen.meno} farba={clen.farba} zviera={clen.zviera} velkost={26} />{:else}<Ikona meno={id === 'ja' ? 'zamok' : 'rodina'} velkost={22} />{/if}
    <span>{text}</span>
  </label>
{/snippet}

<fieldset>
  <legend class="popis-pola">{ptxt().komu.nadpis}</legend>
  <div>
    {#if !jeSpolocne() && !lenRodina}{@render volba('ja', ptxt().komu.lenJa)}{/if}
    {@render volba('rodina', ptxt().komu.rodina)}
    {#each ludia as c (c.id)}{@render volba(c.id, c.somToJa ? `${c.meno}, ${txt().spolocne.ja}` : c.meno, c)}{/each}
  </div>
  {#if komu !== 'ja' && !clenovia.some((c) => c.somToJa && c.id === komu)}<p class="male tlmene">{zazvoni ? ptxt().dorucenie.clenovi : ptxt().dorucenie.inemu}</p>{/if}
</fieldset>

<style>
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  p {
    margin-top: 8px;
  }
  div {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  label {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    max-width: 100%;
    min-height: 48px;
    padding: 4px 14px 4px 10px;
    border: 2px solid transparent;
    border-radius: var(--r-ovladac);
    background: var(--stlacene);
    font-weight: 550;
    cursor: pointer;
  }
  label:has(:checked) {
    border-color: var(--pero);
    background: none;
  }
  label:has(:focus-visible) {
    outline: 3px solid var(--pero);
    outline-offset: 2px;
  }
  span {
    min-width: 0;
    overflow-wrap: break-word;
  }
  input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
</style>
