<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jeden človek: jeho dni, darčeky a čo je dobré o ňom vedieť. -->
<script lang="ts">
  import { type Datum, najblizsieDni, type Osoba, type Prilezitost } from '@poznamkovnik/jadro'
  import { spat } from '../../lib/cesta.svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Dorucenie from '../pripomienky/Dorucenie.svelte'
  import Darcek from './Darcek.svelte'
  import { celeMeno, rozdelDarceky } from './logika'
  import NovyDarcek from './NovyDarcek.svelte'
  import Obrazovka from './Obrazovka.svelte'
  import OknoDarceka from './OknoDarceka.svelte'
  import OknoDna from './OknoDna.svelte'
  import OknoOsoby from './OknoOsoby.svelte'
  import RiadokDna from './RiadokDna.svelte'
  import { dtxt } from './texty.svelte'
  import type { SledovaniLudia } from './zdroje.svelte'

  let { osoba, ludia, dnes }: { osoba: Osoba; ludia: SledovaniLudia; dnes: Datum } = $props()

  const lista = sledujListu()
  const dni = $derived(najblizsieDni(ludia.dni.filter((d) => d.osoba === osoba.id), dnes))
  const jeho = $derived(ludia.darceky.filter((d) => d.osoba === osoba.id))
  const darceky = $derived(rozdelDarceky(jeho))
  const plany = $derived(ludia.plany.filter((p) => p.osoby[osoba.id]))
  const nazovPlanu = (id: string | undefined) => ludia.plany.find((p) => p.id === id)?.sezona

  let okno = $state<{ co: 'osoba' | 'novyDen' } | { co: 'den'; den: Prilezitost } | { co: 'darcek'; id: string }>()
  const otvoreny = $derived.by(() => {
    const o = okno
    return o?.co === 'darcek' ? jeho.find((d) => d.id === o.id) : undefined
  })
  const zavri = () => (okno = undefined)
  const menu = $derived([
    { text: dtxt().clovek.upravit, ikona: 'pero' as const, akcia: () => (okno = { co: 'osoba' }) },
    { text: dtxt().clovek.pridatDen, ikona: 'kalendar' as const, akcia: () => (okno = { co: 'novyDen' }) },
    // Na kartičke je najbližší deň človeka; kto žiadny nemá, nemal by na nej nič.
    ...(lista.zapnuty('nastenka') && dni.some((v) => v.den.id.startsWith(osoba.id)) ? [{ text: txt().moduly.pripnutNaNastenku, ikona: 'nastenka' as const, akcia: () => void import('../nastenka/nacitaj').then((m) => m.nacitajUkony()).then((m) => m.pripni(osoba, 'osoba')) }] : []),
  ])

  function otvorDen(id: string) {
    const den = ludia.prilezitosti.find((p) => p.id === id)
    okno = den ? { co: 'den', den } : { co: 'osoba' }
  }
</script>

<Obrazovka nadpis={celeMeno(osoba)} podnadpis={osoba.vztah} {menu}>
  <section class="harok" aria-label={dtxt().najblizsie}>
    <ul>{#each dni as v (v.den.id)}<li><RiadokDna vyskyt={v} sam={v.den.nazov === osoba.meno || v.den.id.startsWith(osoba.id)} otvor={() => otvorDen(v.den.id)} /></li>{/each}</ul>
    {#if !osoba.narodeniny}<button class="tl tiche siroke doplnit" onclick={() => (okno = { co: 'osoba' })}><Ikona meno="kalendar" velkost={22} />{dtxt().clovek.doplnit}</button>{/if}
    {#if dni[0] && dni[0].den.kroky.length > 0}{#key dni[0].den.id}<div class="dorucenie"><Dorucenie id={dni[0].den.id} /></div>{/key}{/if}
  </section>

  {#if !osoba.pamiatka}
    <section class="harok" aria-label={dtxt().darceky.nadpis}>
      <h2>{dtxt().darceky.nadpis}</h2>
      <div class="novy"><NovyDarcek osoba={osoba.id} darceky={jeho} /></div>
      <ul>{#each darceky.aktivne as d (d.id)}<li><Darcek darcek={d} plan={nazovPlanu(d.plan)} otvor={() => (okno = { co: 'darcek', id: d.id })} /></li>{/each}</ul>
    </section>
  {/if}
  {#if darceky.darovane.length > 0}
    <section class="harok" aria-label={dtxt().darceky.darovane}>
      <h2>{dtxt().darceky.darovane}</h2>
      <ul>{#each darceky.darovane as d (d.id)}<li><Darcek darcek={d} otvor={() => (okno = { co: 'darcek', id: d.id })} /></li>{/each}</ul>
    </section>
  {/if}

  {#if osoba.velkosti || osoba.poznamky}
    <section class="harok" aria-label={dtxt().clovek.dobreVediet}>
      <h2>{dtxt().clovek.dobreVediet}</h2>
      <dl>
        {#if osoba.velkosti}<dt>{dtxt().clovek.velkosti}</dt><dd>{osoba.velkosti}</dd>{/if}
        {#if osoba.poznamky}<dt>{dtxt().clovek.poznamky}</dt><dd>{osoba.poznamky}</dd>{/if}
      </dl>
    </section>
  {/if}
  <button class="tl siroke" onclick={() => (okno = { co: 'osoba' })}><Ikona meno="pero" velkost={20} />{dtxt().clovek.upravit}</button>
</Obrazovka>

{#if okno?.co === 'osoba'}
  <OknoOsoby {osoba} {zavri} zmazane={() => spat('dni')} />
{:else if okno?.co === 'novyDen'}
  <OknoDna osoba={osoba.id} {zavri} />
{:else if okno?.co === 'den'}
  <OknoDna den={okno.den} {zavri} />
{:else if otvoreny}
  {#key otvoreny.id}<OknoDarceka darcek={otvoreny} {plany} {zavri} />{/key}
{/if}

<style>
  .doplnit {
    min-height: 56px;
    border-radius: 0;
  }
  .dorucenie {
    padding: 0 var(--m-4) var(--m-3);
  }
  .dorucenie:not(:has(*)) {
    display: none;
  }
  .novy {
    padding: 4px var(--m-3) var(--m-3);
  }
  dl {
    margin: 0;
    padding: 0 var(--m-4) var(--m-4);
  }
  dt {
    color: var(--text-2);
    font-size: var(--p-2);
  }
  dd {
    margin: 0 0 var(--m-2);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
