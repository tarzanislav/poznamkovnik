<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Denník vtákov podľa prostredí. Koho človek ešte nenašiel, je len tieň s radou, kde a kedy ho hľadať. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import Okno from '../../../prvky/Okno.svelte'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { obrazokHry } from '../obrazky'
  import { htxt } from '../texty.svelte'
  import { zahraj } from '../zvuky.svelte'
  import { maHlas } from './hlasy'
  import Sonogram from './Sonogram.svelte'
  import Vtak, { VSETCI } from './Vtak.svelte'
  import { domov, type IdVtaka, type ObsahOrnitologa, PROSTREDIA, type Prostredie, VTAKY, vtakId } from './vtaky'

  let { obsah, otvoreny, hladat }: { obsah: ObsahOrnitologa; otvoreny?: IdVtaka | undefined; hladat: (p: Prostredie, id: IdVtaka) => void } = $props()
  const t = $derived(htxt().ornitolog)
  let id = $state(untrack(() => otvoreny))
  const ma = (x: string) => zbierka.ma('ornitolog', x)
  const v = $derived(vtakId(id))

  /** Ako vyzerá inokedy: v letku, na vode, samička, pierko. */
  const INOKEDY: Readonly<Partial<Record<IdVtaka, readonly (readonly [obrazok: string, popis: keyof typeof t.pohlady])[]>>> = {
    bocian: [['let-bocian', 'let']], lastovicka: [['let-lastovicka', 'let']], skovranok: [['let-skovranok', 'let']], mysiak: [['let-mysiak', 'let']], orol: [['let-orol', 'let']], sokol: [['let-sokol', 'let']],
    kacica: [['voda-kacica', 'voda'], ['kacica-samica', 'samicka']], sojka: [['pero', 'pero']],
  }
</script>

<div class="dennik">
  {#each PROSTREDIA as p (p)}
    {@const tu = VTAKY.filter((x) => domov(x) === p)}
    <section class="harok">
      <header><h2>{t.prostredia[p]}</h2><span>{t.najdenych(tu.filter((x) => ma(x.id)).length, tu.length)}</span></header>
      <ul>
        {#each tu as x (x.id)}
          {@const je = ma(x.id)}
          <li><button type="button" class:je onclick={() => (zahraj('vyber'), (id = x.id))} aria-label={je ? undefined : `${t.este}, ${t.prostredia[p]}`}>
            <span class="obr"><Vtak id={x.id} tien={!je} /></span>
            <span class="meno">{je ? obsah.vtaky[x.id].nazov : '?'}</span>
          </button></li>
        {/each}
      </ul>
    </section>
  {/each}
</div>

{#if v}
  {@const o = obsah.vtaky[v.id]}
  {@const je = ma(v.id)}
  <Okno nadpis={je ? o.nazov : t.este} zavri={() => (id = undefined)}>
    <div class="karta">
      <figure class:je class:lucka={je && VSETCI} class:jazero={v.id === 'labut'} style:--les="url({obrazokHry('les')})">{#key v.id}<Vtak id={v.id} tien={!je} popis={je ? o.nazov : ''} />{/key}</figure>
      {#if je}
        {#if INOKEDY[v.id]}<ul class="inokedy">{#each INOKEDY[v.id]! as [obrazok, popis] (obrazok)}<li><img src={obrazokHry(obrazok)} alt="" loading="lazy" draggable="false" /><span>{t.pohlady[popis]}</span></li>{/each}</ul>{/if}
        <p class="latin" lang="la">{v.latin}</p>
        <p class="pravda"><b>{t.pravda}</b> {o.pravda}</p>
      {/if}
      <dl>
        <div><dt>{t.znaky}</dt><dd>{o.znaky}</dd></div>
        <div><dt>{t.kdeJe}</dt><dd>{v.kde.map(([p]) => t.prostredia[p]).join(', ')}</dd></div>
        <div><dt>{t.kedy}</dt><dd>{o.kedy}</dd></div>
        {#if je}<div><dt>{t.potrava}</dt><dd>{o.potrava}</dd></div>{/if}
      </dl>
      {#if je && maHlas(v.id)}
        <div class="hlas"><h3>{t.hlas}</h3><Sonogram id={v.id} popis={o.nazov} /><p class="male tlmene">{obsah.hlasy[v.id]} {t.napodobenina}</p></div>
      {/if}
      <button type="button" class="tl" class:hlavne={!je} onclick={() => hladat(domov(v), v.id)}>{t.hladatTu(t.prostredia[domov(v)])}</button>
    </div>
  </Okno>
{/if}

<style>
  .inokedy {
    display: flex;
    gap: 10px;
    justify-content: center;
  }
  .inokedy li {
    display: grid;
    gap: 2px;
    justify-items: center;
    width: 128px;
    padding: 8px 8px 6px;
    border-radius: 16px;
    background: var(--papier-2);
    color: var(--text-2);
    font-size: 0.875rem;
  }
  .inokedy img {
    width: 104px;
    height: 78px;
    object-fit: contain;
    filter: var(--cf);
  }
  .dennik {
    display: grid;
    gap: 12px;
  }
  section {
    display: grid;
    gap: 8px;
    padding: 12px;
    border-radius: 22px;
  }
  header {
    display: flex;
    gap: 10px;
    align-items: baseline;
    justify-content: space-between;
    padding: 0 4px;
  }
  h2 {
    margin: 0;
    font-size: var(--p-4);
  }
  header span {
    color: var(--text-2);
    font-size: 0.875rem;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li button {
    display: grid;
    grid-template-rows: auto 1fr;
    width: 100%;
    height: 100%;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: 16px;
    background: var(--papier-2);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text);
    cursor: pointer;
  }
  .obr {
    display: block;
    filter: var(--cf);
    transition: transform var(--pohyb) var(--krivka);
  }
  .je .obr,
  figure.je {
    background:
      radial-gradient(60% 50% at 30% 16%, rgb(255 255 255 / 0.8), transparent),
      linear-gradient(#cde5f2, #e6efcf);
  }
  .meno {
    display: grid;
    place-items: center;
    min-height: 40px;
    padding: 4px 5px;
    font-size: 0.8125rem;
    font-weight: 600;
    line-height: 1.15;
    text-align: center;
    overflow-wrap: anywhere;
    hyphens: auto;
  }
  li button:not(.je) .meno {
    min-height: 30px;
    color: var(--text-2);
  }
  .karta {
    display: grid;
    gap: var(--m-3);
  }
  figure {
    display: grid;
    place-items: center;
    margin: 0;
    overflow: hidden;
    border-radius: 22px;
    background: var(--papier-2);
    filter: var(--cf);
  }
  figure > :global(*) {
    width: min(100%, 300px);
  }
  /* Maľovaný vták stojí na maľovanej lúke. */
  figure.lucka {
    place-items: end center;
    height: 172px;
    padding-bottom: 12px;
    background: var(--les) 50% 62% / cover #cfe3b4;
  }
  /* Labuť je namaľovaná na hladine, pod ňou preto je voda. */
  figure.lucka.jazero {
    background:
      linear-gradient(transparent 60%, rgb(160 208 222 / 0.96) 60.5%, rgb(104 168 192) 76%, rgb(66 132 164)),
      var(--les) 50% 62% / cover #cfe3b4;
  }
  :global([data-rezim='noc']) figure.lucka {
    background-color: #6f8a78;
    background-blend-mode: multiply;
  }
  .latin {
    margin: -4px 0 0;
    color: var(--text-2);
    font-style: italic;
    text-align: center;
  }
  .pravda {
    margin: 0;
    font-size: var(--p-3);
    line-height: 1.45;
  }
  dl {
    display: grid;
    gap: 10px;
    margin: 0;
  }
  dt {
    color: var(--text-2);
    font-size: 0.875rem;
  }
  dd {
    margin: 0;
    font-weight: 570;
    line-height: 1.35;
  }
  .hlas {
    display: grid;
    gap: 8px;
  }
  h3 {
    margin: 0;
    font-size: var(--p-3);
  }
  .hlas p {
    margin: 0;
  }
  @media (min-width: 900px) {
    ul {
      grid-template-columns: repeat(auto-fill, minmax(128px, 1fr));
    }
  }
</style>
