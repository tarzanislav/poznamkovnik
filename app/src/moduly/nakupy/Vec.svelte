<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jedna vec na zozname. Celý riadok je veľké tlačidlo, štvorček stojí na okraji zošita. -->
<script lang="ts">
  import type { Clen, Polozka } from '@poznamkovnik/jadro'
  import { najdiClena } from '../../lib/app.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Znak from '../../prvky/Znak.svelte'
  import { textMnozstva } from './logika'

  let {
    polozka,
    clenovia,
    vObchode = false,
    prepni,
    uprav,
  }: {
    polozka: Polozka
    clenovia: readonly Clen[]
    vObchode?: boolean
    prepni: () => void
    uprav?: () => void
  } = $props()

  const mnozstvo = $derived(textMnozstva(polozka, txt()))
  const berie = $derived(najdiClena(clenovia, polozka.beriem))
  const pridal = $derived(najdiClena(clenovia, polozka.pridal))
  const ktoBerie = $derived(berie && !polozka.odskrtnute ? (berie.somToJa ? txt().nakupy.beriem : txt().nakupy.berie(berie.meno)) : '')
  /** Kto vec pridal, ak som to nebol ja. */
  const cudzi = $derived(!vObchode && clenovia.length > 1 && pridal && !pridal.somToJa && !polozka.odskrtnute ? pridal : undefined)
</script>

<div class="vec" class:kupena={polozka.odskrtnute} class:velka={vObchode}>
  <button
    class="hlavne"
    role="checkbox"
    aria-checked={polozka.odskrtnute}
    aria-label={[polozka.nazov, mnozstvo, polozka.poznamka, ktoBerie, cudzi && txt().nakupy.pridal(cudzi.meno)].filter(Boolean).join(', ')}
    onclick={prepni}
  >
    <span class="stvorcek"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.600 4.600 4.600L19 7.400" /></svg></span>
    <span class="telo">
      <span class="riadok-1"><span class="nazov">{polozka.nazov}</span>{#if cudzi}<span class="kto" title={txt().nakupy.pridal(cudzi.meno)}><Znak meno={cudzi.meno} farba={cudzi.farba} velkost={24} /></span>{/if}{#if mnozstvo}<span class="mnozstvo cisla">{mnozstvo}</span>{/if}</span>
      {#if polozka.poznamka}<span class="popis">{polozka.poznamka}</span>{/if}
      {#if ktoBerie}<span class="popis berie">{ktoBerie}</span>{/if}
    </span>
  </button>
  {#if uprav}<button class="tl-ikona" aria-label={txt().nakupy.upravit(polozka.nazov)} onclick={uprav}><Ikona meno="viac" velkost={22} /></button>{/if}
</div>

<style>
  .vec {
    display: flex;
    align-items: center;
    padding-right: 4px;
  }
  .hlavne {
    display: grid;
    flex: 1;
    grid-template-columns: var(--okraj) minmax(0, 1fr);
    align-items: center;
    min-width: 0;
    min-height: 58px;
    padding: 0;
    border: 0;
    background: none;
    text-align: left;
    user-select: none;
    -webkit-user-select: none;
  }
  .stvorcek {
    display: grid;
    place-items: center;
    justify-self: start;
    width: 28px;
    height: 28px;
    margin-left: var(--vnutro);
    border: 1.75px solid var(--obrys);
    border-radius: 8px;
    transition:
      background-color var(--rychlo),
      border-color var(--rychlo);
  }
  svg {
    width: 23px;
    height: 23px;
  }
  path {
    fill: none;
    stroke: var(--na-pere);
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-dasharray: 22;
    stroke-dashoffset: 22;
  }
  .kupena .stvorcek {
    border-color: var(--pero);
    background: var(--pero);
  }
  .kupena path {
    stroke-dashoffset: 0;
    transition: stroke-dashoffset var(--pohyb) var(--krivka);
  }
  .telo {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 9px 8px 9px 0;
  }
  .riadok-1 {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 10px;
  }
  .nazov {
    /* Kým je na názov aspoň toľko miesta, množstvo je vedľa neho; pri veľkom písme prejde pod názov. */
    flex: 1 1 min(5.5em, 100%);
    min-width: 0;
    font-size: 1.125rem;
    font-weight: 550;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  .mnozstvo {
    flex: none;
    color: var(--text-2);
    text-align: right;
  }
  .popis {
    color: var(--text-3);
    font-size: var(--p-2);
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .berie {
    color: var(--pero);
    font-weight: 550;
  }
  .kupena .nazov {
    color: var(--text-3);
    font-weight: 500;
    text-decoration: line-through;
    text-decoration-thickness: 1.5px;
  }
  .kupena .mnozstvo {
    color: var(--text-3);
    font-weight: 500;
  }
  .kto {
    flex: none;
    align-self: center;
  }
  .hlavne:active {
    background: var(--papier-2);
  }

  .velka .hlavne {
    min-height: 74px;
  }
  .velka .stvorcek {
    width: 40px;
    height: 40px;
    border-radius: 10px;
  }
  .velka .nazov {
    font-size: 1.42rem;
  }
  .velka .mnozstvo {
    font-size: 1.25rem;
  }
  .velka .popis {
    font-size: var(--p-3);
  }
  .velka .telo {
    padding-right: var(--m-4);
  }
</style>
