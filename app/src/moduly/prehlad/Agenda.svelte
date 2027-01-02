<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Sedem dní dopredu: pripomienky, termíny a sviatky po dňoch. Deň, v ktorom nič nie je, sa vynechá. -->
<script lang="ts">
  import { chod } from '../../lib/cesta.svelte'
  import { velkeZaciatocne } from '../../lib/text'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { denSlovom } from '../pripomienky/logika'
  import { ikonaDna, popisDna } from '../dni/logika'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { popisSviatku } from './popis'
  import { htxt } from './texty.svelte'
  import Uloha from './Uloha.svelte'
  import type { Spolocne } from './zdroje.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'
  import kalendar from '../../obrazky/blok-agenda.webp?url'

  let { spolocne, nazov }: { spolocne: Spolocne; nazov: string } = $props()

  /** Toľko vecí; sviatky sa nerátajú. */
  const NAJVIAC = 12
  const dni = $derived.by(() => {
    let ostava = NAJVIAC
    return spolocne.dni
      .map((d) => {
        const veci = d.veci.slice(0, Math.max(0, ostava))
        ostava -= d.veci.length
        return { ...d, veci }
      })
      .filter((d) => d.veci.length > 0 || d.sviatky.length > 0 || d.ludia.length > 0)
  })
  const zvysok = $derived(spolocne.rozdelene.tyzden.length - NAJVIAC)
</script>

<section class="harok" aria-label={nazov}>
  <h2><ZnakCasti cast="prehlad" velkost={30} subor={kalendar} />{nazov}</h2>
  {#each dni as d (d.datum)}
    <h3 class:dnes={d.datum === spolocne.dnes}>{velkeZaciatocne(denSlovom(d.datum, spolocne.cas.teraz, txt().kod, ptxt()))}</h3>
    <ul>
      {#each d.sviatky as s (s.id)}
        <li class="sviatok"><Ikona meno="hviezda" velkost={22} /><span><b>{htxt().sviatky[s.id]}</b><span class="male">{popisSviatku(s, htxt())}</span></span></li>
      {/each}
      {#each d.ludia as v (v.den.id)}
        <li><button class="sviatok" data-druh={v.den.druh} onclick={() => chod('dni', v.den.osoba ?? v.den.id)}><Ikona meno={ikonaDna(v.den)} velkost={22} /><span><b>{v.den.nazov}</b><span class="male">{popisDna(v, ptxt())}</span></span></button></li>
      {/each}
      {#each d.veci as u (u.id)}<li><Uloha uloha={u} {spolocne} vDni /></li>{/each}
    </ul>
  {:else}
    <p class="prazdna">{htxt().prazdnaAgenda}</p>
  {/each}
  {#if zvysok > 0}<button class="tl tiche siroke" onclick={() => chod('pripomienky')}>{htxt().este(zvysok)}</button>{/if}
</section>

<style>
  h3 {
    padding: calc(var(--rv) + 2px) var(--m-4) 0 var(--vnutro);
    color: var(--text-2);
    font-size: var(--p-2);
  }
  .dnes {
    color: var(--pero);
    font-size: var(--p-3);
  }
  ul:not(:last-child) {
    border-bottom: 1px solid var(--linka);
  }
  .sviatok {
    display: grid;
    grid-template-columns: var(--okraj) minmax(0, 1fr);
    align-items: center;
    min-height: var(--riadok-2);
    padding: var(--rv) 8px var(--rv) 0;
  }
  button.sviatok {
    width: 100%;
    border: 0;
    background: none;
    text-align: left;
    overflow-wrap: anywhere;
  }
  button.sviatok:focus-visible {
    outline-offset: -3px;
  }
  .sviatok > :global(svg) {
    margin-left: calc(var(--vnutro) + 3px);
    color: var(--pero);
  }
  .sviatok span {
    display: grid;
    line-height: 1.25;
  }
  .sviatok .male {
    color: var(--text-2);
  }
  .prazdna {
    padding: 8px var(--m-4) var(--m-4) var(--vnutro);
    color: var(--text-2);
  }
</style>
