<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jedna fotka v poznámke. Pravdivo povie, kde je uložená. -->
<script lang="ts">
  import { jadro } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'

  let { id, mozeZmazat, zmaz }: { id: string; mozeZmazat: boolean; zmaz: () => void } = $props()

  const info = sleduj(() => jadro().prilohy.info(id))
  let mala = $state<string>()
  let velka = $state<string>()
  let otvorena = $state(false)

  $effect(() => {
    let plati = true
    let adresa: string | undefined
    void jadro().prilohy.nahlad(id).then((b) => {
      if (!plati || !b) return
      adresa = URL.createObjectURL(b)
      mala = adresa
    })
    return () => {
      plati = false
      if (adresa) URL.revokeObjectURL(adresa)
    }
  })

  $effect(() => {
    if (!otvorena) return
    let plati = true
    let adresa: string | undefined
    void jadro().prilohy.obsah(id).then((b) => {
      if (!plati || !b) return
      adresa = URL.createObjectURL(b)
      velka = adresa
    })
    return () => {
      plati = false
      velka = undefined
      if (adresa) URL.revokeObjectURL(adresa)
    }
  })
</script>

{#if mala}
  <button class="fotka" aria-label={txt().editor.fotkaUkazat} onclick={() => (otvorena = true)}><img src={mala} alt="" /></button>
{:else if info.nacitane && !info.hodnota?.originalTu}
  <p class="inde male"><Ikona meno="fotka" />{txt().editor.fotkaInde}</p>
{/if}

{#if otvorena}
  <Okno nadpis={txt().editor.fotkaNadpis} siroke zavri={() => (otvorena = false)}>
    <img class="velka" src={velka ?? mala} alt="" />
    <p class="male tlmene">{info.hodnota?.originalTu ? txt().editor.fotkaLenTu : txt().editor.fotkaInde}</p>
    {#if mozeZmazat}
      <button
        class="tl nebezpecne"
        onclick={() => {
          otvorena = false
          zmaz()
        }}><Ikona meno="kos" velkost={20} />{txt().editor.zmazatFotku}</button
      >
    {/if}
  </Okno>
{/if}

<style>
  .fotka {
    flex: none;
    width: 92px;
    height: 92px;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: 6px;
    background: var(--stlacene);
  }
  .fotka img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .inde {
    display: flex;
    align-items: center;
    gap: 10px;
    max-width: 280px;
    padding: 10px 12px;
    border-radius: 6px;
    background: var(--papier-2);
    color: var(--text-2);
  }
  .velka {
    display: block;
    max-width: 100%;
    max-height: 58vh;
    margin: 0 auto var(--m-3);
    border-radius: 6px;
  }
  p + .tl {
    margin-top: var(--m-4);
  }
</style>
