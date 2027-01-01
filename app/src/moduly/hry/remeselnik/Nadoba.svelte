<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Hotová nádoba na poličke; kreslí sa raz. -->
<script lang="ts">
  import { kresliNadobu, type Nadoba, type Vzhlad } from './tocenie'

  let { nadoba, vzhlad }: { nadoba: Nadoba; vzhlad: Vzhlad } = $props()
  const maluj = (p: HTMLCanvasElement) => {
    const S = 220
    p.width = p.height = S
    const c = p.getContext('2d')!
    $effect(() => {
      c.clearRect(0, 0, S, S)
      c.fillStyle = 'rgb(40 20 6 / 0.25)'
      c.beginPath()
      c.ellipse(S * 0.53, S * 0.925, nadoba.r[0]! * S * 0.42 + 10, 9, 0, 0, 7)
      c.fill()
      kresliNadobu(c, nadoba, vzhlad, S / 2, S * 0.92, S * 0.42, S * 0.86, 0.1, 1)
    })
  }
</script>

<canvas {@attach maluj} aria-hidden="true"></canvas>

<style>
  canvas {
    display: block;
    width: 100%;
    aspect-ratio: 1;
  }
</style>
