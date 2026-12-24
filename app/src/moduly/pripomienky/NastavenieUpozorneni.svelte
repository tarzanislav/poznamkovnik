<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Upozornenia v Nastaveniach. Kým ich server nedoručuje, niet čo nastaviť a nič sa neukáže. -->
<script lang="ts">
  import { jadro, skus } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { oznamChybu } from '../../lib/toasty.svelte'
  import { platforma } from '../../platforma'
  import Lenivo from '../../prvky/Lenivo.svelte'
  import Prepinac from '../../prvky/Prepinac.svelte'
  import { ptxt } from './texty.svelte'
  import ZapnutUpozornenia, { daSaZapnut } from './ZapnutUpozornenia.svelte'

  const { upozornenia, nastavenia } = jadro()
  const { dorucovanie } = upozornenia
  const stav = sleduj(() => dorucovanie.stav)
  const ucet = sleduj(() => nastavenia.ucet)
  const preco = $derived(stav.hodnota?.stav === 'vypnute' ? stav.hodnota.preco : undefined)
  /** Odber je, aj keď práve nechodí: vypnúť sa dá stále. */
  const jeZapnute = (p: typeof preco) => p === undefined || p === 'vela_zariadeni' || p === 'sluzba' || p === 'telefon_obmedzene'
  let zapnute = $state(false)
  $effect(() => {
    zapnute = jeZapnute(preco)
  })
  let navod = $state(false)

  async function prepni(ano: boolean) {
    try {
      if (ano) await dorucovanie.zapni()
      else await dorucovanie.vypni()
    } catch {
      oznamChybu(ptxt().dorucenie.nepodariloSa)
    }
    const s = dorucovanie.stav.hodnota()
    zapnute = jeZapnute(s.stav === 'vypnute' ? s.preco : undefined)
  }
</script>

{#if stav.nacitane && preco !== 'server' && preco !== 'spolocne' && ['pripomienky', 'dni', 'napady'].some((m) => ucet.hodnota?.moduly[m] !== false)}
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
      {#if preco !== 'nezapnute' && daSaZapnut(preco)}<ZapnutUpozornenia {preco} />{/if}
      {#if zapnute}
        <p class="male tlmene">{#if platforma.telefon}{ptxt().dorucenie.ineZariadenie}{' '}{/if}{ptxt().dorucenie.vybaveneInde}</p>
      {/if}
      {#if platforma.telefon && !__WINDOWS__ && zapnute}
        <button class="tl tiche" onclick={() => (navod = true)}>{ptxt().dorucenie.navod.nadpis}</button>
      {/if}
      {#if ucet.hodnota}
        <Prepinac nazov={ptxt().dorucenie.skryt} popis={ptxt().dorucenie.skrytPopis} zapnute={ucet.hodnota.skryt_text_upozorneni} zmena={(ano) => void skus(() => nastavenia.upravUcet({ skryt_text_upozorneni: ano }))} />
      {/if}
    {/if}
  </section>
{/if}
{#if navod}<Lenivo nacitaj={() => import('./NavodTelefon.svelte').then((m) => m.default)} vlastnosti={{ zavri: () => (navod = false) }} />{/if}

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
