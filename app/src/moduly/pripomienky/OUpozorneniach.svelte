<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kto má prvú pripomienku, dozvie sa raz, čo na tomto zariadení príde aj so zavretou aplikáciou a čo s tým môže urobiť.
     Keď sa to zmení (server začne doručovať, povolenie sa zruší), dozvie sa to znova. -->
<script lang="ts">
  import { jadro } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { ptxt } from './texty.svelte'
  import ZapnutUpozornenia, { daSaZapnut } from './ZapnutUpozornenia.svelte'

  const { upozornenia, nastavenia } = jadro()
  const stav = sleduj(() => upozornenia.dorucovanie.stav)
  const preco = $derived(stav.nacitane && stav.hodnota?.stav === 'vypnute' ? stav.hodnota.preco : undefined)
  // Pri serveri, ktorý nedoručuje, platí tá istá veta ako pred doručovaním; kto ju už čítal, nečíta ju druhý raz.
  const kluc = $derived(preco === 'server' ? 'm7.veta-otvorena' : `m7.veta-${preco}`)
  const videna = $derived(preco && nastavenia.zariadenie(kluc, false))
  let ukaz = $state(false)
  $effect(() => {
    ukaz = false
    return videna ? videna.subscribe((v) => (ukaz = videna.nacitane() && v === false)) : undefined
  })
  const ponuka = $derived(daSaZapnut(preco) ? preco : undefined)
</script>

{#if preco && ukaz}
  <div class="harok veta">
    <Ikona meno="info" />
    <div>
      {#if preco === 'nezapnute'}
        <p>{ptxt().dorucenie.ponuka}</p>
      {:else if preco === 'server'}
        <p>{ptxt().upozornenie.lenOtvorena}</p>
        <p class="male tlmene">{ptxt().upozornenie.kalendar}</p>
      {:else}
        <p>{ptxt().dorucenie.preco[preco]}</p>
        <p class="male tlmene">{ptxt().upozornenie.kalendar}</p>
      {/if}
      <div class="tlacidla">
        {#if ponuka}<ZapnutUpozornenia preco={ponuka} />{/if}
        <button class="tl" class:tiche={ponuka !== undefined} onclick={() => void nastavenia.nastavZariadenie(kluc, true)}>{preco === 'nezapnute' || preco === 'plocha' ? ptxt().dorucenie.terazNie : ptxt().upozornenie.rozumiem}</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .veta {
    display: flex;
    gap: var(--m-3);
    margin-bottom: var(--m-3);
    padding: var(--m-4);
  }
  .veta > div {
    display: grid;
    gap: var(--m-2);
    justify-items: start;
    min-width: 0;
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
</style>
