<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nákupný zoznam na lístku: odškrtávanie a pridávanie. Poradie určilo hlavné okno, je rovnaké ako v Nákupoch. -->
<script lang="ts">
  import { SvelteMap } from 'svelte/reactivity'
  import { txt } from '../lib/vzhlad.svelte'
  import type { VecNaListku } from './spravy'
  import Obrazok from './Obrazok.svelte'
  import Pridat from './Pridat.svelte'
  import { povedz, stav } from './stav.svelte'
  import Vec from './Vec.svelte'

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
    <Vec nazov={v.nazov} popis={v.poznamka} vpravo={v.mnozstvo} nova={v.nova && !jeKupena(v) ? `${v.nova} · ${txt().nakupy.nova}` : ''} hotova={jeKupena(v)} prepni={() => prepni(v)} />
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
  /* Na širokom lístku sú veci vo viacerých stĺpcoch. */
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr));
    align-items: start;
  }
  .prazdny {
    padding: 2px 14px;
    color: var(--text-2);
  }
  .kupene {
    margin-top: 3px;
    padding-top: 3px;
    border-top: 1px dashed var(--linka);
  }
</style>
