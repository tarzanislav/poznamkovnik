<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jedna vec na zozname. Celý riadok je veľké tlačidlo, štvorček stojí na okraji zošita. -->
<script lang="ts">
  import type { Clen, Polozka } from '@poznamkovnik/jadro'
  import { najdiClena } from '../../lib/app.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Stvorcek from '../../prvky/Stvorcek.svelte'
  import Znak from '../../prvky/Znak.svelte'
  import { textMnozstva } from './veci'

  let {
    polozka,
    clenovia,
    vObchode = false,
    nova = false,
    prepni,
    uprav,
  }: {
    polozka: Polozka
    clenovia: readonly Clen[]
    vObchode?: boolean
    /** Pridal ju niekto iný a človek ju vidí prvý raz. */
    nova?: boolean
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
    aria-label={[polozka.nazov, nova && txt().nakupy.nova, mnozstvo, polozka.poznamka, ktoBerie, cudzi && txt().nakupy.pridal(cudzi.meno)].filter(Boolean).join(', ')}
    onclick={prepni}
  >
    <Stvorcek zaskrtnuty={polozka.odskrtnute} />
    <span class="telo">
      <span class="riadok-1"><span class="nazov">{polozka.nazov}</span>{#if nova}<span class="nova">{txt().nakupy.nova}</span>{/if}{#if cudzi}<span class="kto" title={txt().nakupy.pridal(cudzi.meno)}><Znak meno={cudzi.meno} farba={cudzi.farba} zviera={cudzi.zviera} velkost={24} /></span>{/if}{#if mnozstvo}<span class="mnozstvo cisla">{mnozstvo}</span>{/if}</span>
      {#if polozka.poznamka}<span class="popis">{polozka.poznamka}</span>{/if}
      {#if ktoBerie}<span class="popis berie">{#if berie?.zviera && berie !== cudzi}<Znak {...berie} vTexte />{/if}{ktoBerie}</span>{/if}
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
    min-height: var(--riadok);
    padding: 0;
    border: 0;
    background: none;
    text-align: left;
    user-select: none;
    -webkit-user-select: none;
  }
  .telo {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: var(--rv) 8px var(--rv) 0;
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
    font-size: var(--p-3);
    font-weight: 550;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .nova {
    flex: none;
    align-self: center;
    padding: 1px 7px;
    border-radius: 999px;
    background: var(--pero-jemne);
    color: var(--pero);
    font-size: var(--p-1);
    font-weight: 650;
    line-height: 1.35;
  }
  .mnozstvo {
    flex: none;
    color: var(--text-2);
    text-align: right;
  }
  .popis {
    color: var(--text-3);
    font-size: var(--p-2);
    line-height: 1.25;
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

  .velka {
    --stvorcek: 32px;
  }
  .velka .hlavne {
    min-height: var(--riadok-obchod);
  }
  .velka .nazov {
    font-size: var(--p-4);
  }
  .velka .mnozstvo {
    font-size: 1.125rem;
  }
  .velka .popis {
    font-size: var(--p-3);
  }
  .velka .telo {
    padding-right: var(--m-4);
  }
</style>
