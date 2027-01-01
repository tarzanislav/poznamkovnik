<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Titulný obrázok hry na farebnej scéne: hra-titul-<id>.webp, kým nie je, vlastná kresba hry, inak podobný maľovaný
     obrázok. Je to ozdoba, názov hry stojí vždy vedľa. -->
<script lang="ts">
  import Kresba from './TitulKresba.svelte'
  import KresbaKamenov, { KAMENE } from './TitulKresbaKamene.svelte'
  import KresbaStola, { KRESLENE } from './TitulKresbaStol.svelte'
  import KresbaSadu, { KRESLENE_SADU } from './TitulKresbaSad.svelte'
  import KresbaTvorive from './TitulKresbaTvorive.svelte'
  import { obrazok, obrazokHry } from './obrazky'
  import type { Hra } from './rozhranie'

  let { hra, siroky = false }: { hra: Hra; /** Pás na úvode hry. */ siroky?: boolean } = $props()
  const titul = $derived(obrazokHry(`titul-${hra.id}`))
</script>

<span class="scena" class:siroky style:--o={hra.odtien} aria-hidden="true">
  <span class="ziara"></span>
  {#if titul}<img src={titul} alt="" loading="lazy" decoding="async" draggable="false" />
  {:else if ['had', 'mahjong', 'sudoku', 'pexeso', 'dielna', 'hudba', 'stavby'].includes(hra.id)}<span class="kresba"><Kresba id={hra.id} /></span>
  {:else if KRESLENE.includes(hra.id)}<span class="kresba"><KresbaStola id={hra.id} /></span>
  {:else if KRESLENE_SADU.includes(hra.id)}<span class="kresba"><KresbaSadu id={hra.id} /></span>
  {:else if ['mandala', 'omalovanky'].includes(hra.id)}<span class="kresba"><KresbaTvorive id={hra.id} /></span>
  {:else if KAMENE.includes(hra.id)}<span class="kresba"><KresbaKamenov id={hra.id} /></span>
  {:else}<img src={obrazok(hra.nahrada)} alt="" loading="lazy" decoding="async" draggable="false" />{/if}
</span>

<style>
  .scena {
    --s1: 88%;
    --s2: 73%;
    --sc: 0.1;
    position: relative;
    display: grid;
    place-items: center;
    width: 100%;
    aspect-ratio: 4 / 3;
    overflow: hidden;
    background: linear-gradient(165deg, oklch(var(--s1) calc(var(--sc) * var(--cs) * 0.75) var(--o)), oklch(var(--s2) calc(var(--sc) * var(--cs) * 1.15) calc(var(--o) + 14)));
    container-type: size;
  }
  .siroky {
    aspect-ratio: auto;
    height: 100%;
  }
  :global([data-rezim='noc']) .scena {
    --s1: 50%;
    --s2: 36%;
    --sc: 0.085;
  }
  /* Mäkké svetlo za obrázkom a tieň zeme pod ním. */
  .ziara {
    position: absolute;
    inset: 0;
    background:
      radial-gradient(42% 9% at 50% 84%, oklch(25% 0.05 var(--o) / 0.3), transparent),
      radial-gradient(48% 52% at 50% 44%, oklch(100% 0 0 / 0.5), transparent),
      radial-gradient(26% 32% at 8% 4%, oklch(100% 0 0 / 0.34), transparent),
      radial-gradient(30% 36% at 98% 100%, oklch(100% 0 0 / 0.2), transparent);
  }
  :global([data-rezim='noc']) .ziara {
    opacity: 0.5;
  }
  img,
  .kresba {
    position: relative;
    filter: var(--cf);
    transition: transform var(--pohyb) var(--krivka);
  }
  img {
    width: min(78cqw, 84cqh);
    aspect-ratio: 1;
    object-fit: contain;
  }
  .kresba {
    display: block;
    width: min(100cqw, 133.3cqh);
    aspect-ratio: 4 / 3;
  }
  @media (hover: hover) {
    :global(a:hover) > .scena > :is(img, .kresba) {
      transform: scale(1.05) rotate(-1deg);
    }
  }
</style>
