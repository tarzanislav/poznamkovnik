<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kroky po jednom: kresba, veľký text, vpred a späť. Displej nezhasne, ako pri varení. -->
<script lang="ts">
  import { type Snippet, tick, untrack } from 'svelte'
  import { zameraj } from '../../../lib/zameraj'
  import { platforma } from '../../../platforma'
  import Ikona from '../../../prvky/Ikona.svelte'
  import { htxt } from '../texty.svelte'
  import { zahraj } from '../zvuky.svelte'
  import type { Tvar } from './tvary'
  import Tvary from './Tvary.svelte'

  let { spolu, krok = $bindable(0), text, pozn, tvary, zrkadlovo = false, odtien = 210, koniec, scena, pod, lista }: {
    spolu: number
    krok: number
    text: string
    pozn?: string | undefined
    tvary: readonly Tvar[]
    zrkadlovo?: boolean
    odtien?: number
    /** Za posledným krokom. */
    koniec: () => void
    /** Namiesto kresby. */
    scena?: Snippet | undefined
    /** Pod textom: minútka, odkaz, legenda. */
    pod?: Snippet | undefined
    /** Nad tlačidlami, stále viditeľné. */
    lista?: Snippet | undefined
  } = $props()

  let karta: HTMLElement
  let nadpis: HTMLElement
  const t = $derived(htxt().kroky)

  function chodNa(n: number) {
    if (n < 0) return
    if (n >= spolu) return koniec()
    krok = n
    zahraj('vyber')
    void tick().then(() => {
      karta.scrollTop = 0
      zameraj(nadpis)
    })
  }
  function klaves(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
    if (e.key === 'ArrowRight') chodNa(Math.min(krok + 1, spolu - 1))
    else if (e.key === 'ArrowLeft') chodNa(krok - 1)
  }
  $effect(() =>
    untrack(() => {
      let hotovo = false
      let zrus: (() => void) | undefined
      void platforma.nechajSvietit().then((z) => (hotovo ? z() : (zrus = z)), () => {})
      return () => {
        hotovo = true
        zrus?.()
      }
    }),
  )
</script>

<svelte:window onkeydown={klaves} />

<div class="krokovanie">
  <div class="scena" style:--o={odtien}>
    {#if scena}{@render scena()}{:else}{#key krok}<div class="kresba"><Tvary {tvary} {zrkadlovo} /></div>{/key}{/if}
  </div>
  <div class="spodok">
    <section class="harok karta" bind:this={karta}>
      <p class="kde" aria-hidden="true">{#each { length: spolu } as _, i (i)}<i class:bol={i < krok} class:je={i === krok}></i>{/each}</p>
      <p class="text" bind:this={nadpis}><span class="len-citacka">{t.krok(krok + 1, spolu)}:</span> {text}</p>
      {#if pozn}<p class="pozn">{pozn}</p>{/if}
      {@render pod?.()}
    </section>
    {@render lista?.()}
    <div class="chod">
      <button type="button" class="tl" disabled={krok === 0} onclick={() => chodNa(krok - 1)}><Ikona meno="dozadu" />{t.spat}</button>
      <button type="button" class="tl hlavne" onclick={() => chodNa(krok + 1)}>{krok + 1 === spolu ? t.hotovo : t.dalej}<Ikona meno={krok + 1 === spolu ? 'fajka' : 'dalej'} /></button>
    </div>
  </div>
</div>

<style>
  .krokovanie {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
    overflow-y: auto;
    container-type: size;
  }
  .scena {
    --s1: 94%;
    --s2: 84%;
    display: grid;
    /* Keď je málo miesta, ustúpi najprv kresba, ale len po túto výšku; potom sa posúva text. */
    flex: 1 1000 200px;
    place-items: center;
    min-height: clamp(110px, 24vh, 200px);
    overflow: hidden;
    border-radius: 22px;
    background:
      radial-gradient(60% 60% at 24% 10%, oklch(100% 0 0 / 0.6), transparent),
      linear-gradient(165deg, oklch(var(--s1) calc(0.04 * var(--cs)) calc(var(--o) - 130)), oklch(var(--s2) calc(0.065 * var(--cs)) var(--o)));
    box-shadow: var(--hrana), var(--tien-1);
  }
  :global([data-rezim='noc']) .scena {
    --s1: 80%;
    --s2: 66%;
  }
  .kresba {
    width: 100%;
    height: 100%;
    min-height: 0;
    padding: 4px;
    filter: var(--cf);
  }
  /* Nad radou býva oznam o pripomienkach; tlačidlá Späť a Ďalej musia ostať na obrazovke aj vtedy. */
  @container (max-height: 470px) {
    .scena,
    .karta {
      min-height: 84px;
    }
  }
  .spodok {
    display: flex;
    flex: 0 1 auto;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
  }
  .karta {
    display: grid;
    gap: 8px;
    align-content: start;
    min-height: min(104px, 18vh);
    padding: 12px 16px 14px;
    overflow-y: auto;
    border-radius: 20px;
  }
  p {
    margin: 0;
  }
  .kde {
    display: flex;
    gap: 5px;
  }
  .kde i {
    flex: 1;
    max-width: 34px;
    height: 6px;
    border-radius: 9px;
    background: var(--stlacene);
  }
  .kde .bol {
    background: color-mix(in oklab, var(--pero) 55%, var(--papier));
  }
  .kde .je {
    background: var(--pero);
  }
  .text {
    font-size: clamp(1.28rem, 5.9vw, 1.85rem);
    font-weight: 620;
    line-height: 1.25;
    text-wrap: pretty;
  }
  .pozn {
    color: var(--text-2);
    font-size: var(--p-3);
    line-height: 1.4;
  }
  .chod {
    display: flex;
    flex: none;
    gap: 8px;
  }
  .chod .tl {
    flex: 1;
    min-height: 54px;
  }
  .chod .hlavne {
    flex: 1.5;
    font-size: 1.1rem;
  }
  @media (prefers-reduced-motion: no-preference) {
    .kresba {
      animation: pridi calc(var(--pohyb) * 1.5) var(--krivka);
    }
    @keyframes pridi {
      from {
        opacity: 0;
        transform: translateX(14px) scale(0.98);
      }
    }
  }
  /* Naležato a na počítači kresba vedľa textu. */
  @media (min-width: 900px), (orientation: landscape) and (max-height: 560px) {
    .krokovanie {
      flex-direction: row;
      gap: 14px;
      width: 100%;
      max-width: 1240px;
      margin-inline: auto;
    }
    .scena {
      flex: 1.35;
      min-height: 0;
    }
    .spodok {
      flex: 1;
      justify-content: center;
      min-width: 0;
    }
    .karta {
      min-height: 0;
    }
    .text {
      font-size: clamp(1.1rem, 2.1vw, 1.95rem);
    }
  }
  /* Telefón naležato: kresba a text vedľa seba sa musia zmestiť aj s tlačidlami. */
  @media (orientation: landscape) and (max-height: 560px) {
    .krokovanie {
      gap: 10px;
    }
    /* Kresba je 320 × 220, širšia plocha by text len oberala o riadky. */
    .scena {
      flex: 1;
    }
    .spodok {
      flex: 1.25;
      gap: 6px;
    }
    .karta {
      gap: 5px;
      padding: 8px 12px;
    }
    .chod .tl {
      min-height: 46px;
    }
  }
  /* Naležato s oznamom hore: text má prednosť, zvyšok sa k nemu posunie. */
  @container (max-height: 200px) {
    .spodok {
      justify-content: start;
      overflow-y: auto;
    }
    .karta {
      flex: none;
    }
  }
  @media (max-height: 620px) and (max-width: 420px) {
    .text {
      font-size: 1.2rem;
    }
    .pozn {
      font-size: var(--p-2);
    }
    .chod .tl {
      min-height: 48px;
    }
  }
</style>
