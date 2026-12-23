<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Odkazy od ľudí: len v účte autora. Text odkazu je cudzí vstup, zobrazuje sa vždy len ako obyčajný text. -->
<script lang="ts">
  import type { AutorOdkazov, OdkazOdCloveka } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import { kodChyby, skus } from '../../lib/app.svelte'
  import { kedy } from '../../lib/cas'
  import { spat } from '../../lib/cesta.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Otazka from '../../prvky/Otazka.svelte'
  import Prazdne from '../../prvky/Prazdne.svelte'
  import { IKONY_DRUHOV, rozdel } from './logika'
  import Odkaz from './Odkaz.svelte'

  let { autor }: { autor: AutorOdkazov } = $props()

  const zoznam = sleduj(() => autor.zoznam)
  const skupiny = $derived(rozdel(zoznam.hodnota ?? []))
  let otvoreny = $state<string>()
  const odkaz = $derived(zoznam.hodnota?.find((x) => x.id === otvoreny))
  /** Čo sa má naraz zmazať. Zoznam sa zapamätá pri ťuknutí, aby otázka nezmazala aj odkaz, ktorý prišiel až potom. */
  let naraz = $state.raw<readonly string[]>()
  let cita = $state(false)
  let offline = $state(false)

  async function obnov() {
    if (cita) return
    cita = true
    try {
      await autor.obnov()
      offline = false
    } catch (e) {
      offline = kodChyby(e) === 'offline'
    }
    cita = false
  }
  $effect(() => untrack(() => void obnov()))

  function otvor(x: OdkazOdCloveka) {
    otvoreny = x.id
    void autor.precitaj(x.id).catch(() => {})
  }
</script>

{#snippet riadok(x: OdkazOdCloveka)}
  <li>
    <button class="riadok" onclick={() => otvor(x)}>
      <Ikona meno={IKONY_DRUHOV[x.druh ?? 'chyba']} />
      <span class="obsah">
        <span class="text">
          <span class="uryvok" class:neprecitane={!x.precitane}>{x.text || txt().odkazy.bezTextu}</span>
          <span class="male tlmene">{kedy(x.prislo, Date.now(), txt())}{#if x.odpovedane}, {txt().odkazy.autor.odpovedane}{/if}</span>
        </span>
        {#if !x.precitane}<span class="nove">{txt().odkazy.nove}</span>{/if}
      </span>
    </button>
  </li>
{/snippet}

{#snippet vsetky(nadpis: string, odkazy: readonly OdkazOdCloveka[])}
  {#if odkazy.length > 1}
    <button class="tl tiche" aria-describedby={nadpis} onclick={() => (naraz = odkazy.map((x) => x.id))}>{txt().odkazy.autor.zmazatVsetky}</button>
  {/if}
{/snippet}

<div class="stranka">
  <header>
    <button class="tl-ikona" aria-label={txt().spolocne.spat} onclick={() => spat('nastavenia')}><Ikona meno="dozadu" /></button>
    <h1>{txt().odkazy.autor.nadpis}</h1>
    <button class="tl-ikona obnov" aria-label={txt().odkazy.autor.obnovit} aria-disabled={cita} onclick={obnov}><Ikona meno="obnovit" /></button>
  </header>

  <div class="len-citacka" role="status">{cita ? txt().spolocne.nacitavaSa : ''}</div>
  {#if offline}<p class="pod" role="alert">{txt().odkazy.autor.offline}</p>{/if}

  {#each skupiny.podlaDruhu as s (s.druh)}
    <section aria-labelledby="odkazy-{s.druh}">
      <h2 id="odkazy-{s.druh}">{txt().odkazy.autor.skupiny[s.druh]}</h2>
      <ul class="harok">{#each s.odkazy as x (x.id)}{@render riadok(x)}{/each}</ul>
      {@render vsetky(`odkazy-${s.druh}`, s.odkazy)}
    </section>
  {:else}
    {#if zoznam.nacitane && !cita}<section class="harok"><Prazdne nadpis={txt().odkazy.autor.prazdne} text={txt().odkazy.autor.prazdneText} /></section>{/if}
  {/each}

  {#if skupiny.vybavene.length > 0}
    <section aria-labelledby="odkazy-vybavene">
      <h2 id="odkazy-vybavene">{txt().odkazy.autor.vybavene}</h2>
      <ul class="harok">{#each skupiny.vybavene as x (x.id)}{@render riadok(x)}{/each}</ul>
      {@render vsetky('odkazy-vybavene', skupiny.vybavene)}
    </section>
  {/if}

  {#if skupiny.necitatelne.length > 0}
    <section class="harok karta">
      <p>{txt().odkazy.autor.necitatelne(skupiny.necitatelne.length)}</p>
      <button class="tl" onclick={() => void skus(() => autor.zmaz(skupiny.necitatelne.map((x) => x.id)))}>{txt().spolocne.zmazat}</button>
    </section>
  {/if}
</div>

{#if odkaz}
  {#key odkaz.id}<Odkaz {autor} {odkaz} zavri={() => (otvoreny = undefined)} />{/key}
{/if}

{#if naraz}
  {@const ids = naraz}
  <Otazka
    nadpis={txt().odkazy.autor.zmazatNarazOtazka(ids.length)}
    text={txt().odkazy.autor.zmazatNarazText}
    tlacidlo={txt().odkazy.autor.zmazatVsetky}
    zavri={() => (naraz = undefined)}
    ano={() => void skus(() => autor.zmaz(ids))}
  />
{/if}

<style>
  .obnov {
    margin-left: auto;
  }
  ul {
    overflow: hidden;
  }
  .riadok :global(> svg) {
    color: var(--text-2);
  }
  .obsah.obsah {
    flex-wrap: wrap;
  }
  .text {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    flex: 1 1 8rem;
    gap: 2px;
    min-width: 0;
  }
  .uryvok {
    display: -webkit-box;
    overflow: hidden;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  .neprecitane {
    font-weight: 640;
  }
  .nove {
    flex: none;
    padding: 2px 10px;
    border-radius: 999px;
    background: var(--pero);
    color: var(--na-pere);
    font-size: var(--p-1);
    font-weight: 620;
  }
  .karta {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-3);
    justify-items: start;
    padding: var(--m-4);
  }
</style>
