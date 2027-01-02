<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jedna kartička. Odkaz sa ťuknutím otvorí, kód sa ukáže veľký, oznam tiež; pripnutá vec sa správa ako vo svojej časti. -->
<script lang="ts">
  import type { Datum, Karticka, Priestor } from '@poznamkovnik/jadro'
  import { kamVedieOdkaz } from '@poznamkovnik/jadro/nastenka'
  import { denSlovne } from '../../lib/cas'
  import { textyDlazdic } from '../../lib/dlazdice'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Symbol from '../../prvky/Symbol.svelte'
  import { nacitajKartickuCasti } from '../casti/nacitaj'
  import { menoWifi } from './logika'
  import { nacitajKartickuVyzvy } from './nacitaj'
  import Pochvala from './Pochvala.svelte'
  import PripnutaVec from './PripnutaVec.svelte'
  import { natxt } from './texty.svelte'

  let { karticka: k, priestor, dnes, ukaz, otvorVec, otvorVyzvu, uprav }: { karticka: Karticka; priestor: Priestor; dnes: Datum; ukaz: () => void; /** Pripnutá vec alebo časť aplikácie vo svojej obrazovke. */ otvorVec: () => void; /** `miesto`: rovno jedna úloha. */ otvorVyzvu: (kto?: string, miesto?: string) => void; uprav: () => void } = $props()

  const nazov = $derived(k.nazov || (k.fotka ? natxt().fotka : k.druh === 'kod' ? (menoWifi(k.text ?? '') ?? natxt().druhy.kod) : k.adresa ? kamVedieOdkaz(k.adresa) : ''))
  const popis = $derived(k.druh === 'odkaz' ? kamVedieOdkaz(k.adresa!) : k.druh === 'kod' ? natxt().ukazatKod : (k.text ?? ''))
  const siroka = $derived(k.druh === 'vyzva' || k.vec_druh === 'zoznam' || k.vec_druh === 'jedalnicek' || (k.druh === 'oznam' && nazov.length + popis.length > 90))
  let pokus = $state(0)
  const nacitajVyzvu = () => (void pokus, nacitajKartickuVyzvy())
</script>

{#snippet obsah()}
  {#if k.symbol}<span class="znak"><Symbol meno={k.symbol} farba={k.farba} /></span>{/if}
  <b>{nazov}</b>
  {#if popis}<span class="popis" class:oznam={k.druh === 'oznam'}>{popis}</span>{/if}
  {#if k.do}<small>{natxt().do} {denSlovne(k.do, txt())}</small>{/if}
{/snippet}

<li class="karticka pastel{k.farba ?? 7}" class:siroka class:sfotkou={k.fotka !== undefined} data-karticka={k.id}>
  <span class="paska" aria-hidden="true"></span>
  {#if k.druh === 'vec'}
    <div class="telo"><PripnutaVec karticka={k} {priestor} {dnes} otvor={otvorVec} /></div>
  {:else if k.druh === 'cast'}
    <button class="telo" onclick={otvorVec}>{#await nacitajKartickuCasti()}{@render obsah()}{:then KartickaCasti}<KartickaCasti karticka={k} />{:catch}{@render obsah()}{/await}</button>
  {:else if k.druh === 'vyzva'}
    <!-- Kto žiadnu výzvu nemá, jej obrazovku ani úlohy nesťahuje. -->
    <div class="telo vyzva">
      {#await nacitajVyzvu()}<b>{nazov}</b>{:then Vyzva}<Vyzva karticka={k} {priestor} {dnes} otvor={otvorVyzvu} />{:catch}<b>{nazov}</b><span class="popis">{natxt().vyzvaNejde}</span><button class="tl" onclick={() => pokus++}>{txt().start.skusitZnova}</button>{/await}
    </div>
  {:else if k.druh === 'pochvala'}
    <button class="telo" onclick={ukaz}><Pochvala karticka={k} /></button>
  {:else if k.druh === 'odkaz'}
    <a class="telo" href={k.adresa} target={/^https?:/.test(k.adresa!) ? '_blank' : undefined} rel="noopener noreferrer">{@render obsah()}</a>
  {:else}
    <button class="telo" onclick={ukaz}>{@render obsah()}</button>
  {/if}
  <button class="tl-ikona uprav" aria-label={textyDlazdic(vzhlad.teraz.jazyk).upravit(nazov || natxt().nastenka)} onclick={uprav}><Ikona meno="pero" velkost={17} /></button>
</li>

<style>
  .karticka {
    --papier: var(--f-listok);
    --papier-2: color-mix(in oklab, var(--f-listok) 90%, var(--text));
    --text-3: var(--text-2);
    position: relative;
    display: grid;
    min-width: 0;
    border-radius: 10px;
    background: var(--f-listok);
    box-shadow: var(--tien-1);
  }
  .siroka {
    grid-column: 1 / -1;
  }
  @media (min-width: 700px) {
    .siroka {
      grid-column: span 2;
    }
  }
  .paska {
    position: absolute;
    top: -7px;
    left: calc(50% - 34px);
    width: 68px;
    height: 15px;
    border-radius: 2px;
    background: color-mix(in oklab, var(--f-paska) 78%, var(--f-listok));
    transform: rotate(-1.6deg);
    pointer-events: none;
  }
  .telo {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
    padding: 16px 13px 13px;
    border: 0;
    border-radius: 10px;
    background: none;
    color: var(--text);
    text-align: left;
    text-decoration: none;
    overflow-wrap: anywhere;
  }
  a.telo:hover,
  button.telo:hover {
    background: var(--papier-2);
  }
  .telo:focus-visible {
    outline: 3px solid var(--pero);
    outline-offset: -2px;
  }
  .vyzva {
    padding-top: 18px;
  }
  .znak {
    width: 58px;
  }
  b {
    font-weight: 680;
    line-height: 1.2;
  }
  /* Pod ceruzkou v rohu nesmie byť písmo. */
  .telo > b:first-child {
    padding-right: 24px;
  }
  .popis {
    color: var(--text-2);
    font-size: var(--p-2);
  }
  .oznam {
    display: -webkit-box;
    overflow: hidden;
    color: var(--text);
    white-space: pre-line;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 8;
    line-clamp: 8;
  }
  small {
    color: var(--text-2);
  }
  /* Ceruzka leží na fotke, preto má pod sebou papier. */
  .sfotkou .uprav {
    top: 10px;
    right: 8px;
    border-radius: 999px;
    background: var(--papier);
  }
  .sfotkou .telo {
    padding: 14px 10px 10px;
  }
  .uprav {
    position: absolute;
    top: 4px;
    right: 4px;
    width: 34px;
    min-width: 0;
    height: 34px;
    min-height: 0;
    color: var(--text-2);
  }
</style>
