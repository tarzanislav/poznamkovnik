<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pravekí ľudia: posuvníkom sa ide časom od prvých stôp po dnešok; vidno, kto kedy žil a že viac druhov žilo naraz. -->
<script lang="ts">
  import { htxt } from '../texty.svelte'
  import { zahraj } from '../zvuky.svelte'
  import { kedy } from './cas'
  import { type IdCloveka, LUDIA, MILNIKY, type ObsahVykopavok } from './data'
  import Krajina from './Krajina.svelte'
  import { lebka, ohnisko } from './lebky'
  import Obraz from './Obraz.svelte'

  let { obsah }: { obsah: ObsahVykopavok } = $props()
  const u = $props.id()
  const t = $derived(htxt().vykopavky)

  // Cesta nie je rovnomerná: čím bližšie k dnešku, tým viac sa dialo.
  const ZACIATOK = 4
  const MOC = 2.6
  const vekNa = (x: number) => ZACIATOK * (1 - x) ** MOC
  const miesto = (vek: number) => 1 - (vek / ZACIATOK) ** (1 / MOC)
  let x = $state(Math.round(miesto(3.45) * 1000))
  const vek = $derived(vekNa(x / 1000))
  const zije = (l: (typeof LUDIA)[number]) => vek <= l.od && vek >= l.po
  /** Posledný míľnik, ktorý človek minul. */
  const milnik = $derived([...MILNIKY].reverse().find((m) => vek <= m.vek * 1.0001))
  let vybrany = $state<IdCloveka>('afarensis')
  const ukazany = $derived(obsah.ludia[vybrany])

  let naposledy: string | undefined = 'stopy'
  function posun() {
    const zivi = LUDIA.filter(zije)
    if (!zivi.some((l) => l.id === vybrany) && zivi.length > 0) vybrany = zivi.at(-1)!.id
    if (milnik?.id !== naposledy) {
      naposledy = milnik?.id
      zahraj('bod', MILNIKY.findIndex((m) => m.id === milnik?.id))
    }
  }
</script>

<div class="ludia">
  <section class="scena">
    <Krajina id={vek > 0.9 ? 'neogen' : 'kvarter'} cela />
    {#if milnik}
      {#key milnik.id}
        <div class="vec">{#if milnik.nalez}<Obraz id={milnik.nalez} />{:else}<svg viewBox="0 0 200 200" aria-hidden="true">{@html ohnisko(u)}</svg>{/if}</div>
        <p class="harok milnik" aria-live="polite"><b>{obsah.milniky[milnik.id].nazov}</b> {obsah.milniky[milnik.id].text}</p>
      {/key}
    {/if}
  </section>

  <section class="harok cesta">
    <p class="kedy">{kedy(vek)}</p>
    <div class="riadky">
      {#each LUDIA as l (l.id)}
        {@const je = zije(l)}
        <button type="button" class:je class:vybrany={vybrany === l.id} aria-pressed={vybrany === l.id} onclick={() => ((vybrany = l.id), (x = Math.round(Math.max(0, Math.min(1, (miesto(l.od) + miesto(l.po)) / 2)) * 1000)), zahraj('vyber'))}>
          <svg viewBox="0 0 200 200" aria-hidden="true">{@html lebka(l.id, `${u}${l.id}`)}</svg>
          <span class="meno">{obsah.ludia[l.id].nazov}<span class="len-citacka">, {je ? t.zil : vek > l.od ? t.este : t.uz}</span></span>
          <span class="pas" aria-hidden="true"><i style:left="{Math.max(0, miesto(l.od)) * 100}%" style:right="{(1 - miesto(l.po)) * 100}%"></i></span>
        </button>
      {/each}
      <span class="teraz" style:--x={x / 1000} aria-hidden="true"></span>
    </div>
    <div class="posuvnik">
      <span class="body" aria-hidden="true">{#each MILNIKY as m (m.id)}<i style:left="{miesto(m.vek) * 100}%" class:za={vek <= m.vek}></i>{/each}</span>
      <input type="range" min="0" max="1000" step="5" bind:value={x} oninput={posun} aria-label={t.cesta} aria-valuetext={kedy(vek)} />
    </div>
    <div class="o">
      <h2>{ukazany.nazov} <em>{ukazany.latinsky}</em></h2>
      <p class="tlmene">{ukazany.kedy}</p>
      <p>{ukazany.text}</p>
    </div>
  </section>

  <section class="harok slovensko">
    <h2>{t.slovensko}</h2>
    <ul>
      {#each obsah.slovensko as s (s.id)}
        <li><span class="znak"><Obraz id={s.id === 'ganovce' ? 'ganovce' : s.id === 'moravany' ? 'venusa' : 'zub-zraloka'} /></span><p><b>{s.nazov}</b>{s.text}</p></li>
      {/each}
    </ul>
  </section>
</div>

<style>
  .ludia {
    display: grid;
    gap: 12px;
  }
  .scena {
    position: relative;
    display: grid;
    align-content: end;
    justify-items: center;
    height: 300px;
    padding: 10px;
    overflow: hidden;
    border-radius: 24px;
    box-shadow: var(--tien-2);
    isolation: isolate;
  }
  .scena > :global(svg) {
    filter: var(--cf);
  }
  .vec {
    position: relative;
    width: 172px;
    height: 172px;
    filter: var(--cf) drop-shadow(3px 8px 7px rgb(20 8 0 / 0.5));
    animation: vyjdi calc(var(--pohyb) * 1.9) cubic-bezier(0.3, 1.4, 0.5, 1);
  }
  .vec :global(.plamen) {
    transform-box: fill-box;
    transform-origin: 50% 100%;
    animation: hori calc(var(--pohyb) * 3.8) ease-in-out infinite alternate;
  }
  @keyframes hori {
    from {
      transform: scale(1, 0.94) skewX(-3deg);
    }
    to {
      transform: scale(0.97, 1.05) skewX(3deg);
    }
  }
  @keyframes vyjdi {
    from {
      opacity: 0;
      transform: translateY(20px) scale(0.9);
    }
  }
  .milnik {
    position: relative;
    width: min(100%, 560px);
    margin: 8px 0 0;
    padding: 10px 14px 11px;
    border-radius: 16px;
    line-height: 1.35;
  }
  .milnik b {
    display: block;
  }
  .cesta {
    display: grid;
    gap: 8px;
    padding: 14px 14px 16px;
    border-radius: 22px;
  }
  .kedy {
    margin: 0;
    font-size: var(--p-4);
    font-weight: 680;
    line-height: 1.15;
    text-align: center;
  }
  .riadky {
    position: relative;
    display: grid;
    gap: 2px;
    margin-right: 12px;
  }
  .riadky button {
    display: grid;
    grid-template: 'lebka meno' auto 'lebka pas' auto / 52px 1fr;
    gap: 2px 10px;
    align-items: center;
    min-height: 54px;
    padding: 2px 0;
    border: 0;
    border-radius: 14px;
    background: none;
    color: var(--text-2);
    text-align: left;
    cursor: pointer;
  }
  .riadky svg {
    grid-area: lebka;
    width: 52px;
    height: 52px;
    filter: grayscale(0.9) opacity(0.42);
    transition: filter calc(var(--pohyb) * 1.2);
  }
  .je svg {
    filter: var(--cf) drop-shadow(1px 3px 2px rgb(0 0 0 / 0.4));
  }
  .meno {
    position: relative;
    z-index: 1;
    grid-area: meno;
    align-self: end;
    justify-self: start;
    padding-right: 6px;
    background: var(--papier);
    font-size: 0.875rem;
    font-weight: 560;
    line-height: 1.15;
  }
  .je .meno {
    color: var(--text);
    font-weight: 680;
  }
  .vybrany .meno {
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 3px;
  }
  .pas {
    position: relative;
    grid-area: pas;
    align-self: start;
    height: 10px;
    border-radius: 99px;
    background: var(--papier-2);
    box-shadow: var(--vtlacene);
  }
  .pas i {
    position: absolute;
    top: 0;
    bottom: 0;
    min-width: 8px;
    border-radius: 99px;
    background: oklch(76% calc(0.05 * var(--cs)) 70);
  }
  .je .pas i {
    background: linear-gradient(oklch(82% calc(0.14 * var(--cs)) 78), oklch(66% calc(0.16 * var(--cs)) 52));
  }
  .teraz {
    position: absolute;
    top: 0;
    bottom: -8px;
    left: calc(62px + (100% - 62px) * var(--x));
    width: 2px;
    margin-left: -1px;
    background: #c8502e;
    filter: var(--cf);
    pointer-events: none;
  }
  .posuvnik {
    position: relative;
    margin: 0 12px 0 62px;
  }
  .body {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .body i {
    position: absolute;
    top: 14px;
    width: 16px;
    height: 16px;
    margin-left: -8px;
    border-radius: 50%;
    background: var(--papier-2);
    box-shadow: inset 0 0 0 2px var(--text-3);
  }
  .body .za {
    background: oklch(80% calc(0.14 * var(--cs)) 80);
    box-shadow: inset 0 0 0 2px oklch(58% calc(0.13 * var(--cs)) 60);
  }
  input {
    position: relative;
    display: block;
    width: calc(100% + 30px);
    height: 44px;
    margin: 0 -15px;
    appearance: none;
    background: none;
    cursor: pointer;
  }
  input::-webkit-slider-runnable-track {
    height: 6px;
    border-radius: 99px;
    background: color-mix(in oklab, var(--text-3) 45%, transparent);
  }
  input::-moz-range-track {
    height: 6px;
    border-radius: 99px;
    background: color-mix(in oklab, var(--text-3) 45%, transparent);
  }
  input::-webkit-slider-thumb {
    width: 30px;
    height: 30px;
    margin-top: -12px;
    border: 3px solid #fff6e2;
    border-radius: 50%;
    appearance: none;
    background: radial-gradient(circle at 35% 30%, #f29a5c, #c8502e 65%);
    box-shadow: 0 2px 6px rgb(0 0 0 / 0.45);
  }
  input::-moz-range-thumb {
    width: 24px;
    height: 24px;
    border: 3px solid #fff6e2;
    border-radius: 50%;
    background: #c8502e;
    box-shadow: 0 2px 6px rgb(0 0 0 / 0.45);
  }
  .o {
    display: grid;
    gap: 2px;
    min-height: 124px;
    align-content: start;
    padding-top: 10px;
    border-top: 1px solid var(--linka);
  }
  .o h2,
  .slovensko h2 {
    margin: 0;
    font-size: var(--p-4);
    line-height: 1.2;
  }
  .o em {
    color: var(--text-2);
    font-size: 0.875rem;
    font-weight: 500;
  }
  .o p {
    margin: 0;
    line-height: 1.4;
  }
  .slovensko {
    display: grid;
    gap: 12px;
    padding: 16px;
    border-radius: 22px;
  }
  ul {
    display: grid;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: 68px 1fr;
    gap: 12px;
    align-items: center;
  }
  li p {
    margin: 0;
    line-height: 1.4;
  }
  li b {
    display: block;
  }
  .znak {
    width: 68px;
    height: 68px;
    padding: 5px;
    border-radius: 18px;
    background: linear-gradient(#a98560, #6d5038);
    box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.35);
    filter: var(--cf);
  }
  @media (min-width: 900px) {
    .ludia {
      grid-template-columns: 5fr 6fr;
      align-items: start;
    }
    .scena {
      height: 100%;
      min-height: 420px;
    }
    .vec {
      width: 240px;
      height: 240px;
    }
    .slovensko {
      grid-column: 1 / -1;
    }
    ul {
      grid-template-columns: repeat(3, 1fr);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .vec,
    .vec :global(.plamen) {
      animation-name: none;
    }
  }
</style>
