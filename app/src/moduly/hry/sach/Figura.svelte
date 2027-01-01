<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Šachová figúrka: hra-<figúrka>-<farba>.webp; keby obrázok chýbal, jednoduchá sústružená kresba. -->
<script lang="ts">
  import { obrazokHry } from '../obrazky'

  let { f }: { f: number } = $props()
  const MENA = ['', 'pesiak', 'jazdec', 'strelec', 'veza', 'dama', 'kral']
  const obraz = $derived(obrazokHry(`${MENA[Math.abs(f)]}-${f > 0 ? 'biela' : 'cierna'}`))
  /** Hlavy figúrok nad spoločným podstavcom. */
  const HLAVY = [
    '',
    'M32 14a9 9 0 0 1 5 16.5h-10A9 9 0 0 1 32 14Z',
    'M24 34c0-9 1-12-3-13 1-6 7-11 14-11l1-4 4 5c6 5 7 14 4 23Z',
    'M32 6c7 7 9 13 6 22H26c-3-9-1-15 6-22Z',
    'M20 9h6v5h4V9h4v5h4V9h6v12l-4 5H24l-4-5Z',
    'M18 11l6 7 8-12 8 12 6-7-5 19H23Z',
    'M30 3h4v5h5v4h-5v3c8-2 11 4 8 10l-3 6H25l-3-6c-3-6 0-12 8-10v-3h-5V8h5Z',
  ]
</script>

{#if obraz}<img src={obraz} alt="" draggable="false" />
{:else}
  <svg viewBox="0 0 64 64" class:cierna={f < 0} aria-hidden="true">
    <path d="{HLAVY[Math.abs(f)]}M26 30h12c0 9 2 15 7 20H19c5-5 7-11 7-20ZM16 51h32a3 3 0 0 1 0 8H16a3 3 0 0 1 0-8Z" />
  </svg>
{/if}

<style>
  img,
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  path {
    fill: #efc987;
    stroke: #6f4317;
    stroke-width: 2;
    stroke-linejoin: round;
  }
  .cierna path {
    fill: #7a3f22;
    stroke: #32150a;
  }
</style>
