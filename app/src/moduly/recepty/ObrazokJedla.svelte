<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Maľovaný obrázok jedla, v zozname namiesto neho vlastná fotka (0021; v otvorenom recepte ju má FotkaReceptu). Je to
     ozdoba, čítačka ho preskočí. Kým nie je po ruke, je na jeho mieste farba jeho pozadia. -->
<script lang="ts" module>
  const SUBORY = import.meta.glob<string>('../../obrazky/jedlo-*.webp', { eager: true, query: '?url', import: 'default' })
</script>

<script lang="ts">
  import type { Recept } from '@poznamkovnik/jadro'
  import { ulozNaNeskor } from '../../lib/pismo'
  import MalaFotka from '../poznamky/MalaFotka.svelte'
  import { farbaObrazka, obrazokReceptu } from './obrazok'

  let {
    recept,
    velky = false,
    strana = 80,
  }: { recept: Pick<Recept, 'id' | 'nazov' | 'suroviny' | 'kopia_z' | 'prilohy'>; velky?: boolean; /** Malý obrázok na obrazovke, v bodoch. */ strana?: number } = $props()

  const kluc = $derived(obrazokReceptu(recept))
  const subor = $derived(SUBORY[`../../obrazky/jedlo-${kluc}${velky ? '' : '-male'}.webp`]!)
  const bodov = $derived(velky ? 440 : 160)
  const fotka = $derived(velky ? undefined : recept.prilohy.at(-1))
  let chyba = $state<string>()
</script>

{#snippet malovany()}
  {#if chyba !== subor}
    <img src={subor} alt="" width={bodov} height={bodov} loading={velky ? 'eager' : 'lazy'} decoding="async" onload={() => ulozNaNeskor(subor)} onerror={() => (chyba = subor)} />
  {/if}
{/snippet}

<span class="obrazok-jedla" class:velky style:--pozadie={farbaObrazka(kluc)}>
  {#if fotka}<MalaFotka id={fotka} poznamka={recept.id} {strana}>{@render malovany()}</MalaFotka>{:else}{@render malovany()}{/if}
</span>

<style>
  .obrazok-jedla {
    display: block;
    flex: none;
    overflow: hidden;
    width: var(--strana, 48px);
    height: var(--strana, 48px);
    border-radius: 12px;
    background: var(--pozadie);
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
  }
  /* Pod fotkou ostáva farba a rohy tohto miesta. */
  .obrazok-jedla > :global(.mala) {
    width: 100%;
    height: 100%;
    border-radius: 0;
    background: none;
  }
  /* Na telefóne je z obrázka pás cez celú šírku: jedlo v strede, po stranách pokračuje farba jeho pozadia. */
  .velky {
    width: 100%;
    height: var(--strana, 200px);
    border-radius: var(--r-harok);
  }
  .velky img {
    width: auto;
    margin: 0 auto;
    aspect-ratio: 1;
    mask-image: linear-gradient(90deg, transparent, #000 7%, #000 93%, transparent);
  }
  /* V noci o kúsok tlmenejší, aby na tmavom papieri nesvietil. */
  :global([data-rezim='noc']) .obrazok-jedla {
    filter: brightness(0.88);
  }
  @media (min-width: 48rem) {
    .velky {
      width: var(--strana, 240px);
    }
    .velky img {
      mask-image: none;
    }
  }
  @media print {
    .obrazok-jedla {
      display: none;
    }
  }
</style>
