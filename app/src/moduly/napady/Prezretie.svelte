<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Týždenné prezretie: nové nápady po jednom, pri každom tri možnosti. Je to len karta, nič neupozorňuje. -->
<script lang="ts">
  import type { Napad } from '@poznamkovnik/jadro'
  import { ntxt } from './texty.svelte'
  import { odlozPrezretie, ponechaj, rozpracuj, zahod } from './ukony'

  let { cakaju, hranica }: { cakaju: readonly Napad[]; hranica: number } = $props()

  const n = $derived(cakaju[0])
  /** Druhé rýchle ťuknutie by rozhodlo už o ďalšom nápade, ktorý človek nečítal. */
  let pracuje = $state(false)
  async function urob(co: (n: Napad) => Promise<unknown>) {
    if (pracuje || !n) return
    pracuje = true
    await co(n)
    setTimeout(() => (pracuje = false), 350)
  }
  const { ponechat, rozpracovat, zahodit } = $derived(ntxt().prezretie)
</script>

{#if n}
  <section class="harok" aria-label={ntxt().prezretie.nadpis}>
    <h2>{ntxt().prezretie.nadpis}</h2>
    <p class="male tlmene">{ntxt().prezretie.caka(cakaju.length)}</p>
    <p class="text" aria-live="polite">{n.text}</p>
    <div class="tlacidla">
      <button class="tl" aria-label="{ponechat}: {n.text}" aria-disabled={pracuje} onclick={() => urob(ponechaj)}>{ponechat}</button>
      <button class="tl" aria-label="{rozpracovat}: {n.text}" aria-disabled={pracuje} onclick={() => urob((x) => rozpracuj(x, false))}>{rozpracovat}</button>
      <button class="tl" aria-label="{zahodit}: {n.text}" aria-disabled={pracuje} onclick={() => urob(zahod)}>{zahodit}</button>
      <button class="tl tiche" onclick={() => void odlozPrezretie(hranica)}>{ntxt().prezretie.neskor}</button>
    </div>
  </section>
{/if}

<style>
  section {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
    margin-bottom: var(--m-3);
    padding: var(--m-4);
    box-shadow: inset 0 0 0 2px var(--pero), var(--tien-1);
  }
  h2 {
    font-size: var(--p-3);
  }
  .text {
    display: -webkit-box;
    overflow: hidden;
    padding: 4px 0;
    font-size: 1.125rem;
    font-weight: 550;
    line-height: 1.35;
    white-space: pre-line;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 6;
    line-clamp: 6;
    overflow-wrap: anywhere;
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
</style>
