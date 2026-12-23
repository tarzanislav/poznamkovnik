<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Upozornenia v Nastaveniach. Kým ich server nedoručuje, niet čo nastaviť a nič sa neukáže. -->
<script lang="ts">
  import { jadro, skus } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { oznamChybu } from '../../lib/toasty.svelte'
  import Prepinac from '../../prvky/Prepinac.svelte'
  import { ptxt } from './texty.svelte'
  import ZapnutUpozornenia from './ZapnutUpozornenia.svelte'

  const { upozornenia, nastavenia } = jadro()
  const { dorucovanie } = upozornenia
  const stav = sleduj(() => dorucovanie.stav)
  const ucet = sleduj(() => nastavenia.ucet)
  const preco = $derived(stav.hodnota?.stav === 'vypnute' ? stav.hodnota.preco : undefined)
  /** Odber je, aj keď práve nechodí: vypnúť sa dá stále. */
  let zapnute = $state(false)
  $effect(() => {
    zapnute = preco === undefined || preco === 'vela_zariadeni' || preco === 'sluzba'
  })

  async function prepni(ano: boolean) {
    try {
      if (ano) await dorucovanie.zapni()
      else await dorucovanie.vypni()
    } catch {
      oznamChybu(ptxt().dorucenie.nepodariloSa)
    }
    const s = dorucovanie.stav.hodnota()
    zapnute = s.stav === 'zapnute' || s.preco === 'vela_zariadeni' || s.preco === 'sluzba'
  }
</script>

{#if stav.nacitane && preco !== 'server' && preco !== 'spolocne' && ucet.hodnota?.moduly.pripomienky !== false}
  <section class="harok" aria-label={ptxt().dorucenie.nadpis}>
    {#if preco === 'plocha' || preco === 'nevie'}
      <h2>{ptxt().dorucenie.nadpis}</h2>
      <p class="tlmene">{ptxt().dorucenie.preco[preco]}</p>
      {#if preco === 'plocha'}<ZapnutUpozornenia {preco} />{/if}
    {:else}
      <div>
        <Prepinac nazov={ptxt().dorucenie.prepinac} popis={ptxt().dorucenie.prepinacPopis} bind:zapnute zmena={(ano) => void prepni(ano)} />
        {#if preco && preco !== 'nezapnute'}<p class="male" role="status">{ptxt().dorucenie.preco[preco]}</p>{/if}
      </div>
      {#if ucet.hodnota}
        <Prepinac nazov={ptxt().dorucenie.skryt} popis={ptxt().dorucenie.skrytPopis} zapnute={ucet.hodnota.skryt_text_upozorneni} zmena={(ano) => void skus(() => nastavenia.upravUcet({ skryt_text_upozorneni: ano }))} />
      {/if}
    {/if}
  </section>
{/if}

<style>
  section {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-3);
    justify-items: start;
    padding: var(--m-4);
  }
  h2 {
    font-size: var(--p-3);
    font-weight: 620;
  }
</style>
