<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Číslo verzie, kontrola novej verzie s jasnou odpoveďou a čo je nové. Dva riadky zoznamu hore v Nastaveniach. -->
<script lang="ts">
  import { getContext } from 'svelte'
  import { AKTUALIZUJ, type Aktualizovanie } from '../../lib/app.svelte'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import { platforma } from '../../platforma'
  import type { VysledokKontroly } from '../../platforma'
  import Okno from '../../prvky/Okno.svelte'
  import novinky from '../../texty/novinky.json'
  import novinkyWindows from '../../texty/novinky-windows.json'
  import Nastroj from '../../prvky/Nastroj.svelte'

  const { pouzi, stahovanie, zrus } = getContext<Aktualizovanie>(AKTUALIZUJ)
  type Novinky = Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>
  const nove = (novinky as Novinky)[platforma.verzia]
  /** Čo je len vo Windows, stojí prvé. */
  const vety = $derived([...(__WINDOWS__ ? ((novinkyWindows as Novinky)[platforma.verzia]?.[vzhlad.teraz.jazyk] ?? []) : []), ...(nove?.[vzhlad.teraz.jazyk] ?? nove?.sk ?? [])])

  let zistuje = $state(false)
  let vysledok = $state.raw<VysledokKontroly>()
  let okno = $state(false)
  /** Zostava pre Windows bez podpisového kľúča novú verziu nájsť nevie, len ukáže, kde je (0015). */
  let rucne = $state(__WINDOWS__)
  if (__WINDOWS__) void platforma.windows?.aktualizujeSa().then((ano) => (rucne = !ano))

  const stahuje = $derived(stahovanie() !== undefined)
  // Dosťahované alebo prerušené: odpoveď spred sťahovania už neplatí.
  let stahovalo = false
  $effect(() => {
    if (stahovalo && !stahuje) void skontroluj()
    stahovalo = stahuje
  })

  const odpoved = $derived.by(() => {
    const t = txt().verzia
    if (stahuje) return t.stahuje
    if (zistuje) return t.zistuje
    switch (vysledok?.stav) {
      case 'najnovsia':
        return t.najnovsia
      case 'pripravena':
        return vysledok.stiahnut ? t.dostupna(Math.ceil(vysledok.stiahnut / 1_000_000)) : t.pripravena
      case 'bez_internetu':
        return t.bezInternetu
      case 'nezistene':
        return t.nezistene
    }
    return undefined
  })

  async function skontroluj() {
    zistuje = true
    vysledok = await platforma.skontrolujVerziu().catch(() => ({ stav: 'nezistene' }) as const)
    zistuje = false
  }
</script>

{#if __WINDOWS__ && rucne}
  {#await import('../windows/nacitaj').then((m) => m.nacitajVerziu()) then VerziaWindows}<li><VerziaWindows /></li>{:catch}{/await}
{:else}<li>
  <button class="riadok" disabled={zistuje || stahuje} onclick={skontroluj}>
    <Nastroj symbol="balik" farba={1} />
    <span class="obsah">
      <b>{txt().verzia.skontrolovat}</b>
      <span class="male tlmene">{#if !odpoved}{txt().nastavenia.verzia(platforma.verzia)}{/if}<span role="status">{odpoved ?? ''}</span>{#if stahuje}&nbsp;<span aria-hidden="true">{Math.floor((stahovanie() ?? 0) * 100)} %</span>{/if}</span>
    </span>
  </button>
  {#if stahuje}
    <div class="pouzit"><button class="tl" onclick={zrus}>{txt().spolocne.zrusit}</button></div>
  {:else if vysledok?.stav === 'pripravena' && !zistuje}
    <div class="pouzit"><button class="tl hlavne" onclick={pouzi}>{vysledok.stiahnut ? txt().verzia.stiahnut : txt().verzia.obnovit}</button></div>
  {/if}
</li>{/if}
{#if nove}
  <li>
    <button class="riadok" onclick={() => (okno = true)}><Nastroj symbol="noviny" farba={4} /><span class="obsah"><b>{txt().verzia.coJeNove}</b></span></button>
  </li>
{/if}

{#if okno && nove}
  <Okno nadpis={txt().verzia.coJeNove} zavri={() => (okno = false)}>
    <p class="male tlmene">{txt().nastavenia.verzia(platforma.verzia)}</p>
    <ul>
      {#each vety as veta (veta)}<li>{veta}</li>{/each}
    </ul>
  </Okno>
{/if}

<style>
  .riadok :global(> svg) {
    color: var(--text-2);
  }
  .obsah {
    flex-direction: column;
    gap: 0;
    align-items: flex-start;
    justify-content: center;
  }
  b {
    font-weight: 590;
  }
  .pouzit {
    padding: 0 var(--m-4) var(--m-3);
  }
  ul {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-2);
    margin: var(--m-3) 0 0;
    padding-left: 1.2em;
    list-style: disc;
  }
</style>
