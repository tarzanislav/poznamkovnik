<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Prechod na novú ochranu (0026): čo sa zmení, ktoré zariadenia treba najprv aktualizovať a na koho čaká rodina. -->
<script lang="ts">
  import { jadro, kodChyby, najdiClena } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'

  let { zavri }: { zavri: () => void } = $props()

  const ochrana = sleduj(() => jadro().ucet.ochrana)
  const clenovia = sleduj(() => jadro().rodina.clenovia)
  const zariadenia = sleduj(() => jadro().ucet.zariadenia)
  const t = $derived(txt().ochrana)
  const stare = $derived((zariadenia.hodnota ?? []).filter((z) => !z.poznaOchranu2 && !z.totoZariadenie && z.zablokovane === undefined))
  const cakaNa = $derived((ochrana.hodnota?.rodina?.cakaNa ?? []).map((id) => najdiClena(clenovia.hodnota, id)?.meno || '…'))

  let bezi = $state(false)
  let chyba = $state('')
  async function zapni() {
    bezi = true
    chyba = ''
    try {
      await jadro().ucet.prejdiNaOchranu2()
    } catch (e) {
      chyba = kodChyby(e) === 'offline' ? t.offline : txt().spolocne.nepodariloSa
    } finally {
      bezi = false
    }
  }
</script>

{#snippet mena(zoznam: readonly string[])}
  <ul>{#each zoznam as m, i (i)}<li>{m}</li>{/each}</ul>
{/snippet}

<Okno nadpis={t.nadpis} {zavri}>
  {#if ochrana.hodnota?.ucet === 2}
    <p class="hotovo" role="status"><Ikona meno="fajka" />{ochrana.hodnota.rodina?.ochrana === 2 ? t.maRodina : t.maUcet}</p>
    {#if cakaNa.length > 0}
      <p>{t.cakaNa}</p>
      {@render mena(cakaNa)}
    {/if}
  {:else}
    <p>{t.popis}</p>
    {@render mena(t.body)}
    {#if stare.length > 0}
      <p><b>{t.najprv}</b></p>
      {@render mena(stare.map((z) => z.nazov))}
      <p class="male tlmene">{t.najprvText}</p>
    {/if}
    {#if chyba}<p role="alert">{chyba}</p>{/if}
    <button class="tl hlavne siroke" disabled={bezi} onclick={zapni}>{t.zapnut}</button>
  {/if}
</Okno>

<style>
  p {
    margin-bottom: var(--m-3);
  }
  ul {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
    margin-bottom: var(--m-4);
    padding-left: 1.1em;
    list-style: disc;
  }
  .hotovo {
    display: flex;
    align-items: center;
    gap: var(--m-3);
    font-weight: 600;
  }
</style>
