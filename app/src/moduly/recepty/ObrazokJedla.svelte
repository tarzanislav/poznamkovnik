<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Maľovaný obrázok jedla. Je to ozdoba, čítačka ho preskočí. Kým nie je po ruke, je na jeho mieste farba jeho pozadia. -->
<script lang="ts" module>
  const SUBORY = import.meta.glob<string>('../../obrazky/jedlo-*.webp', { eager: true, query: '?url', import: 'default' })
</script>

<script lang="ts">
  import type { Recept } from '@poznamkovnik/jadro'
  import { ulozNaNeskor } from '../../lib/pismo'
  import { farbaObrazka, obrazokReceptu } from './obrazok'

  let { recept, velky = false }: { recept: Pick<Recept, 'id' | 'nazov' | 'suroviny' | 'kopia_z'>; velky?: boolean } = $props()

  const kluc = $derived(obrazokReceptu(recept))
  const subor = $derived(SUBORY[`../../obrazky/jedlo-${kluc}${velky ? '' : '-male'}.webp`]!)
  const strana = $derived(velky ? 440 : 160)
  let chyba = $state<string>()
</script>

<span class="obrazok-jedla" class:velky style:--pozadie={farbaObrazka(kluc)}>
  {#if chyba !== subor}
    <img src={subor} alt="" width={strana} height={strana} loading={velky ? 'eager' : 'lazy'} decoding="async" onload={() => ulozNaNeskor(subor)} onerror={() => (chyba = subor)} />
  {/if}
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
