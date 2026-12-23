<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Text kroku; čas v ňom je tlačidlo, ktoré spustí časovač. -->
<script lang="ts">
  import Ikona from '../../prvky/Ikona.svelte'
  import { odpocet, useky } from './cas'
  import { casovace, spusti } from './casovace.svelte'
  import { rtxt } from './texty.svelte'

  let { text, recept, cislo }: { text: string; recept: { readonly id: string; readonly nazov: string }; /** Od nuly. */ cislo: number } = $props()

  /** Bodka či čiarka hneď za časom ostane pri tlačidle, aby nezačínala nový riadok. */
  const casti = $derived.by(() => {
    const v = useky(text).map((u) => ({ ...u, za: '' }))
    v.forEach((u, i) => {
      const dalsi = v[i + 1]
      if (u.sekund === undefined || dalsi?.sekund !== undefined || !dalsi) return
      u.za = /^[.,;:!?)]*/.exec(dalsi.text)![0]
      dalsi.text = dalsi.text.slice(u.za.length)
    })
    return v
  })
</script>

{#each casti as u, i (i)}{#if u.sekund === undefined}{u.text}{:else}{@const { sekund } = u}{@const bezi = casovace.bezi(recept.id, cislo, u.text)}<span class="spolu"><button
      class="cas"
      class:bezi
      aria-label={bezi ? undefined : rtxt().varenie.spusti(u.text)}
      onclick={() => spusti({ co: `${recept.nazov}, ${rtxt().varenie.vKroku(cislo + 1).toLocaleLowerCase()}`, recept: recept.id, krok: cislo, cas: u.text }, sekund)}><Ikona meno="hodiny" />{#if bezi}<span class="len-citacka">{u.text}, </span><span class="cisla">{odpocet(casovace.ostava(bezi))}</span>{:else}{u.text}{/if}</button>{u.za}</span>{/if}{/each}

<style>
  .spolu {
    white-space: nowrap;
  }
  .cas {
    max-width: calc(100% - 1em);
    white-space: normal;
    /* Riadky textu sa pre tlačidlo nerozostúpia, dotyková plocha je aj tak vyššia. */
    margin: -5px 0;
    padding: 5px 0.65em 5px 0.5em;
    border: 0;
    border-radius: 999px;
    background: var(--pero-jemne);
    color: var(--pero);
    font: inherit;
    font-weight: 620;
    line-height: 1.3;
  }
  .cas > :global(svg) {
    display: inline;
    width: 1.05em;
    height: 1.05em;
    margin-right: 0.3em;
    vertical-align: -0.17em;
  }
  .bezi {
    background: var(--pero);
    color: var(--na-pere);
  }
  .cas:active {
    background: var(--stlacene);
  }
</style>
