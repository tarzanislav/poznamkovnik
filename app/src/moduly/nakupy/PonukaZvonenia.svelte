<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jediná ponuka zapnúť upozornenia pri nákupe: ukáže sa pri prvej novej veci od iného a po „Teraz nie“ už nikdy. -->
<script lang="ts">
  import { jadro, skus } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import ZapnutUpozornenia from '../pripomienky/ZapnutUpozornenia.svelte'

  const KLUC = 'nakup-ponuka'
  const { upozornenia, nastavenia } = jadro()
  const stav = sleduj(() => upozornenia.dorucovanie.stav)
  const odmietol = sleduj(() => nastavenia.zariadenie(KLUC, false))
  const preco = $derived(stav.nacitane && stav.hodnota?.stav === 'vypnute' ? stav.hodnota.preco : undefined)
</script>

{#if odmietol.nacitane && !odmietol.hodnota && (preco === 'nezapnute' || preco === 'plocha')}
  <section class="harok" aria-label={ptxt().dorucenie.nadpis}>
    <p>{ptxt().nakup.ponuka}</p>
    <div>
      <ZapnutUpozornenia {preco} />
      <button class="tl tiche" onclick={() => void skus(() => nastavenia.nastavZariadenie(KLUC, true))}>{ptxt().dorucenie.terazNie}</button>
    </div>
  </section>
{/if}

<style>
  section {
    display: grid;
    gap: var(--m-2);
    margin-bottom: var(--m-3);
    padding: var(--m-3) var(--m-4);
  }
  div {
    display: flex;
    flex-wrap: wrap;
    gap: var(--m-2);
  }
</style>
