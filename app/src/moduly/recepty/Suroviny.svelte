<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Suroviny na odškrtávanie: vľavo koľko, vpravo čoho. Odškrtnutie platí len v tomto zariadení a na jedno varenie. -->
<script lang="ts">
  import type { Recept } from '@poznamkovnik/jadro'
  import { txt } from '../../lib/vzhlad.svelte'
  import Stvorcek from '../../prvky/Stvorcek.svelte'
  import { textMiery } from './jednotky'
  import { prepocitaj } from './porcie'
  import { poCastiach } from './suroviny'
  import { rtxt } from './texty.svelte'
  import { stavVarenia, zmenVarenie } from './varenie.svelte'

  let { recept, porcie }: { recept: Recept; porcie: number } = $props()

  const odskrtnute = $derived(stavVarenia(recept.id)?.odskrtnute ?? [])
  const casti = $derived(poCastiach(recept.suroviny.map((s) => prepocitaj(s, recept.porcie, porcie))))
  const prepni = (id: string) => zmenVarenie(recept.id, { odskrtnute: odskrtnute.includes(id) ? odskrtnute.filter((x) => x !== id) : [...odskrtnute, id] })
</script>

<div class="vsetky">
  {#each casti as c, i (i)}
    {#if c.nadpis}<h3>{c.nadpis}</h3>{/if}
    <ul aria-label={c.nadpis}>
      {#each c.suroviny as s (s.id)}
        {@const miera = textMiery(s, rtxt().jednotky, txt().kod)}
        {@const hotovo = odskrtnute.includes(s.id)}
        <li>
          <button role="checkbox" aria-checked={hotovo} class:hotovo onclick={() => prepni(s.id)}>
            <Stvorcek zaskrtnuty={hotovo} />
            <span class="miera cisla">{miera}</span>
            <span class="co">{s.nazov}{#if s.poznamka}<span class="poznamka">, {s.poznamka}</span>{/if}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/each}
</div>

<style>
  h3 {
    padding: calc(var(--rv) + 4px) var(--m-4) 0 var(--vnutro);
    color: var(--text-2);
    font-size: var(--p-2);
  }
  li:not(:last-child) {
    border-bottom: 1px solid var(--linka);
  }
  button {
    display: grid;
    grid-template-columns: var(--okraj) minmax(4.6em, auto) minmax(0, 1fr);
    gap: 0 10px;
    align-items: center;
    width: 100%;
    min-height: var(--riadok);
    padding: var(--rv) var(--m-4) var(--rv) 0;
    border: 0;
    background: none;
    line-height: 1.25;
    text-align: left;
  }
  button:active {
    background: var(--papier-2);
  }
  .miera {
    font-weight: 640;
  }
  .co {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .poznamka {
    color: var(--text-2);
  }
  .hotovo .miera,
  .hotovo .co {
    color: var(--text-3);
    text-decoration: line-through;
    text-decoration-thickness: 1.5px;
  }
  .hotovo .miera {
    font-weight: 500;
  }
  /* Názvy pod sebou, nech je množstvo akokoľvek dlhé. */
  @supports (grid-template-columns: subgrid) {
    .vsetky {
      display: grid;
      grid-template-columns: var(--okraj) fit-content(46%) minmax(0, 1fr);
      column-gap: 10px;
    }
    h3 {
      grid-column: 1 / -1;
    }
    ul,
    li,
    button {
      display: grid;
      grid-template-columns: subgrid;
      grid-column: 1 / -1;
    }
  }
  /* Pri veľkom písme na úzkom telefóne ide názov pod množstvo. */
  @container suroviny (max-width: 17rem) {
    .vsetky {
      display: block;
    }
    ul,
    li {
      display: block;
    }
    button {
      grid-template-columns: var(--okraj) minmax(0, 1fr);
    }
    .co {
      grid-column: 2;
    }
  }
</style>
