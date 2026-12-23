<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kôš: čo sa zmazalo za posledných 30 dní, s jedným ťuknutím na obnovu. -->
<script lang="ts">
  import type { Poznamka, Priestor } from '@poznamkovnik/jadro'
  import { jadro, skus } from '../../lib/app.svelte'
  import type { Sledovana } from '../../lib/sleduj.svelte'
  import { sledujVsetky } from '../../lib/sleduj.svelte'
  import { oznam } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Prazdne from '../../prvky/Prazdne.svelte'
  import { dniVKosi, nahlad } from './logika'

  let { priestory, dozadu }: { priestory: Sledovana<readonly Priestor[]>; dozadu: () => void } = $props()

  const kos = sledujVsetky(() => (priestory.hodnota ?? []).map((p) => p.poznamky.kos))
  const zoradene = $derived([...kos.hodnota].sort((a, b) => (b.zmazane ?? 0) - (a.zmazane ?? 0)))

  async function obnov(p: Poznamka) {
    const vysledok = await skus(async () => {
      await jadro().priestor(p.priestor)!.poznamky.obnov(p.id)
      return true
    })
    if (vysledok) oznam(txt().poznamky.obnovena)
  }
</script>

<div class="kos">
  <header>
    <button class="tl-ikona" aria-label={txt().spolocne.spat} onclick={dozadu}><Ikona meno="dozadu" /></button>
    <h1>{txt().poznamky.kos}</h1>
  </header>
  {#if zoradene.length > 0}
    <p class="tlmene">{txt().poznamky.kosText}</p>
    <ul class="harok">
      {#each zoradene as p (p.id)}
        <li class="riadok">
          <span class="ikona"><Ikona meno="poznamky" /></span>
          <span class="obsah">
            <span class="text">
              <span class="nazov">{nahlad(p, txt()).nazov}</span>
              <span class="male tlmene">{txt().poznamky.zmazane(dniVKosi(p.zmazane ?? 0, Date.now()))}</span>
            </span>
            <button class="tl" onclick={() => obnov(p)}>{txt().spolocne.obnovit}</button>
          </span>
        </li>
      {/each}
    </ul>
  {:else if kos.nacitane}
    <Prazdne nadpis={txt().poznamky.kosPrazdny} text={txt().poznamky.kosText} />
  {/if}
</div>

<style>
  .kos {
    flex: 1;
    min-height: 0;
    padding: calc(var(--hore) + 10px) calc(16px + var(--vpravo)) var(--m-6) calc(16px + var(--vlavo));
    overflow-y: auto;
  }
  header {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-left: -10px;
    padding-bottom: 6px;
  }
  p {
    margin-bottom: var(--m-4);
  }
  .ikona {
    color: var(--text-3);
  }
  .obsah {
    flex-wrap: wrap;
  }
  .text {
    display: flex;
    flex: 1 1 8rem;
    flex-direction: column;
    min-width: 0;
  }
  .nazov {
    font-weight: 620;
    line-height: 1.3;
    overflow-wrap: break-word;
  }
  @media (min-width: 900px) {
    .kos {
      padding-top: 0;
    }
  }
</style>
