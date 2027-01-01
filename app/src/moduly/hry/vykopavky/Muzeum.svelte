<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Múzeum: police podľa období, čo ešte nie je vykopané, je len tieň. Po ťuknutí karta s faktami. -->
<script lang="ts">
  import Okno from '../../../prvky/Okno.svelte'
  import { obrazokHry } from '../obrazky'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { htxt } from '../texty.svelte'
  import { zahraj } from '../zvuky.svelte'
  import { nalezId, nalezyObdobia, OBDOBIA, type ObsahVykopavok } from './data'
  import type { IdKostry } from './kosti'
  import Krajina from './Krajina.svelte'
  import type { IdNalezu } from './nalezy'
  import Obraz from './Obraz.svelte'
  import { zviera } from './zvierata'

  let { obsah, kopat, poskladat }: { obsah: ObsahVykopavok; kopat: (id: IdNalezu) => void; poskladat: (id: IdKostry) => void } = $props()
  const u = $props.id()
  const t = $derived(htxt().vykopavky)
  let otvoreny = $state<IdNalezu>()
  const n = $derived(nalezId(otvoreny))
  const police = OBDOBIA.filter((o) => nalezyObdobia(o.id).length > 0)
  const ma = (id: string) => zbierka.ma('vykopavky', id)

  function otvor(id: IdNalezu) {
    if (!ma(id)) return kopat(id)
    zahraj('vyber')
    otvoreny = id
  }
</script>

<div class="sala">
  {#each police as o (o.id)}
    <section style:--f0={o.f[0]} style:--f1={o.f[1]} style:--f2={o.f[2]}>
      <header><h2>{obsah.obdobia[o.id].nazov}</h2><span>{obsah.obdobia[o.id].kedy}</span></header>
      <ul>
        {#each nalezyObdobia(o.id) as x (x.id)}
          {@const je = ma(x.id)}
          <li><button type="button" class:je onclick={() => otvor(x.id)}>
            <span class="vec"><Obraz id={x.id} /></span>
            <span class="stitok">{je ? obsah.nalezy[x.id].nazov : t.vZemi}</span>
          </button></li>
        {/each}
      </ul>
    </section>
  {/each}
</div>

{#if n}
  {@const x = obsah.nalezy[n.id]}
  {@const maluj = n.zivy ? obrazokHry(n.zivy) : undefined}
  {@const zlozena = n.kostra !== undefined && ma(`kostra-${n.kostra}`)}
  <Okno nadpis={x.nazov} zavri={() => (otvoreny = undefined)}>
    <div class="karta">
      <div class="vitrina" class:dva={maluj || zlozena}>
        <figure class="kamen"><Obraz id={n.id} /></figure>
        {#if maluj || zlozena}
          <figure class="svet" class:more={n.id === 'pancierova-ryba'} aria-label={t.vyzeral}>{#if n.id !== 'pancierova-ryba'}<Krajina id={n.obdobie} cela />{/if}
            {#if maluj}<img class={n.id} src={maluj} alt="" />{:else if n.kostra}<svg viewBox="0 0 800 500" aria-hidden="true">{@html zviera(n.kostra, `${u}m`)}</svg>{/if}
          </figure>
        {/if}
      </div>
      <p class="fakt">{x.fakt}</p>
      <dl>
        <div><dt>{t.vek}</dt><dd>{x.vek}</dd></div>
        {#if x.velkost}<div><dt>{t.velkost}</dt><dd>{x.velkost}</dd></div>{/if}
        <div><dt>{t.kde}</dt><dd>{x.kde}</dd></div>
      </dl>
      <div class="tlacidla">
        <button type="button" class="tl" onclick={() => kopat(n.id)}>{t.znova}</button>
        {#if n.kostra}<button type="button" class="tl hlavne" onclick={() => poskladat(n.kostra!)}>{t.poskladat}</button>{/if}
      </div>
    </div>
  </Okno>
{/if}

<style>
  .sala {
    display: grid;
    gap: 14px;
  }
  @media (min-width: 900px) {
    .sala {
      display: block;
      columns: 330px;
      column-gap: 14px;
    }
    section {
      margin-bottom: 14px;
      break-inside: avoid;
    }
  }
  section {
    display: grid;
    gap: 0;
    padding: 12px 12px 0;
    border-radius: 22px;
    background: var(--povrch), var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    overflow: hidden;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    gap: 0 10px;
    align-items: baseline;
    padding: 0 4px 8px;
  }
  h2 {
    margin: 0;
    font-size: var(--p-4);
    line-height: 1.2;
  }
  header span {
    color: var(--text-2);
    font-size: 0.875rem;
  }
  /* Vitrína: stena vo farbe vrstvy a drevená polica. */
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(94px, 1fr));
    gap: 14px 6px;
    margin: 0 -12px;
    padding: 14px 12px 14px;
    background:
      radial-gradient(70% 90% at 24% 0, rgb(255 246 222 / 0.5), transparent),
      linear-gradient(var(--f0), var(--f1));
    box-shadow: inset 0 10px 14px -8px rgb(20 8 0 / 0.5);
    filter: var(--cf);
    list-style: none;
  }
  :global([data-rezim='noc']) ul {
    background:
      radial-gradient(70% 90% at 24% 0, rgb(255 246 222 / 0.16), transparent),
      linear-gradient(color-mix(in oklab, var(--f0) 62%, #120a04), color-mix(in oklab, var(--f1) 55%, #120a04));
  }
  li button {
    display: grid;
    justify-items: center;
    width: 100%;
    padding: 0;
    border: 0;
    background: none;
    color: var(--text);
    cursor: pointer;
  }
  .vec {
    position: relative;
    z-index: 1;
    width: 84px;
    height: 84px;
    margin-bottom: -5px;
    filter: brightness(0) opacity(0.22);
    transition: transform var(--pohyb) var(--krivka);
  }
  .je .vec {
    filter: drop-shadow(2px 5px 4px rgb(20 8 0 / 0.5));
  }
  @media (hover: hover) {
    button:hover .vec {
      transform: translateY(-3px) scale(1.04);
    }
  }
  .stitok {
    display: grid;
    align-items: center;
    width: 100%;
    min-height: 38px;
    padding: 6px 6px 5px;
    border-top: 6px solid #9a6534;
    border-radius: 4px 4px 12px 12px;
    background: var(--papier);
    box-shadow:
      0 -1px 0 #d9a468,
      var(--tien-2);
    font-size: 0.8125rem;
    font-weight: 600;
    line-height: 1.15;
    text-align: center;
    overflow-wrap: anywhere;
    hyphens: auto;
  }
  li button:not(.je) .stitok {
    color: var(--text-2);
    font-weight: 500;
  }
  .karta {
    display: grid;
    gap: var(--m-3);
  }
  .vitrina {
    display: grid;
    gap: 8px;
    filter: var(--cf);
  }
  .dva {
    grid-template-columns: 2fr 3fr;
  }
  figure {
    position: relative;
    height: 172px;
    margin: 0;
    overflow: hidden;
    border-radius: 18px;
  }
  .kamen {
    padding: 8px;
    background:
      radial-gradient(60% 60% at 36% 24%, rgb(255 232 180 / 0.55), transparent),
      linear-gradient(#8a6a4a, #59412c);
    box-shadow: inset 0 3px 10px rgb(0 0 0 / 0.4);
  }
  .svet > svg {
    position: absolute;
    inset: 4% 3% 0;
    width: 94%;
    height: 96%;
  }
  /* Obrázok má najviac 300 bodov; na jemnom displeji je menší, aby ostal ostrý. */
  .svet img {
    --v: 150px;
    position: absolute;
    bottom: 5px;
    left: calc(50% - var(--v) / 2);
    width: var(--v);
    height: var(--v);
    object-fit: contain;
    filter: drop-shadow(0 4px 3px rgb(20 20 0 / 0.35));
  }
  /* Zhora kreslený trilobit leží na dne. */
  .svet .trilobit {
    --v: 104px;
    bottom: -14px;
    transform: perspective(260px) rotateX(52deg) rotate(-24deg);
  }
  /* Krajina devónu je breh, ryba patrí pod hladinu. */
  .more {
    background:
      radial-gradient(70% 60% at 34% 0, rgb(226 255 250 / 0.75), transparent),
      linear-gradient(104deg, transparent 30%, rgb(255 255 255 / 0.16) 31% 37%, transparent 38% 52%, rgb(255 255 255 / 0.12) 53% 62%, transparent 63%),
      linear-gradient(#8fd6d2, #3f9fae 48%, #17566f);
  }
  .svet .pteranodon,
  .svet .pancierova-ryba {
    bottom: 24px;
  }
  @media (min-resolution: 2.5dppx) {
    .svet img:not(.trilobit) {
      --v: 124px;
    }
  }
  .fakt {
    margin: 0;
    font-size: var(--p-3);
    line-height: 1.45;
  }
  dl {
    display: grid;
    gap: 8px;
    margin: 0;
  }
  dl div {
    display: grid;
    grid-template-columns: minmax(84px, 30%) 1fr;
    gap: 10px;
  }
  dt {
    color: var(--text-2);
  }
  dd {
    margin: 0;
    font-weight: 620;
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .tlacidla .tl {
    flex: 1 1 140px;
  }
</style>
