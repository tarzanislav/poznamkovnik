<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jedna rastlinka na záhone. Obrázok je dvakrát: spodok s hlinou stojí, vrch sa kýve skosením od čiary, kde sa stretnú,
     preto medzi nimi nikdy nie je škára. Prechod do ďalšieho štádia si všimne sama, aj keď polial niekto iný. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { vybuchZ } from '../iskry'
  import { obrazokHry } from '../obrazky'
  import { animuj, malyPohyb } from '../pohyb'
  import { zahrajSilno } from '../zvuky.svelte'
  import { kusCesty, type Stadium, stadium } from './logika'

  let { druh, kvapiek, oneskorenie = 0 }: { druh: string; kvapiek: number; oneskorenie?: number } = $props()

  const stupen = $derived(stadium(kvapiek))
  const adresa = (s: Stadium) => obrazokHry(`${druh}-${s}`) ?? obrazokHry(`slnecnica-${s}`)
  let ukazany = $state(untrack(() => stadium(kvapiek)))
  let odchadza = $state<Stadium>()
  let telo = $state<HTMLElement>()
  let ziara = $state<HTMLElement>()

  $effect(() => {
    const nove = stupen
    untrack(() => {
      if (nove === ukazany) return
      const vyrastla = nove > ukazany
      if (vyrastla && !malyPohyb()) odchadza = ukazany
      ukazany = nove
      if (vyrastla) void vyrast()
    })
  })
  $effect(() => {
    void kvapiek
    if (untrack(() => stupen === ukazany)) void animuj(telo, [{ transform: 'scale(1)' }, { transform: 'scale(1.05, 0.93)' }, { transform: 'scale(0.97, 1.06)' }, { transform: 'scale(1)' }], { duration: 620 })
  })

  async function vyrast() {
    const o = new Image()
    o.src = adresa(ukazany) ?? ''
    await o.decode().catch(() => {})
    zahrajSilno('rast', [16, 50, 16])
    vybuchZ(telo, { pocet: 26, sila: 270, velkost: 4 })
    void animuj(ziara, [{ opacity: 0, transform: 'scale(0.3)' }, { opacity: 0.95, transform: 'scale(0.9)', offset: 0.3 }, { opacity: 0, transform: 'scale(1.35)' }], { duration: 1100 })
    await animuj(telo, [{ transform: 'scale(0.86, 0.6)', opacity: 0.2 }, { transform: 'scale(0.94, 1.14)', opacity: 1, offset: 0.42 }, { transform: 'scale(1.05, 0.95)', offset: 0.66 }, { transform: 'scale(0.99, 1.02)', offset: 0.84 }, { transform: 'scale(1)' }], { duration: 1050, easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)' })
    odchadza = undefined
  }
</script>

<span class="cela" style:--ako={0.9 + 0.12 * kusCesty(kvapiek)} style:--od="{-oneskorenie}s">
  <span class="ziara" bind:this={ziara}></span>
  {#if odchadza}<img class="stara" src={adresa(odchadza)} alt="" draggable="false" />{/if}
  <span class="telo" bind:this={telo}>
    <img class="dole" src={adresa(ukazany)} alt="" draggable="false" />
    <img class="hore" src={adresa(ukazany)} alt="" draggable="false" />
  </span>
</span>

<style>
  .cela {
    position: absolute;
    inset: 0;
    transform: scale(var(--ako));
    transform-origin: 50% 97%;
    transition: transform calc(var(--pohyb) * 3) var(--krivka);
  }
  .telo {
    position: absolute;
    inset: 0;
    transform-origin: 50% 97%;
  }
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    filter: var(--svetlo);
    -webkit-user-drag: none;
  }
  .dole {
    clip-path: inset(83% 0 0 0);
  }
  .hore {
    clip-path: inset(0 0 16.6% 0);
    transform-origin: 50% 83%;
    animation: kyv calc(var(--pohyb) * 21) ease-in-out infinite alternate;
    animation-delay: var(--od);
    will-change: transform;
  }
  .stara {
    animation: zmizni calc(var(--pohyb) * 2) forwards;
  }
  .ziara {
    position: absolute;
    inset: -12% -12% 0;
    border-radius: 50%;
    background: radial-gradient(rgb(255 244 180 / 0.95), rgb(255 214 92 / 0.55) 38%, rgb(255 200 60 / 0) 68%);
    opacity: 0;
  }
  @keyframes kyv {
    from {
      transform: skewX(-2.2deg);
    }
    to {
      transform: skewX(2.4deg);
    }
  }
  @keyframes zmizni {
    to {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .hore {
      animation-name: none;
    }
  }
</style>
