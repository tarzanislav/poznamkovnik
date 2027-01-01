<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Upozornenia v Nastaveniach. Kde sa do zavretej aplikácie doručiť nedajú, ostanú len voľby o tom, čo urobí niekto
     z rodiny: oznam a pípnutie v otvorenej aplikácii sa musí dať vypnúť všade. -->
<script lang="ts">
  import { NASTAVENIE_NAKUPU, NASTAVENIE_PRIDELENYCH, type VolbaNakupu } from '@poznamkovnik/jadro'
  import { jadro, skus } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { oznamChybu } from '../../lib/toasty.svelte'
  import { platforma } from '../../platforma'
  import Lenivo from '../../prvky/Lenivo.svelte'
  import Prepinac from '../../prvky/Prepinac.svelte'
  import { ptxt } from './texty.svelte'
  import ZapnutUpozornenia, { daSaZapnut } from './ZapnutUpozornenia.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  const { upozornenia, nastavenia, rodina } = jadro()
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

  const priestorRodiny = sleduj(() => rodina.priestor)
  const nakup = sleduj(() => nastavenia.zariadenie<VolbaNakupu>(NASTAVENIE_NAKUPU, 'raz'))
  const sNakupom = $derived(priestorRodiny.hodnota !== undefined && ucet.hodnota?.moduly['nakupy'] !== false && nakup.nacitane)
  const pridelene = sleduj(() => nastavenia.zariadenie<VolbaNakupu>(NASTAVENIE_PRIDELENYCH, 'raz'))
  const sPridelenymi = $derived(priestorRodiny.hodnota !== undefined && ucet.hodnota?.moduly['pripomienky'] !== false && pridelene.nacitane)
  const nastav = (kluc: string, v: VolbaNakupu) => void skus(() => nastavenia.nastavZariadenie(kluc, v))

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

{#snippet oRodine()}
  {#if sPridelenymi}
    <Prepinac nazov={ptxt().pridelene.upozornit} popis={ptxt().dorucenie.prepinacPopis} zapnute={pridelene.hodnota !== 'nie'} zmena={(ano) => nastav(NASTAVENIE_PRIDELENYCH, ano ? 'raz' : 'nie')} />
  {/if}
  {#if sNakupom}
    <Prepinac nazov={ptxt().nakup.upozornit} popis={ptxt().nakup.upozornitPopis} zapnute={nakup.hodnota !== 'nie'} zmena={(ano) => nastav(NASTAVENIE_NAKUPU, ano ? 'raz' : 'nie')} />
    {#if nakup.hodnota !== 'nie'}
      <Prepinac nazov={ptxt().nakup.opakovat} popis={ptxt().nakup.opakovatPopis} zapnute={nakup.hodnota === 'opakovane'} zmena={(ano) => nastav(NASTAVENIE_NAKUPU, ano ? 'opakovane' : 'raz')} />
    {/if}
  {/if}
{/snippet}

{#if stav.nacitane && preco !== 'spolocne' && (sNakupom || sPridelenymi || (preco !== 'server' && ['pripomienky', 'dni', 'napady'].some((m) => ucet.hodnota?.moduly[m] !== false)))}
  <section class="harok" aria-label={ptxt().dorucenie.nadpis}>
    {#if preco === 'plocha' || preco === 'nevie' || preco === 'server'}
      <h2><ZnakCasti cast="pripomienky" velkost={36} />{ptxt().dorucenie.nadpis}</h2>
      {#if preco !== 'server'}<p class="tlmene">{ptxt().dorucenie.preco[preco]}</p>{/if}
      {#if preco === 'plocha'}<ZapnutUpozornenia {preco} />{/if}
      {@render oRodine()}
    {:else}
      <div class="cely">
        <Prepinac nazov={ptxt().dorucenie.prepinac} popis={ptxt().dorucenie.prepinacPopis} bind:zapnute zmena={(ano) => void prepni(ano)}>{#snippet znak()}<ZnakCasti cast="pripomienky" velkost={36} />{/snippet}</Prepinac>
        {#if preco && preco !== 'nezapnute'}<p class="male" role="status">{ptxt().dorucenie.preco[preco]}</p>{/if}
      </div>
      {#if preco !== 'nezapnute' && daSaZapnut(preco)}<ZapnutUpozornenia {preco} />{/if}
      {#if zapnute}
        <p class="male tlmene">{#if platforma.telefon}{ptxt().dorucenie.ineZariadenie}{' '}{/if}{ptxt().dorucenie.vybaveneInde}</p>
      {/if}
      {#if platforma.telefon && !__WINDOWS__ && zapnute}
        <button class="tl tiche" onclick={() => (navod = true)}>{ptxt().dorucenie.navod.nadpis}</button>
      {/if}
      {@render oRodine()}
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
  /* Prepínač so znakom meria vlastnú šírku, preto ju musí dostať od riadka. */
  .cely {
    justify-self: stretch;
  }
  h2 {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: var(--p-3);
    font-weight: 620;
  }
</style>
