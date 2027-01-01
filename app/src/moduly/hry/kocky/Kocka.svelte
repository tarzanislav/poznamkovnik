<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kocka v priestore: šesť stien, natočením sa ukáže tá správna. Pri hode sa prekotúľa a dopadne. -->
<script lang="ts">
  import { untrack } from 'svelte'

  let { hodnota, hodov, sklon = 0 }: { hodnota: number; /** Zmena čísla = nový hod, kocka sa prekotúľa. */ hodov: number; /** Natočenie, v akom na stole leží. */ sklon?: number } = $props()

  /** Natočenie, pri ktorom je stena s hodnotou vpredu: okolo vodorovnej a zvislej osi. */
  const STENY: Readonly<Record<number, readonly [number, number]>> = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] }
  /** Bodky v mriežke 3 × 3. */
  const BODKY: Readonly<Record<number, readonly number[]>> = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }

  // Otáčky sa len pripočítavajú, aby sa kocka kotúľala stále dopredu a nikdy nevracala.
  let uhly = $state.raw<readonly [number, number]>(untrack(() => STENY[hodnota]!))
  let posledny = untrack(() => hodov)
  $effect(() => {
    const [h, n] = [hodnota, hodov]
    untrack(() => {
      const otociek = n === posledny ? 0 : 2 + ((h + n) % 2)
      posledny = n
      const dalej = (od: number, na: number, kol: number) => na + 360 * (Math.ceil((od - na) / 360) + kol)
      uhly = [dalej(uhly[0], STENY[h]![0], otociek), dalej(uhly[1], STENY[h]![1], otociek ? 1 + (h % 2) : 0)]
    })
  })
</script>

<span class="scena" style:transform="rotateX(-13deg) rotateY(9deg) rotateZ({sklon}deg)">
  <span class="kocka" style:transform="rotateX({uhly[0]}deg) rotateY({uhly[1]}deg)">
    {#each [1, 2, 3, 4, 5, 6] as h (h)}
      <span class="stena jadro s{h}"></span>
      <span class="stena s{h}">{#each { length: 9 } as _, i (i)}<i class:je={BODKY[h]!.includes(i)}></i>{/each}</span>
    {/each}
  </span>
</span>

<style>
  .scena,
  .kocka {
    position: absolute;
    inset: 0;
    transform-style: preserve-3d;
  }
  .scena {
    transition: transform calc(var(--pohyb) * 2) var(--krivka);
  }
  .kocka {
    transition: transform var(--kotul, calc(var(--pohyb) * 4)) cubic-bezier(0.16, 0.6, 0.3, 1);
    transition: transform calc(var(--pohyb) * 4) cubic-bezier(0.16, 0.6, 0.3, 1);
  }
  .stena {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template: repeat(3, 1fr) / repeat(3, 1fr);
    place-items: center;
    padding: 12%;
    border-radius: 19%;
    background: radial-gradient(circle at 34% 26%, #fffefa, #fbf3e2 55%, #e9dabd);
    box-shadow: inset 0 0 calc(var(--k) * 0.07) rgb(120 84 40 / 0.5);
    backface-visibility: hidden;
  }
  /* Pod zaoblenými stenami je plné jadro, aby cez rohy nepresvitalo. */
  .jadro {
    inset: 2.5%;
    border-radius: 9%;
    background: #e3d2b1;
    box-shadow: none;
  }
  .s1 { --o: rotateY(0deg); }
  .s2 { --o: rotateX(90deg); }
  .s3 { --o: rotateY(90deg); }
  .s4 { --o: rotateY(-90deg); }
  .s5 { --o: rotateX(-90deg); }
  .s6 { --o: rotateY(180deg); }
  .stena {
    transform: var(--o) translateZ(calc(var(--k) * 0.5));
  }
  .stena.jadro {
    transform: var(--o) translateZ(calc(var(--k) * 0.474));
  }
  i {
    width: 78%;
    aspect-ratio: 1;
    border-radius: 50%;
  }
  .je {
    background: radial-gradient(circle at 42% 70%, #4a5b85, #1c2746 62%);
    box-shadow: 0 calc(var(--k) * 0.012) 0 rgb(255 255 255 / 0.9);
  }
  .s1 .je {
    transform: scale(1.35);
    background: radial-gradient(circle at 42% 70%, #f2727a, #c01f35 62%);
  }
  @media (prefers-reduced-motion: reduce) {
    .scena,
    .kocka {
      transition-duration: 0s;
    }
  }
</style>
