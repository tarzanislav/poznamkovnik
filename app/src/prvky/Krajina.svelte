<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Maľované pozadie vzhľadu Krajina: pokojné kopce, vo dne a v noci. Ročné obdobie sa vyberie samo podľa dátumu: stačí do
     priečinka obrazky vložiť obdobie-<jar|leto|jesen|zima>-<den|noc>.webp; kým niektoré chýba, je tu pozadie-<den|noc>.
     Obrázok sa stiahne, až keď si človek vzhľad vyberie. Len ozdoba, text nad ňou má vždy nepriehľadnú plochu. -->
<script lang="ts" module>
  const OBRAZY = import.meta.glob<string>('../obrazky/{pozadie,obdobie}-*.webp', { eager: true, query: '?url', import: 'default' })
  const OBDOBIA = ['zima', 'jar', 'leto', 'jesen'] as const

  /** Jar sa začína v marci, zima v decembri. */
  export const obdobie = (den: Date): (typeof OBDOBIA)[number] => OBDOBIA[Math.floor(((den.getMonth() + 1) % 12) / 3)]!
</script>

<script lang="ts">
  const teraz = obdobie(new Date())
  const obraz = (rezim: 'den' | 'noc') => `url("${OBRAZY[`../obrazky/obdobie-${teraz}-${rezim}.webp`] ?? OBRAZY[`../obrazky/pozadie-${rezim}.webp`]}")`
</script>

<div class="netlacit" aria-hidden="true" style:--den={obraz('den')} style:--noc={obraz('noc')}></div>

<style>
  /* Na telefóne sú kopce v páse nad nadpisom a dolu sa strácajú v pozadí, na počítači vypĺňajú celú plochu. */
  div {
    position: fixed;
    inset: 0;
    z-index: -1;
    height: 272px;
    background: var(--den) 100% -74px / 520px auto no-repeat;
    mask-image: linear-gradient(#000 40%, transparent);
    pointer-events: none;
  }
  :global([data-rezim='noc']) div {
    background-image: var(--noc);
  }
  @media (min-width: 700px) {
    div {
      height: auto;
      background-position: center;
      background-size: cover;
      mask-image: none;
    }
  }
</style>
