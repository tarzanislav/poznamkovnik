<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Obrazovka kreslenia: hlavička, papier a pod ním (na šírku vedľa neho) pastelky a tlačidlá. -->
<script lang="ts">
  import { onDestroy, type Snippet, untrack } from 'svelte'
  import { txt } from '../../../lib/vzhlad.svelte'
  import Ikona from '../../../prvky/Ikona.svelte'
  import Okno from '../../../prvky/Okno.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { pripojIskry, zhasni } from '../iskry'
  import { htxt } from '../texty.svelte'
  import { otvorZvuky, zvuk } from '../zvuky.svelte'

  let { id, nazov, spat, papier, ovladanie, nova, children }: {
    id: string
    nazov: string
    spat: () => void
    papier?: Snippet
    ovladanie?: Snippet
    /** Otázka pred zmazaním rozrobenej kresby. */
    nova?: { readonly otazka: string; readonly text: string; readonly ano: () => void; readonly nie: () => void } | undefined
    /** Celá plocha namiesto papiera (výber omaľovánky). */
    children?: Snippet | undefined
  } = $props()

  let ako = $state(false)
  onDestroy(otvorZvuky())
  let pred = untrack(() => nazov)
  $effect(() => {
    if (pred !== nazov) zhasni()
    pred = nazov
  })
</script>

<div class="tvorive">
  <header>
    <button class="tl-ikona" aria-label={txt().spolocne.spat} onclick={spat}><Ikona meno="dozadu" /></button>
    <h1>{nazov}</h1>
    <button class="tl-ikona" aria-label={htxt().tvorive.ako} onclick={() => (ako = true)}><Ikona meno="info" /></button>
    <button class="tl-ikona" aria-label={htxt().obal.zvuk} aria-pressed={zvuk.zapnuty} onclick={zvuk.prepni}><IkonaHry meno={zvuk.zapnuty ? 'zvuk' : 'ticho'} /></button>
  </header>
  {#if children}<div class="cela">{@render children()}</div>
  {:else}
    <div class="dielna">
      <div class="vnutro">
        <div class="papier">{@render papier?.()}</div>
        <div class="ovladanie">{@render ovladanie?.()}</div>
      </div>
    </div>
  {/if}
  <canvas class="iskry" {@attach pripojIskry} aria-hidden="true"></canvas>
</div>

{#if ako}
  <Okno nadpis={htxt().tvorive.ako} zavri={() => (ako = false)}>
    <ol>{#each htxt().hry[id]!.pravidla as p (p)}<li>{p}</li>{/each}</ol>
  </Okno>
{/if}
{#if nova}
  <Okno nadpis={nova.otazka} zavri={nova.nie}>
    <div class="otazka">
      <p>{nova.text}</p>
      <button class="tl hlavne siroke" onclick={nova.ano}>{htxt().tvorive.zacat}</button>
      <button class="tl siroke" onclick={nova.nie}>{txt().spolocne.zrusit}</button>
    </div>
  </Okno>
{/if}

<style>
  .tvorive {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    min-height: 0;
    padding: calc(var(--hore) + 8px) calc(8px + var(--vpravo)) calc(var(--dole) + 8px) calc(8px + var(--vlavo));
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  header {
    position: relative;
    z-index: 4;
    display: flex;
    align-items: center;
    gap: 2px;
    min-height: 52px;
    padding: 4px;
    border-radius: 18px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  h1 {
    flex: 1;
    min-width: 0;
    padding-left: 2px;
    font-size: min(var(--p-4), 6.4vw);
    line-height: 1.15;
  }
  .dielna {
    flex: 1;
    min-height: 0;
    container-type: size;
  }
  .vnutro {
    display: flex;
    flex-direction: column;
    justify-content: space-evenly;
    gap: 8px;
    height: 100%;
    overflow-y: auto;
  }
  .papier {
    position: relative;
    flex: none;
    /* Zvyšok výšky patrí pastelkám a tlačidlám. */
    width: min(100cqw, max(232px, 100cqh - 3 * clamp(44px, 7.6cqh, 54px) - 82px));
    aspect-ratio: 1;
    margin-inline: auto;
    overflow: hidden;
    border-radius: 20px;
    box-shadow: var(--tien-2);
  }
  .ovladanie {
    display: grid;
    flex: none;
    gap: 8px;
    width: 100%;
    max-width: 460px;
    margin-inline: auto;
  }
  @container (width > 640px) and (orientation: landscape) {
    .vnutro {
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 20px;
    }
    .papier {
      width: min(100cqh, 100cqw - 380px);
      margin-inline: 0;
    }
    .ovladanie {
      width: 360px;
      max-height: 100%;
      margin-inline: 0;
    }
  }
  .cela {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .iskry {
    position: absolute;
    inset: 0;
    z-index: 8;
    width: 100%;
    height: 100%;
    filter: var(--cf);
    pointer-events: none;
  }
  ol {
    display: grid;
    gap: var(--m-3);
    padding-left: 1.4em;
    list-style: decimal;
  }
  .otazka {
    display: grid;
    gap: var(--m-3);
  }
  /* Aj na najužšom telefóne má každá pastelka 44 bodov. */
  @media (max-width: 340px) {
    .tvorive {
      padding-inline: 5px;
    }
  }
  @media (min-width: 900px) {
    .tvorive {
      padding: 14px 20px 16px 8px;
    }
  }
</style>
