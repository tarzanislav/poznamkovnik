<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- „O aplikácii“: číslo verzie, kontrola novej verzie s jasnou odpoveďou a čo je nové. Dva riadky zoznamu. -->
<script lang="ts">
  import { getContext } from 'svelte'
  import { AKTUALIZUJ, type Aktualizovanie } from '../../lib/app.svelte'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import { platforma } from '../../platforma'
  import type { VysledokKontroly } from '../../platforma'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import novinky from '../../texty/novinky.json'

  const { pouzi } = getContext<Aktualizovanie>(AKTUALIZUJ)
  const nove = (novinky as Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>)[platforma.verzia]

  let zistuje = $state(false)
  let vysledok = $state.raw<VysledokKontroly>()
  let okno = $state(false)

  const odpoved = $derived.by(() => {
    const t = txt().verzia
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

<li>
  <button class="riadok" disabled={zistuje} onclick={skontroluj}>
    <Ikona meno="obnovit" />
    <span class="obsah">
      <b>{txt().verzia.skontrolovat}</b>
      <!-- Číslo verzie je hneď pod zoznamom. -->
      <span class="male tlmene" role="status">{odpoved ?? ''}</span>
    </span>
  </button>
  {#if vysledok?.stav === 'pripravena' && !zistuje}
    <div class="pouzit"><button class="tl hlavne" onclick={pouzi}>{vysledok.stiahnut ? txt().verzia.stiahnut : txt().verzia.obnovit}</button></div>
  {/if}
</li>
{#if nove}
  <li>
    <button class="riadok" onclick={() => (okno = true)}><Ikona meno="info" /><span class="obsah"><b>{txt().verzia.coJeNove}</b></span></button>
  </li>
{/if}

{#if okno && nove}
  <Okno nadpis={txt().verzia.coJeNove} zavri={() => (okno = false)}>
    <p class="male tlmene">{txt().nastavenia.verzia(platforma.verzia)}</p>
    <ul>
      {#each nove[vzhlad.teraz.jazyk] ?? nove.sk ?? [] as veta (veta)}<li>{veta}</li>{/each}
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
