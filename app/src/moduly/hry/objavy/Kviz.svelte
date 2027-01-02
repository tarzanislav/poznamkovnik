<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kvíz na konci aktivity. Zlá odpoveď sa netrestá: ukáže sa správna aj s vysvetlením. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import { obrazokHry, pripravObrazky } from '../obrazky'
  import { htxt } from '../texty.svelte'
  import { zahraj } from '../zvuky.svelte'
  import { ukazDalej } from './dalej'
  import { type Otazka, pripravKviz } from './kviz'

  let { otazky, pocet = 6, hotovo }: { otazky: readonly Otazka[]; pocet?: number; /** Späť na aktivitu; dostane počet správnych. */ hotovo: (spravne: number, spolu: number) => void } = $props()

  const nove = () => pripravKviz(otazky, pocet, nahodaZo(novyZarodok()))
  let kviz = $state.raw(untrack(nove))
  void pripravObrazky(untrack(() => otazky).map((x) => (x.obrazok && obrazokHry(x.obrazok)) || ''))
  let kde = $state(0)
  let vybrana = $state<number>()
  let spravne = $state(0)
  const t = $derived(htxt().objavy)
  const o = $derived(kviz[kde])

  function odpovedz(i: number) {
    if (vybrana !== undefined || !o) return
    vybrana = i
    const dobre = o.moznosti[i]!.spravna
    if (dobre) spravne++
    zahraj(dobre ? 'bod' : 'vyber', spravne)
  }
  function dalej() {
    vybrana = undefined
    kde++
    if (kde < kviz.length) return
    if (spravne >= kviz.length - 1) {
      zahraj('vyhra')
      konfety()
    } else zahraj('hviezda')
  }
</script>

<div class="kviz">
  {#if o}
    <p class="kolko" aria-label={t.otazka(kde + 1, kviz.length)}>{#each kviz as x, i (x.id)}<i class:hotova={i < kde} class:teraz={i === kde}></i>{/each}</p>
    {#key o.id}
      <section class="harok">
        {#if o.obrazok && obrazokHry(o.obrazok)}<img src={obrazokHry(o.obrazok)} alt="" />{/if}
        <h2>{o.otazka}</h2>
        <div class="moznosti">
          {#each o.moznosti as m, i (m.text)}
            <button type="button" class:dobre={vybrana !== undefined && m.spravna} class:zle={vybrana === i && !m.spravna} aria-disabled={vybrana !== undefined} onclick={() => odpovedz(i)}>
              <span>{m.text}</span>{#if vybrana !== undefined && m.spravna}<IkonaHry meno="kontrola" />{/if}
            </button>
          {/each}
        </div>
        <div aria-live="polite">{#if vybrana !== undefined}<p class="preco"><b>{o.moznosti[vybrana]!.spravna ? t.spravne : t.skoro}</b> {o.preco}</p>{/if}</div>
        {#if vybrana !== undefined}<button type="button" class="tl hlavne siroke" {@attach ukazDalej} onclick={dalej}>{kde + 1 < kviz.length ? t.dalej : t.vysledok}</button>{/if}
      </section>
    {/key}
  {:else}
    <section class="harok zaver">
      <img src={obrazokHry(spravne / kviz.length >= 0.7 ? 'titul-odznak' : 'titul-lupa')} alt="" />
      <p class="hviezdy" aria-hidden="true">{#each [0.5, 0.7, 0.95] as h (h)}<svg viewBox="0 0 24 24" class:ma={spravne / kviz.length >= h}><path d="M12 2.6 14.9 8.700l6.700.9-4.900 4.600 1.200 6.600L12 17.600l-5.900 3.200 1.200-6.600L2.400 9.600l6.700-.9Z" /></svg>{/each}</p>
      <h2>{t.skore(spravne, kviz.length)}</h2>
      <div class="dvojica">
        <button type="button" class="tl" onclick={() => ((kviz = nove()), (kde = 0), (spravne = 0))}>{t.esteRaz}</button>
        <button type="button" class="tl hlavne" onclick={() => hotovo(spravne, kviz.length)}>{t.hotovo}</button>
      </div>
    </section>
  {/if}
</div>

<style>
  .kviz {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-3);
    width: min(100%, 560px);
    margin: auto;
  }
  .kolko {
    display: flex;
    gap: 6px;
    justify-content: center;
    margin: 0;
  }
  /* Desať a viac otázok sa na úzkom telefóne zmestí, len keď sa čiarky zúžia. */
  .kolko i {
    flex: 0 1 26px;
    height: 8px;
    border-radius: 99px;
    background: var(--papier);
    box-shadow: var(--hrana);
  }
  .kolko .hotova {
    background: var(--pero);
  }
  .kolko .teraz {
    background: oklch(80% calc(0.15 * var(--cs)) 85);
  }
  section {
    display: grid;
    gap: var(--m-3);
    padding: var(--m-4);
    border-radius: 24px;
  }
  /* Obrázky majú najviac 300 bodov, vtáky okolo 220; na jemnom displeji sú menšie, aby ostali ostré. */
  img {
    width: 124px;
    height: 124px;
    margin: 0 auto;
    object-fit: contain;
    filter: var(--cf);
  }
  @media (min-resolution: 2.5dppx) {
    img {
      width: 96px;
      height: 96px;
    }
  }
  @media (max-height: 480px) {
    img {
      width: 72px;
      height: 72px;
    }
    .zaver img {
      display: none;
    }
  }
  h2 {
    margin: 0;
    font-size: min(var(--p-4), 6vw);
    line-height: 1.25;
    text-align: center;
    text-wrap: balance;
  }
  .moznosti {
    display: grid;
    gap: 8px;
  }
  .moznosti button {
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    min-height: 54px;
    padding: 8px 16px;
    border: 2px solid transparent;
    border-radius: 16px;
    background: var(--papier-2);
    color: var(--text);
    font-size: var(--p-3);
    font-weight: 570;
    line-height: 1.25;
    text-align: left;
  }
  .moznosti .dobre {
    border-color: #2f9e62;
    background: color-mix(in oklab, #2f9e62 18%, var(--papier));
  }
  .moznosti .zle {
    border-color: #d8774a;
    background: color-mix(in oklab, #d8774a 16%, var(--papier));
  }
  .preco {
    margin: 0;
    line-height: 1.4;
  }
  .zaver {
    justify-items: center;
  }
  .hviezdy {
    display: flex;
    gap: 6px;
    margin: 0;
  }
  .hviezdy svg {
    width: 54px;
    height: 54px;
    fill: var(--papier-2);
    stroke: var(--text-3);
    stroke-width: 1;
    stroke-linejoin: round;
  }
  .hviezdy .ma {
    fill: #ffc93d;
    stroke: #c98a0b;
  }
  .dvojica {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    width: 100%;
  }
  .dvojica .tl {
    flex: 1 1 130px;
  }
</style>
