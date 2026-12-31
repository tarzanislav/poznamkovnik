<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pripomienky na lístku: čo mešká a najbližších sedem dní. Odškrtnutá chvíľu ostane, aby sa dal opraviť preklik. -->
<script lang="ts">
  import { SvelteMap } from 'svelte/reactivity'
  import { wtxt } from '../moduly/windows/texty.svelte'
  import Obrazok from './Obrazok.svelte'
  import Pridat from './Pridat.svelte'
  import { povedz, stav } from './stav.svelte'
  import Vec from './Vec.svelte'

  /** Ťuknuté, kým to hlavné okno nepotvrdí. */
  const tuknute = new SvelteMap<string, boolean>()
  $effect(() => {
    void stav.ulohy
    void stav.zlyhalo
    tuknute.clear()
  })
  let poskoky = $state(0)
  function prepni(id: string, ano: boolean) {
    if (ano) poskoky++
    tuknute.set(id, ano)
    povedz({ co: 'odskrtni', id, ano })
  }

  let text = $state('')
  $effect(() => {
    if (!stav.vratene) return
    text ||= stav.vratene
    stav.vratene = ''
  })
</script>

<div class="posun">
  {#each stav.ulohy ?? [] as s (s.nadpis)}
    <h2 class:meska={s.meska}>{s.nadpis}</h2>
    <ul>
      {#each s.veci as v (v.id)}
        {@const hotova = tuknute.get(v.id) ?? v.odskrtnute}
        <Vec nazov={v.nazov} vpravo={v.kedy} nova={hotova ? '' : v.nova} {hotova} prepni={() => prepni(v.id, !hotova)} />
      {/each}
    </ul>
  {:else}
    <p class="prazdny">{wtxt().listok.ziadnePripomienky}</p>
  {/each}
  <Obrazok {poskoky} />
</div>
<Pridat bind:text popis={wtxt().listok.pridatPripomienku} pridaj={(co) => povedz({ co: 'pridaj', text: co })} />

<style>
  .posun {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
  }
  .posun > :global(:not(.miesto)) {
    flex: none;
  }
  h2 {
    padding: 5px 14px 1px;
    color: var(--text-2);
    font-size: var(--p-1);
    font-weight: 700;
  }
  .meska {
    color: var(--chyba);
  }
  .prazdny {
    padding: 2px 14px;
    color: var(--text-2);
  }
</style>
