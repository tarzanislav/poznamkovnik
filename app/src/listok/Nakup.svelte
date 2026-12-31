<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nákupný zoznam na lístku: odškrtávanie a pridávanie. Poradie určilo hlavné okno, je rovnaké ako v Nákupoch. -->
<script lang="ts">
  import { SvelteMap } from 'svelte/reactivity'
  import { txt } from '../lib/vzhlad.svelte'
  import Stvorcek from '../prvky/Stvorcek.svelte'
  import type { VecNaListku } from './spravy'
  import Obrazok from './Obrazok.svelte'
  import Pridat from './Pridat.svelte'
  import { povedz, stav } from './stav.svelte'

  /**
   * Čo človek ťukol a hlavné okno ešte nepotvrdilo. Fajku vidno hneď a vec chvíľu ostane na mieste, aby sa dal opraviť
   * preklik (rovnako v Nakupy.svelte).
   */
  const tuknute = new SvelteMap<string, { readonly ano: boolean; readonly casovac: ReturnType<typeof setTimeout> }>()
  const jeKupena = (v: VecNaListku) => tuknute.get(v.id)?.ano ?? v.odskrtnute
  const veci = $derived(stav.veci ?? [])
  const kupit = $derived(veci.filter((v) => !v.odskrtnute || tuknute.get(v.id)?.ano))
  const kupene = $derived(veci.filter((v) => !kupit.includes(v)))

  let poskoky = $state(0)
  function prepni(v: VecNaListku) {
    const ano = !jeKupena(v)
    if (ano) poskoky++
    clearTimeout(tuknute.get(v.id)?.casovac)
    tuknute.set(v.id, { ano, casovac: setTimeout(() => tuknute.delete(v.id), 650) })
    povedz({ co: 'odskrtni', id: v.id, ano })
  }

  let pole: { zaostri: () => void }
  $effect(() => {
    const zaostri = () => document.hasFocus() && document.activeElement === document.body && pole.zaostri()
    addEventListener('focus', zaostri)
    zaostri()
    return () => removeEventListener('focus', zaostri)
  })

  let text = $state('')
  // Čo sa nepridalo, ostane napísané.
  $effect(() => {
    if (!stav.vratene) return
    text ||= stav.vratene
    stav.vratene = ''
  })
</script>

{#snippet zoznam(polozky: readonly VecNaListku[])}
  {#each polozky as v (v.id)}
    <li>
      <button class="vec" class:kupena={jeKupena(v)} role="checkbox" aria-checked={jeKupena(v)} aria-label={[v.nazov, v.mnozstvo, v.poznamka].filter(Boolean).join(', ')} onclick={() => prepni(v)}>
        <Stvorcek zaskrtnuty={jeKupena(v)} />
        <span class="telo"><span class="nazov">{v.nazov}</span>{#if v.poznamka}<span class="popis">{v.poznamka}</span>{/if}</span>
        {#if v.mnozstvo}<span class="mnozstvo cisla">{v.mnozstvo}</span>{/if}
      </button>
    </li>
  {/each}
{/snippet}

<div class="posun">
  {#if stav.veci?.length === 0}<p class="prazdny">{txt().nakupy.prazdnyNadpis}</p>{/if}
  <ul>{@render zoznam(kupit)}</ul>
  {#if kupene.length > 0}<ul class="kupene" aria-label={txt().nakupy.odskrtnute}>{@render zoznam(kupene)}</ul>{/if}
  <Obrazok {poskoky} />
</div>
<Pridat bind:this={pole} bind:text popis={txt().nakupy.pridat} pridaj={(co) => povedz({ co: 'pridaj', text: co })} />

<style>
  .posun {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    padding-top: 2px;
    overflow-y: auto;
  }
  .posun > :global(:not(.miesto)) {
    flex: none;
  }
  .prazdny {
    padding: 2px 14px;
    color: var(--text-2);
  }
  .vec {
    display: grid;
    grid-template-columns: var(--okraj) minmax(0, 1fr) auto;
    align-items: center;
    width: 100%;
    min-height: var(--riadok);
    padding: var(--rv) 14px var(--rv) 0;
    border: 0;
    background: none;
    text-align: left;
    user-select: none;
    -webkit-user-select: none;
  }
  .vec:hover {
    background: var(--papier-2);
  }
  .telo {
    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .nazov {
    font-size: var(--p-3);
    font-weight: 520;
    line-height: 1.2;
  }
  .popis,
  .mnozstvo {
    color: var(--text-2);
    line-height: 1.2;
  }
  .mnozstvo {
    padding-left: 8px;
  }
  .kupena .nazov {
    color: var(--text-2);
    font-weight: 500;
    text-decoration: line-through;
    text-decoration-thickness: 1.5px;
  }
  .kupene {
    margin-top: 3px;
    padding-top: 3px;
    border-top: 1px dashed var(--linka);
  }
</style>
