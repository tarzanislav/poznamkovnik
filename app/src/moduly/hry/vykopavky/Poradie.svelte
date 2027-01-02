<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Úloha: päť nálezov z rôznych období zoradiť od najstaršieho. Správny padne na svoju vrstvu, najstarší naspodok. -->
<script lang="ts">
  import { tick } from 'svelte'
  import { konfety, vybuchZ } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import { obrazokHry } from '../obrazky'
  import { animuj } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { type Nalez, obdobie, type ObsahVykopavok } from './data'
  import { najstarsi, ulohaPoradia } from './logika'
  import Obraz from './Obraz.svelte'

  let { obsah, hotovo }: { obsah: ObsahVykopavok; hotovo: () => void } = $props()
  const t = $derived(htxt().vykopavky)
  const KOLKO = 5
  const nova = () => ulohaPoradia(nahodaZo(novyZarodok()), KOLKO)
  let uloha = $state.raw(nova())
  let hotove = $state.raw<readonly Nalez[]>([])
  let rada = $state('')
  const zostava = $derived(uloha.filter((n) => !hotove.includes(n)))

  async function vyber(n: Nalez, e: MouseEvent) {
    const b = e.currentTarget as HTMLElement
    if (n !== najstarsi(zostava)) {
      rada = t.poradieZle
      zahraj('zle')
      await animuj(b, [0, -7, 7, -4, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 320 })
      return
    }
    rada = ''
    hotove = [...hotove, n]
    zahraj('dvojica', hotove.length)
    await tick()
    vybuchZ(document.querySelector(`[data-pas="${n.id}"]`), { pocet: 10, sila: 130 })
    if (hotove.length < KOLKO) return
    zahrajSilno('vyhra', [30, 50, 30])
    konfety()
  }
</script>

<div class="poradie">
  <p class="harok rada" role="status">{hotove.length === KOLKO ? t.poradieHotovo : rada || t.poradieUloha}</p>
  <ol class="vrstvy" reversed>
    {#each { length: KOLKO } as _, j (j)}
      {@const n = hotove[KOLKO - 1 - j]}
      {@const o = n && obdobie(n.obdobie)}
      <li class:plny={n} style:--f0={o?.f[0]} style:--f1={o?.f[1]} style:--f2={o?.f[2]} data-pas={n?.id}>
        {#if n}<span class="vec"><Obraz id={n.id} /></span><span class="stitok"><b>{obsah.nalezy[n.id].nazov}</b><span>{obsah.obdobia[n.obdobie].nazov}, {obsah.obdobia[n.obdobie].kedy}</span></span>
        {:else if KOLKO - 1 - j === hotove.length}<span class="sem">{hotove.length === 0 ? t.najstarsi : ''}</span>{/if}
      </li>
    {/each}
  </ol>
  {#if zostava.length > 0}
    <div class="vyber" style:--piesok="url({obrazokHry('nalezisko')})">
      {#each zostava as n (n.id)}
        <button type="button" onclick={(e) => vyber(n, e)}><span class="vec"><Obraz id={n.id} /></span><span class="meno">{obsah.nalezy[n.id].nazov}</span></button>
      {/each}
    </div>
  {:else}
    <div class="tlacidla">
      <button type="button" class="tl" onclick={() => ((uloha = nova()), (hotove = []))}>{htxt().objavy.esteRaz}</button>
      <button type="button" class="tl hlavne" onclick={hotovo}>{htxt().objavy.hotovo}</button>
    </div>
  {/if}
</div>

<style>
  .poradie {
    display: grid;
    gap: 12px;
    width: min(100%, 620px);
    margin-inline: auto;
  }
  .rada {
    margin: 0;
    padding: 11px 16px 12px;
    border-radius: 18px;
    font-weight: 600;
    line-height: 1.3;
    text-align: center;
  }
  ol {
    display: grid;
    margin: 0;
    padding: 0;
    overflow: hidden;
    border-radius: 22px;
    box-shadow: var(--tien-2);
    filter: var(--cf);
    list-style: none;
  }
  ol li {
    position: relative;
    display: flex;
    gap: 12px;
    align-items: center;
    min-height: 46px;
    padding: 6px 12px;
    background: var(--papier-2);
    box-shadow: inset 0 9px 9px -8px rgb(20 8 0 / 0.45);
  }
  ol .plny {
    background:
      repeating-linear-gradient(177deg, rgb(255 246 222 / 0.16) 0 2px, transparent 2px 13px),
      linear-gradient(var(--f0), var(--f1) 50%, var(--f2));
    min-height: 70px;
    animation: padni calc(var(--pohyb) * 1.7) cubic-bezier(0.3, 1.3, 0.5, 1);
  }
  @keyframes padni {
    from {
      transform: translateY(-26px);
      opacity: 0;
    }
  }
  .sem {
    width: 100%;
    color: var(--text-2);
    font-weight: 560;
    text-align: center;
  }
  ol .vec {
    flex: none;
    width: 58px;
    height: 58px;
    filter: drop-shadow(2px 4px 3px rgb(20 8 0 / 0.5));
  }
  .stitok {
    display: grid;
    padding: 6px 12px 7px;
    border-radius: 13px;
    background: var(--papier);
    color: var(--text);
    box-shadow: var(--tien-1);
    line-height: 1.2;
  }
  .stitok span {
    color: var(--text-2);
    font-size: 0.8125rem;
  }
  /* Maľované nálezisko: nálezy ležia v piesku medzi šnúrami, mená sú na lístkoch. */
  .vyber {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 4px;
    align-content: center;
    justify-content: center;
    min-height: 250px;
    padding: 26px 22px;
    border-radius: 22px;
    background: var(--piesok) center / 100% 100% #f5c98a;
    box-shadow: var(--tien-2);
    filter: var(--cf);
  }
  :global([data-rezim='noc']) .vyber {
    background-color: #8a6b45;
    background-blend-mode: multiply;
  }
  .vyber button {
    display: grid;
    flex: 0 1 calc((100% - 8px) / 3);
    gap: 3px;
    justify-items: center;
    align-content: start;
    min-width: 92px;
    min-height: 112px;
    padding: 0;
    border: 0;
    border-radius: 18px;
    background: none;
    color: var(--text);
    font-size: min(0.875rem, 3.6vw);
    font-weight: 600;
    line-height: 1.15;
    cursor: pointer;
  }
  .meno {
    padding: 5px 9px 6px;
    border-radius: 12px;
    background: var(--papier);
    box-shadow: var(--tien-1);
    overflow-wrap: anywhere;
    hyphens: auto;
  }
  .vyber .vec {
    width: 78px;
    height: 78px;
    filter: drop-shadow(2px 4px 3px rgb(70 30 0 / 0.5));
    transition: transform var(--pohyb) var(--krivka);
  }
  @media (hover: hover) {
    .vyber button:hover .vec {
      transform: translateY(-3px) scale(1.05);
    }
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .tlacidla .tl {
    flex: 1 1 140px;
  }
  /* Telefón naležato: vrstvy vľavo, nálezisko vpravo. */
  @media (max-height: 520px) and (min-width: 600px) {
    .poradie {
      grid-template-columns: 1fr 1.25fr;
      align-items: start;
      width: 100%;
    }
    .rada {
      grid-column: 1 / -1;
      padding-block: 7px 8px;
    }
    ol li {
      min-height: 38px;
    }
    ol .plny {
      min-height: 46px;
      padding-block: 3px;
    }
    ol .vec {
      width: 40px;
      height: 40px;
    }
    .vyber {
      min-height: 212px;
      padding-block: 18px;
    }
    .vyber button {
      min-height: 84px;
    }
    .vyber .vec {
      width: 54px;
      height: 54px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    ol .plny {
      animation-name: none;
    }
  }
</style>
