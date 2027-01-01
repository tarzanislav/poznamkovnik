<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Drevený kameň na dámu a mlyn, maľovaný (hra-vec-kamen-svetly.webp a -tmavy.webp); kým nie je, sústružený kotúč nakreslený
     v kóde. Dáma sú dva kamene na sebe so zlatou korunkou. -->
<script lang="ts" module>
  import { obrazokHry, pripravObrazky } from '../obrazky'

  const KAMENE = { svetly: obrazokHry('vec-kamen-svetly'), tmavy: obrazokHry('vec-kamen-tmavy') }
  const KORUNA = obrazokHry('vec-koruna')
  void pripravObrazky([KAMENE.svetly, KAMENE.tmavy, KORUNA].flatMap((o) => o ?? []))
</script>

<script lang="ts">
  let { f }: { f: number } = $props()
  const obraz = $derived(KAMENE[f > 0 ? 'svetly' : 'tmavy'])
  const dama = $derived(Math.abs(f) === 2)
</script>

{#snippet kotuc(horny: boolean)}
  <span class="kotuc" class:horny>{#if obraz}<img src={obraz} alt="" draggable="false" />{:else}<i></i>{/if}</span>
{/snippet}

<span class="kamen" class:tmavy={f < 0} class:dama class:kresleny={!obraz} class:malovany={obraz}>
  {@render kotuc(false)}
  {#if dama}
    {@render kotuc(true)}
    {#if KORUNA}<img class="koruna" src={KORUNA} alt="" draggable="false" />{:else}<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M5 26 2 8l9 6 9-12 9 12 9-6-3 18Z" /><path class="pas" d="M5 26h30l-.6 4H5.6Z" /><circle cx="20" cy="18" r="2.8" /></svg>{/if}
  {/if}
</span>

<style>
  .kamen {
    --a: #fbe3b4;
    --b: #e2b270;
    --c: #a8713a;
    --hr: #8a5a2b;
    position: absolute;
    inset: 9%;
  }
  .tmavy {
    --a: #a4613c;
    --b: #7b3f22;
    --c: #45200f;
    --hr: #32160a;
  }
  .kotuc {
    position: absolute;
    inset: 0;
  }
  .horny {
    transform: translateY(-13%);
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .malovany.dama .kotuc {
    transform: translateY(7%);
  }
  .malovany.dama .horny {
    transform: translateY(-15%);
  }
  .koruna {
    position: absolute;
    left: 17%;
    top: -28%;
    width: 66%;
    height: auto;
    filter: drop-shadow(0 1px 1px rgb(30 10 0 / 0.6));
    animation: koruna calc(var(--pohyb) * 1.8) cubic-bezier(0.2, 1.6, 0.4, 1);
  }
  .kresleny .kotuc {
    border-radius: 50%;
    background: linear-gradient(90deg, var(--hr), var(--c) 30%, var(--b) 50%, var(--c) 72%, var(--hr));
    
  }
  /* Hrana kotúča vidno pod vrchnou plochou, preto je tá o kúsok vyššie. */
  .kresleny .kotuc::before {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background:
      radial-gradient(circle at 50% 50%, transparent 0 25%, rgb(40 15 0 / 0.42) 26% 28%, rgb(255 240 210 / 0.38) 29.5% 31%, transparent 32% 46%, rgb(40 15 0 / 0.38) 47% 49%, rgb(255 240 210 / 0.34) 50.5% 52%, transparent 53%),
      radial-gradient(circle at 32% 24%, rgb(255 255 255 / 0.55), transparent 42%),
      radial-gradient(circle at 50% 45%, var(--a), var(--b) 62%, var(--c) 100%);
    box-shadow: inset 0 0 0 0.6px rgb(40 15 0 / 0.5), inset 0 1.5px 1.5px rgb(255 245 220 / 0.5);
    content: '';
    transform: translateY(-9%);
  }
  svg {
    position: absolute;
    left: 20%;
    top: 2%;
    width: 60%;
    filter: drop-shadow(0 1px 1px rgb(30 10 0 / 0.65));
    animation: koruna calc(var(--pohyb) * 1.8) cubic-bezier(0.2, 1.6, 0.4, 1);
  }
  path {
    fill: #ffd257;
    stroke: #8a5a10;
    stroke-width: 1.6;
    stroke-linejoin: round;
  }
  .pas {
    fill: #e09a22;
  }
  circle {
    fill: #d63b4a;
  }
  @keyframes koruna {
    from {
      opacity: 0;
      transform: translateY(-60%) scale(1.8);
    }
  }
</style>
