<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Vykopávky: rez zemou od dneška po vznik Zeme, jama na kopanie, skladanie kostry, múzeum, pravekí ľudia a kvíz. -->
<script lang="ts">
  import Kviz from '../objavy/Kviz.svelte'
  import { Obsah } from '../objavy/obsah.svelte'
  import Obrazovka from '../objavy/Obrazovka.svelte'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { obrazokHry, pripravObrazky } from '../obrazky'
  import { htxt } from '../texty.svelte'
  import { pripravZvuky, zahraj } from '../zvuky.svelte'
  import { type IdObdobia, NALEZY, nalezId, type ObsahVykopavok } from './data'
  import Kopanie from './Kopanie.svelte'
  import type { IdKostry } from './kosti'
  import Kostra from './Kostra.svelte'
  import Ludia from './Ludia.svelte'
  import Muzeum from './Muzeum.svelte'
  import type { IdNalezu } from './nalezy'
  import Poradie from './Poradie.svelte'
  import Rez from './Rez.svelte'

  type Kde = { readonly druh: 'rez' | 'muzeum' | 'ludia' | 'poradie' | 'kviz' } | { readonly druh: 'kopanie'; readonly id: IdNalezu } | { readonly druh: 'kostra'; readonly id: IdKostry }
  void pripravObrazky(['nalezisko', 'nalez-kladivko', 'nalez-stetec', 'nalez-lopatka', 'nalez-lebka', 'nalez-klin', 'nalez-amonit', ...NALEZY.map((n) => n.zivy ?? '')].map((m) => obrazokHry(m) ?? ''))
  const obsah = new Obsah<ObsahVykopavok>('vykopavky')
  const t = $derived(htxt().vykopavky)
  let pripravene = $state(obsah.priprav())
  let kde = $state.raw<Kde>({ druh: 'rez' })
  /** Kam sa vrátiť v reze zemou. */
  let posun = $state(0)
  let skoc = $state<IdObdobia>()

  function chod(k: Kde) {
    pripravZvuky()
    zahraj('vyber')
    kde = k
  }
  const spat = () => chod(kde.druh === 'kostra' ? { druh: 'muzeum' } : { druh: 'rez' })
  const objavene = $derived(NALEZY.filter((n) => zbierka.ma('vykopavky', n.id)).length)
  const nazov = $derived(
    kde.druh === 'rez' ? undefined : kde.druh === 'kviz' ? htxt().objavy.kviz : kde.druh === 'muzeum' ? t.muzeum : kde.druh === 'ludia' ? t.ludia : kde.druh === 'poradie' ? t.poradie : undefined,
  )
</script>

{#await pripravene}
  <Obrazovka id="vykopavky"><span></span></Obrazovka>
{:then}
  {@const o = obsah.teraz}
  {@const n = kde.druh === 'kopanie' ? nalezId(kde.id) : undefined}
  <Obrazovka
    id="vykopavky"
    nazov={n ? o.obdobia[n.obdobie].nazov : kde.druh === 'kostra' ? o.nalezy[kde.id].nazov : nazov}
    podnadpis={kde.druh === 'rez' || kde.druh === 'muzeum' ? htxt().objavy.objavene(objavene, NALEZY.length) : n ? o.obdobia[n.obdobie].kedy : undefined}
    spat={kde.druh === 'rez' ? undefined : spat}
    pevna={kde.druh === 'rez' || kde.druh === 'kopanie' || kde.druh === 'kostra'}
  >
    {#if kde.druh === 'rez'}
      <Rez obsah={o} bind:posun bind:skoc kopat={(id) => chod({ druh: 'kopanie', id })} otvor={(druh) => chod({ druh })} />
    {:else if kde.druh === 'kopanie'}
      {#key kde.id}<Kopanie id={kde.id} obsah={o} hotovo={() => chod({ druh: 'rez' })} poskladat={(id) => chod({ druh: 'kostra', id })} />{/key}
    {:else if kde.druh === 'kostra'}
      {#key kde.id}<Kostra id={kde.id} obsah={o} doMuzea={() => chod({ druh: 'muzeum' })} />{/key}
    {:else if kde.druh === 'muzeum'}
      <Muzeum obsah={o} kopat={(id) => chod({ druh: 'kopanie', id })} poskladat={(id) => chod({ druh: 'kostra', id })} />
    {:else if kde.druh === 'ludia'}
      <Ludia obsah={o} />
    {:else if kde.druh === 'poradie'}
      <Poradie obsah={o} hotovo={() => chod({ druh: 'rez' })} />
    {:else}
      <Kviz otazky={o.kviz} pocet={8} hotovo={() => chod({ druh: 'rez' })} />
    {/if}
  </Obrazovka>
{:catch}
  <Obrazovka id="vykopavky">
    <p class="harok chyba" role="alert">{htxt().objavy.nestiahlo}</p>
    <button type="button" class="tl hlavne" onclick={() => (pripravene = obsah.priprav())}>{htxt().objavy.esteRaz}</button>
  </Obrazovka>
{/await}

<style>
  .chyba {
    margin: 0;
    padding: var(--m-4);
  }
</style>
