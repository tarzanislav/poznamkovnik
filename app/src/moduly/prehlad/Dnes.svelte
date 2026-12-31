<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Dnešný deň: pozdrav, dátum, sviatok a meniny. Dátum je najväčší, ten sa hľadá najčastejšie. -->
<script lang="ts">
  import { sviatky } from '@poznamkovnik/jadro'
  import { denSuboru } from '../../lib/cas'
  import { velkeZaciatocne } from '../../lib/text'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'
  import { nacitajUpravu } from './nacitaj'
  import Lenivo from '../../prvky/Lenivo.svelte'
  import { meniny } from './meniny'
  import { htxt } from './texty.svelte'
  import type { Spolocne } from './zdroje.svelte'
  import { popisSviatku } from './popis'

  let { spolocne, nazov }: { spolocne: Spolocne; nazov: string } = $props()

  const hodina = $derived(new Date(spolocne.cas.teraz).getHours())
  /** Rovnaké hranice má pozdrav (texty/prehlad). */
  const dennaDoba = $derived(hodina >= 5 && hodina < 9 ? 'rano' : hodina >= 9 && hodina < 18 ? 'den' : 'vecer')

  const den = $derived(new Date(`${spolocne.dnes}T12:00:00`))
  const datum = $derived(velkeZaciatocne(new Intl.DateTimeFormat(txt().kod, { weekday: 'long', day: 'numeric', month: 'long' }).format(den)).replace(/(\d\.?) /g, '$1\u00a0'))
  const zajtra = $derived(denSuboru(new Date(den.getFullYear(), den.getMonth(), den.getDate() + 1)))
  const krajina = $derived(spolocne.krajina.krajina)
  const sviatkyDnes = $derived(krajina ? sviatky(krajina, spolocne.dnes, 1) : [])
  const [dnesMa, zajtraMa] = $derived(krajina ? [meniny(krajina, spolocne.dnes), meniny(krajina, zajtra)] : ['', ''])

  let vyber = $state(false)
</script>

<section class="harok" aria-label={nazov}>
  <div class="hlava">
    <div>
      <p class="pozdrav">{htxt().pozdrav(hodina)}</p>
      <h2><time datetime={spolocne.dnes}>{datum}</time></h2>
    </div>
    <ZnakCasti cast={dennaDoba} obraz="blok-{dennaDoba}" velkost={56} />
  </div>
  {#each sviatkyDnes as s (s.id)}
    <p class="sviatok"><Ikona meno="hviezda" velkost={22} /><span><b>{htxt().sviatky[s.id]}</b><br />{popisSviatku(s, htxt())}</span></p>
  {/each}
  {#if dnesMa}<p class="meniny">{htxt().meniny(dnesMa)}</p>{/if}
  {#if zajtraMa}<p class="zajtra">{htxt().meninyZajtra(zajtraMa)}</p>{/if}
  {#if spolocne.krajina.nacitane && krajina === undefined}
    <button class="tl" onclick={() => (vyber = true)}><Ikona meno="kalendar" velkost={22} />{htxt().vybratKrajinu}</button>
  {/if}
</section>

{#if vyber}<Lenivo nacitaj={nacitajUpravu} vlastnosti={{ zavri: () => (vyber = false) }} />{/if}

<style>
  section {
    display: grid;
    gap: 2px;
    justify-items: start;
    line-height: 1.4;
    padding: var(--m-3) var(--m-4) var(--m-3) var(--vnutro);
  }
  .pozdrav,
  .zajtra {
    color: var(--text-2);
  }
  .hlava {
    display: flex;
    gap: var(--m-3);
    align-items: center;
    justify-content: space-between;
    justify-self: stretch;
  }
  .hlava > div {
    min-width: 0;
  }
  h2 {
    font-size: min(var(--p-5), 9vw);
  }
  .meniny {
    margin-top: 2px;
    font-size: var(--p-3);
    font-weight: 550;
  }
  .sviatok {
    display: flex;
    gap: 10px;
    margin-top: var(--m-2);
    padding: 10px 14px 10px 10px;
    border-radius: var(--r-ovladac);
    background: var(--pero-jemne);
    color: var(--pero);
    line-height: 1.35;
  }
  .sviatok :global(svg) {
    margin-top: 1px;
  }
  button {
    margin-top: var(--m-3);
  }
</style>
