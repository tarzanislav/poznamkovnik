<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zápisy za zvolené obdobie ako tabuľka pre Excel. Súbor ostáva v zariadení. -->
<script lang="ts">
  import { type Datum, kategoriaTransakcie, type MesiacRozpoctu } from '@poznamkovnik/jadro'
  import { najdiClena, skus } from '../../lib/app.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { sledujClenov } from '../pripomienky/zdroje.svelte'
  import { tabulka } from './csv'
  import { menoObdobia, nazovKategorie } from './logika'
  import { btxt } from './texty.svelte'
  import { ulozTabulku } from './ukony'
  import type { ZdrojRozpoctu } from './zdroje.svelte'

  let { zdroj, mesiac, zavri }: { zdroj: ZdrojRozpoctu; mesiac: MesiacRozpoctu; zavri: () => void } = $props()

  const clenovia = sledujClenov()
  /* svelte-ignore state_referenced_locally */
  let [od, po] = $state<[Datum, Datum]>([mesiac.od, mesiac.po])
  let hlaska = $state('')
  const rok = $derived(mesiac.od.slice(0, 4))
  const moznosti = $derived([
    { text: menoObdobia(mesiac, txt()), od: mesiac.od, po: mesiac.po },
    { text: btxt().csv.rok(rok), od: `${rok}-01-01`, po: `${rok}-12-31` },
  ])

  async function uloz(e: SubmitEvent) {
    e.preventDefault()
    if (![od, po].every((d) => /^20\d\d-\d\d-\d\d$/.test(d)) || od > po) return void (hlaska = btxt().csv.zleObdobie)
    const zapisy = await skus(() => zdroj.otvoreny!.transakcie(od, po).pripravene())
    if (!zapisy) return
    if (zapisy.length === 0) return void (hlaska = btxt().csv.prazdne)
    const podlaId = new Map(zdroj.kategorie.map((k) => [k.id, k]))
    const obsah = tabulka(zapisy, { t: btxt(), mena: zdroj.mena, kategoria: (t) => nazovKategorie(kategoriaTransakcie(t, podlaId), ptxt()), platil: (t) => najdiClena(clenovia.hodnota, t.platil)?.meno ?? '' }, txt().kod)
    zavri()
    await ulozTabulku(`${btxt().csv.subor}-${od}-${po}.csv`, obsah)
  }
</script>

<Okno nadpis={btxt().csv.nadpis} {zavri}>
  <form onsubmit={uloz} novalidate>
    <p class="male tlmene">{btxt().csv.popis}</p>
    <div class="moznosti">{#each moznosti as m (m.od + m.po)}<button type="button" class="tl" aria-pressed={od === m.od && po === m.po} onclick={() => (([od, po] = [m.od, m.po]), (hlaska = ''))}>{m.text}</button>{/each}</div>
    <div class="dni">
      <label><span class="popis-pola">{btxt().csv.od}</span><input class="pole" type="date" min="2000-01-01" max="2099-12-31" bind:value={od} oninput={() => (hlaska = '')} /></label>
      <label><span class="popis-pola">{btxt().csv.do}</span><input class="pole" type="date" min="2000-01-01" max="2099-12-31" bind:value={po} oninput={() => (hlaska = '')} /></label>
    </div>
    {#if hlaska}<p class="zle" role="alert">{hlaska}</p>{/if}
    <button class="tl hlavne siroke"><Ikona meno="ulozit" velkost={22} />{txt().spolocne.ulozit}</button>
  </form>
</Okno>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  .moznosti,
  .dni {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .dni > label {
    flex: 1 1 9rem;
    min-width: 0;
  }
  [aria-pressed='true'] {
    box-shadow: inset 0 0 0 2px var(--pero);
  }
  .zle {
    color: var(--chyba);
    font-weight: 550;
  }
</style>
