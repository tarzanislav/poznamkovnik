<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Lisovaná rastlina na papieri s lupou: sklíčko sa ťahá prstom alebo šípkami. Ukazuje tú istú kresbu zväčšenú. -->
<script lang="ts">
  import { htxt } from '../texty.svelte'

  let { adresa, lisovana = true, zvacsenie = 2.3 }: { adresa: string; /** Prilepená páskou; huby sa nelisujú. */ lisovana?: boolean; zvacsenie?: number } = $props()
  let w = $state(0)
  let h = $state(0)
  let x = $state(0.64)
  let y = $state(0.25)
  let ruka = $state(false)
  const R = 58
  const medze = (a: number) => Math.max(0.04, Math.min(0.96, a))
  function tah(e: PointerEvent) {
    if (!ruka) return
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    x = medze((e.clientX - r.left) / r.width)
    y = medze((e.clientY - r.top - (e.pointerType === 'mouse' ? 0 : 34)) / r.height)
  }
  function klaves(e: KeyboardEvent) {
    const k = ({ ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] } as const)[e.key as 'ArrowLeft']
    if (!k) return
    e.preventDefault()
    x = medze(x + k[0])
    y = medze(y + k[1])
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div class="harok-l" bind:clientWidth={w} bind:clientHeight={h} tabindex="0" role="application" aria-label={htxt().rastliny.lupa} onkeydown={klaves}
  onpointerdown={(e) => ((e.currentTarget as HTMLElement).setPointerCapture(e.pointerId), (ruka = true), tah(e))} onpointermove={tah} onpointerup={() => (ruka = false)} onpointercancel={() => (ruka = false)}>
  {#if lisovana}<i class="paska a"></i><i class="paska b"></i>{/if}
  <img class="rastlina" src={adresa} alt="" draggable="false" />
  <span class="sklo" class:ruka style:left="{x * w - R}px" style:top="{y * h - R}px"><img src={adresa} alt="" draggable="false" style:width="{w * zvacsenie}px" style:height="{h * zvacsenie}px" style:left="{R - 5 - x * w * zvacsenie}px" style:top="{R - 5 - y * h * zvacsenie}px" /></span>
</div>

<style>
  .harok-l {
    position: relative;
    height: min(46vh, 380px);
    overflow: hidden;
    border-radius: 6px;
    background:
      radial-gradient(90% 70% at 24% 8%, #fffdf3, transparent),
      repeating-linear-gradient(94deg, rgb(160 130 70 / 0.05) 0 2px, transparent 2px 7px),
      linear-gradient(140deg, #fbf3dd, #eadab4);
    box-shadow:
      inset 0 0 0 1px #d7c393,
      inset 0 -12px 26px rgb(150 110 40 / 0.16),
      0 4px 12px rgb(60 40 10 / 0.25);
    filter: var(--cf);
    touch-action: none;
    cursor: grab;
  }
  .rastlina {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
    filter: drop-shadow(1.5px 2.5px 1.5px rgb(70 50 10 / 0.4)) saturate(0.9);
  }
  .paska {
    position: absolute;
    left: 50%;
    z-index: 1;
    width: 74px;
    height: 17px;
    background: rgb(255 250 226 / 0.72);
    box-shadow: 0 1px 2px rgb(80 60 20 / 0.28);
  }
  .a {
    top: 62%;
    transform: translateX(-54%) rotate(-7deg);
  }
  .b {
    top: 86%;
    transform: translateX(-46%) rotate(5deg);
  }
  .sklo {
    position: absolute;
    z-index: 2;
    width: 116px;
    height: 116px;
    overflow: hidden;
    border: 5px solid #b98a45;
    border-radius: 50%;
    background: #fbf3dd;
    box-shadow:
      0 0 0 1.5px #7c5620,
      inset 0 0 0 2px #7c5620,
      0 8px 16px rgb(50 30 5 / 0.4);
    transition: box-shadow var(--pohyb);
  }
  .sklo::after {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: radial-gradient(60% 40% at 32% 18%, rgb(255 255 255 / 0.55), transparent 70%);
    box-shadow: inset 0 0 14px rgb(70 50 10 / 0.4);
    content: '';
  }
  .sklo img {
    position: absolute;
    max-width: none;
    object-fit: contain;
  }
</style>
