<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Mena a začiatok mesiaca celého rozpočtu; zo súkromného sa dá všetko presunúť medzi dospelých. -->
<script lang="ts">
  import type { Mena } from '@poznamkovnik/jadro'
  import { skus } from '../../lib/app.svelte'
  import { oznam } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Otazka from '../../prvky/Otazka.svelte'
  import { btxt } from './texty.svelte'
  import type { ZdrojRozpoctu } from './zdroje.svelte'

  let { zdroj, zavri }: { zdroj: ZdrojRozpoctu; zavri: () => void } = $props()

  /* svelte-ignore state_referenced_locally */
  const [h, rozpocty, bolaMena] = [zdroj.hlavicka!, zdroj.rozpocty!, zdroj.mena]
  let mena = $state<Mena>(bolaMena)
  let zaciatok = $state(h.zaciatok_mesiaca)
  let pytaSa = $state(false)

  async function uloz(e: SubmitEvent) {
    e.preventDefault()
    zavri()
    if (mena !== bolaMena || zaciatok !== h.zaciatok_mesiaca) await skus(() => rozpocty.uprav(h.id, { mena, zaciatok_mesiaca: zaciatok }))
  }
  async function presun() {
    const priestor = zdroj.druhyPriestor!
    zavri()
    if (await skus(() => rozpocty.presun(h.id, { priestor, okruh: 'dospeli' }))) {
      await zdroj.zvol('spolocny')
      oznam(btxt().okno.presunute)
    }
  }
</script>

<Okno nadpis={btxt().nastavenie.nadpis} {zavri}>
  <form onsubmit={uloz}>
    <label>
      <span class="popis-pola">{btxt().nastavenie.mena}</span>
      <select class="pole" bind:value={mena}><option value="EUR">{btxt().nastavenie.eur}</option><option value="CZK">{btxt().nastavenie.czk}</option></select>
      {#if mena !== bolaMena}<span class="male popis">{btxt().nastavenie.menaPopis}</span>{/if}
    </label>
    <label>
      <span class="popis-pola">{btxt().nastavenie.zaciatok}</span>
      <select class="pole" bind:value={zaciatok}>{#each { length: 28 } as _, i (i)}<option value={i + 1}>{i + 1}.</option>{/each}</select>
      <span class="male popis">{btxt().nastavenie.zaciatokPopis}</span>
    </label>
    <button class="tl hlavne siroke">{txt().spolocne.ulozit}</button>
    {#if !zdroj.jeSpolocny && zdroj.druhyPriestor && h.vytvorene > 0}<button type="button" class="tl tiche" onclick={() => (pytaSa = true)}><Ikona meno="rodina" velkost={20} />{btxt().nastavenie.presunut}</button>{/if}
  </form>
</Okno>

{#if pytaSa}<Otazka nadpis={btxt().nastavenie.presunutOtazka} text={btxt().nastavenie.presunutText} tlacidlo={btxt().nastavenie.presunutAno} nebezpecna={false} zavri={() => (pytaSa = false)} ano={() => void presun()} />{/if}

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  .popis {
    display: block;
    margin-top: 6px;
    color: var(--text-2);
  }
</style>
