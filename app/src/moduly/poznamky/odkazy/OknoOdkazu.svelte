<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nový odkaz alebo zmena starého: adresa, názov, symbol a farba. -->
<script lang="ts">
  import type { Odkaz } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import { adresaOdkazu } from '@poznamkovnik/jadro/nastenka'
  import { nazovDlazdice, odkazZTextu, textyDlazdic } from '../../../lib/dlazdice'
  import { vzhlad, txt } from '../../../lib/vzhlad.svelte'
  import Okno from '../../../prvky/Okno.svelte'
  import VyberFarby from '../../../prvky/VyberFarby.svelte'
  import VyberSymbolu from '../../../prvky/VyberSymbolu.svelte'

  let { odkaz, uloz, zmaz, zavri }: { /** Chýba pri novom. */ odkaz?: Odkaz | undefined; uloz: (o: { adresa: string; nazov: string; symbol: string; farba: number }) => void; zmaz?: () => void; zavri: () => void } = $props()

  const t = $derived(textyDlazdic(vzhlad.teraz.jazyk))
  // Okno patrí jednému odkazu; čo sa v ňom zmení inde, kým je otvorené, rozpísané neprepíše.
  const povodny = untrack(() => odkaz)
  let adresa = $state(povodny?.adresa ?? '')
  let nazov = $state(povodny?.nazov ?? '')
  let symbol = $state(povodny?.symbol)
  let farba = $state(povodny?.farba)
  let zle = $state(false)
  /** Kým si človek nevyberie sám, mení sa symbol, farba aj názov podľa adresy. */
  const sam = $derived(odkazZTextu(adresa))
  const novyNazov = $derived(nazovDlazdice(nazov) || sam?.nazov || '')
  const navrh = $derived(sam && (nazovDlazdice(nazov) ? (odkazZTextu(`${nazov} ${sam.adresa}`) ?? sam) : sam))
  const terajsi = $derived(symbol ?? navrh?.symbol ?? 'glob')
  const terajsia = $derived(farba ?? navrh?.farba ?? 4)

  function hotovo(e: Event) {
    e.preventDefault()
    const kam = sam?.adresa ?? adresaOdkazu(adresa)
    if (!kam) return void (zle = true)
    uloz({ adresa: kam, nazov: novyNazov, symbol: terajsi, farba: terajsia })
    zavri()
  }
</script>

<Okno nadpis={odkaz ? odkaz.nazov : t.novyOdkaz} {zavri}>
  <form onsubmit={hotovo}>
    <label><span class="popis-pola">{t.adresa}</span><input class="pole" bind:value={adresa} oninput={() => (zle = false)} inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="2200" placeholder={t.adresaPriklad} aria-invalid={zle} aria-describedby={zle ? 'zla-adresa' : undefined} /></label>
    {#if zle}<p class="chyba" id="zla-adresa" role="alert">{t.zlaAdresa}</p>{/if}
    <label><span class="popis-pola">{t.nazov}</span><input class="pole" bind:value={nazov} maxlength="120" placeholder={sam?.nazov ?? ''} autocomplete="off" /></label>
    <VyberSymbolu symbol={terajsi} farba={terajsia} popis={t.symbol} zmena={(s) => (symbol = s)} />
    <VyberFarby pastel farba={terajsia} zmena={(f) => (farba = f)} />
    <div class="tlacidla">
      <button class="tl hlavne">{txt().spolocne.hotovo}</button>
      {#if zmaz}<button class="tl" type="button" onclick={() => (zmaz(), zavri())}>{t.odstranit}</button>{/if}
    </div>
  </form>
</Okno>

<style>
  form {
    display: grid;
    gap: var(--m-3);
  }
  label {
    display: grid;
    gap: 4px;
  }
  .chyba {
    margin: 0;
    color: var(--chyba);
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .hlavne {
    flex: 1 1 auto;
  }
</style>
