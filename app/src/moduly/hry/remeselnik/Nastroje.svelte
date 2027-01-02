<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Komu patrí nástroj: dvanásť remesiel, ku každému jeden nástroj a krátky príbeh. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { konfety } from '../iskry'
  import { nahodaZo, novyZarodok, zamiesaj } from '../nahoda'
  import { ukazDalej } from '../objavy/dalej'
  import { obrazokHry } from '../obrazky'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import KresbaNastroja, { REMESLA, type Remeslo } from './KresbaNastroja.svelte'
  import type { ObsahRemesiel } from './typy'

  let { obsah, hotovo }: { obsah: ObsahRemesiel; hotovo: () => void } = $props()
  const t = $derived(htxt().remeselnik)
  /** Na maľovanom obrázku týchto remesiel nástroj nie je: je tam úľ, krosná a bochník. */
  const VLASTNY: Partial<Record<Remeslo, string>> = { vcelar: 'krok-nastroj-dymak', tkac: 'krok-nastroj-clanok', pekar: 'krok-nastroj-lopata' }
  const maluj = (c: Remeslo, odpoved: boolean) => obrazokHry(odpoved ? `remeslo-${c}` : (VLASTNY[c] ?? `remeslo-${c}`))
  const r = nahodaZo(novyZarodok())
  const nove = () => zamiesaj(REMESLA, r).map((c) => ({ c, moznosti: zamiesaj([c, ...zamiesaj(REMESLA.filter((x) => x !== c), r).slice(0, 3)], r) }))
  let hra = $state.raw(untrack(nove))
  let kolo = $state(0)
  let vybrane = $state<Remeslo>()
  let spravne = $state(0)
  const s = $derived(hra[kolo])
  function hadaj(c: Remeslo) {
    if (vybrane || !s) return
    vybrane = c
    if (c === s.c) (spravne++, zahraj('bod', spravne), zbierka.objav('remeselnik', c))
    else zahraj('zle')
  }
  function dalej() {
    kolo++
    vybrane = undefined
    if (kolo < hra.length) return
    zahrajSilno('vyhra', [30, 50])
    if (spravne >= 10) konfety()
  }
</script>

{#if s}
  <!-- Háda sa podľa nástroja; po odpovedi sa ukáže maľovaná dielňa toho remesla. -->
  <div class="obraz">{#key `${s.c}${!!vybrane}`}{#if maluj(s.c, !!vybrane)}<img src={maluj(s.c, !!vybrane)} alt="" draggable="false" />{:else}<KresbaNastroja co={s.c} />{/if}{/key}</div>
  <section class="harok otazka">
    <p class="hlavicka"><span>{t.komuPatri}</span><span class="cisla">{kolo + 1}/{hra.length}</span></p>
    <div class="moznosti">{#each s.moznosti as c (c)}<button type="button" disabled={!!vybrane} class:dobre={vybrane && c === s.c} class:zle={vybrane === c && c !== s.c} onclick={() => hadaj(c)}>{obsah.remesla[c].nazov}</button>{/each}</div>
    {#if vybrane}
      <p role="status"><b>{obsah.remesla[s.c].nastroj}</b> {obsah.remesla[s.c].text}</p>
      <button type="button" class="tl hlavne" {@attach ukazDalej} onclick={dalej}>{htxt().objavy.dalej}</button>
    {/if}
  </section>
{:else}
  <section class="harok otazka vysledok"><h2 class="cisla">{spravne}/{hra.length}</h2><p>{t.nastrojeHotove}</p><div class="dvojica"><button type="button" class="tl" onclick={hotovo}>{t.dost}</button><button type="button" class="tl hlavne" onclick={() => ((hra = nove()), (kolo = spravne = 0))}>{htxt().objavy.esteRaz}</button></div></section>
{/if}

<style>
  h2,
  p {
    margin: 0;
  }
  .obraz {
    display: grid;
    place-items: center;
    width: 100%;
    max-width: 640px;
    height: clamp(180px, 36vh, 330px);
    margin: 0 auto;
    padding: 14px;
    border-radius: 24px;
    background:
      radial-gradient(70% 70% at 25% 10%, #fffbe8, transparent),
      linear-gradient(#f0d9b4, #c99d69);
    box-shadow: var(--tien-2);
  }
  /* Obrázok má 280 bodov; na jemnom displeji je menší, aby ostal ostrý. */
  .obraz img {
    --v: 140px;
    width: var(--v);
    height: var(--v);
    object-fit: contain;
    filter: drop-shadow(0 7px 5px rgb(40 18 4 / 0.4));
    animation: ukaz calc(var(--pohyb) * 1.6) var(--krivka);
  }
  @media (min-resolution: 2.5dppx) {
    .obraz img {
      --v: 116px;
    }
  }
  @media (min-width: 900px) and (max-resolution: 1.5dppx) {
    .obraz img {
      --v: min(250px, 30vh);
    }
  }
  @keyframes ukaz {
    from {
      opacity: 0;
      transform: scale(0.86);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .obraz img {
      animation-name: none;
    }
  }
  :global([data-rezim='noc']) .obraz {
    background:
      radial-gradient(70% 70% at 25% 10%, #8a6a4c, transparent),
      linear-gradient(#5a4434, #33261e);
  }
  .otazka {
    display: grid;
    gap: 10px;
    width: 100%;
    max-width: 640px;
    margin: 0 auto;
    padding: 14px 16px;
    border-radius: 24px;
    line-height: 1.4;
  }
  .hlavicka {
    display: flex;
    justify-content: space-between;
    font-weight: 640;
  }
  .moznosti {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .moznosti button {
    min-height: 54px;
    padding: 8px 6px;
    border: 3px solid transparent;
    border-radius: 18px;
    background: var(--papier-2);
    color: var(--text);
    font-size: min(1rem, 4.4vw);
    font-weight: 600;
    line-height: 1.2;
  }
  .moznosti .dobre {
    border-color: #3fa85f;
  }
  .moznosti .zle {
    border-color: #d8674e;
    opacity: 0.8;
  }
  .vysledok {
    justify-items: center;
    text-align: center;
  }
  .vysledok h2 {
    font-size: 2rem;
  }
  .dvojica {
    display: flex;
    gap: 10px;
    width: min(100%, 380px);
  }
  .dvojica .tl {
    flex: 1;
  }
</style>
