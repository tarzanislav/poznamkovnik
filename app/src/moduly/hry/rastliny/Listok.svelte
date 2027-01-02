<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Lístok jedného druhu v okne herbára alebo atlasu húb; nenájdený ukáže len miesto, kam sa za ním vybrať. -->
<script lang="ts">
  import { txt } from '../../../lib/vzhlad.svelte'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { htxt } from '../texty.svelte'
  import { druhId, type IdDruhu, JEDOVATE, KDE, type ObsahRastlin } from './data'
  import Lupa from './Lupa.svelte'
  import { obraz } from './obrazy'
  import PozorHuby from './PozorHuby.svelte'

  let { id, obsah, ist, latinsky }: { id: IdDruhu; obsah: ObsahRastlin; ist: (id: IdDruhu) => void; latinsky: string } = $props()
  const t = $derived(htxt().rastliny)
  const je = $derived(zbierka.ma('rastliny', id))
  const x = $derived(obsah.druhy[id])
  const huba = $derived(druhId(id) === 'huba')
  const kde = $derived(KDE(id))
  /** Po čiarke malým písmenom; nemčina píše podstatné mená vždy veľkým. */
  const vete = (slovo: string) => (txt().kod === 'de-DE' ? slovo : slovo.toLocaleLowerCase(txt().kod))
</script>

<div class="listok">
  {#if huba}<PozorHuby />{/if}
  {#if id === 'zelena' && je}<PozorHuby zelena />{/if}
  {#if je}
    <Lupa adresa={obraz('druh', id)} lisovana={!huba} />
    <p class="lat"><i lang="la">{latinsky}</i>{#if JEDOVATE.includes(id)}<b>{x.jed}</b>{/if}</p>
    <dl>
      <div><dt>{t.znak}</dt><dd>{x.znak}</dd></div>
      <div><dt>{huba ? t.rastie : t.kvitne}</dt><dd>{x.kedy}</dd></div>
      <div><dt>{t.vies}</dt><dd>{x.preco}</dd></div>
    </dl>
  {:else}
    <div class="tien"><img src={obraz('druh', id)} alt="" /></div>
    <ul>{#each kde as k (k.m + k.o)}<li>{t.miesta[k.m]}, {vete(t.obdobia[k.o])}</li>{/each}</ul>
  {/if}
  <button type="button" class="tl" class:hlavne={!je} onclick={() => ist(id)}>{t.chod(t.miesta[kde[0]!.m])}</button>
</div>

<style>
  .listok {
    display: grid;
    gap: 12px;
  }
  .lat {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
    align-items: center;
    margin: 0;
    color: var(--text-2);
  }
  .lat b {
    padding: 2px 12px 3px;
    border-radius: 99px;
    background: #b3261e;
    color: #fff;
    font-weight: 700;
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
    font-size: var(--p-3);
    line-height: 1.4;
  }
  .tien {
    display: grid;
    place-items: center;
    height: 210px;
    border-radius: 6px;
    background: linear-gradient(140deg, #fbf3dd, #eadab4);
    box-shadow: inset 0 0 0 1px #d7c393;
  }
  .tien img {
    height: 190px;
    filter: brightness(0) opacity(0.15);
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    padding: 5px 12px 6px;
    border-radius: 99px;
    background: var(--papier-2);
  }
</style>
