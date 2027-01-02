<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Okno: na telefóne vyjde zdola, na počítači je v strede. Prehliadač sám drží fokus vnútri a Esc ho zavrie. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte'
  import { otvorVrstvu } from '../lib/cesta.svelte'
  import { pridajOkno } from '../lib/okna.svelte'
  import { txt } from '../lib/vzhlad.svelte'
  import Ikona from './Ikona.svelte'

  let {
    nadpis,
    zavri,
    children,
    siroke = false,
  }: { nadpis: string; zavri: () => void; children: Snippet; siroke?: boolean } = $props()

  let okno: HTMLDialogElement
  let telo: HTMLDivElement
  let zacaloVedla = false
  /** Dlhý text bez tlačidiel sa v Safari dá klávesmi posúvať, len keď sa naň dostane fokus. */
  let posuvne = $state(false)
  const id = $props.id()

  $effect(() => {
    const zmeraj = new ResizeObserver(() => {
      posuvne = telo.scrollHeight > telo.clientHeight + 1 && !telo.querySelector('button, a, input, select, textarea, [tabindex]')
    })
    zmeraj.observe(telo)
    for (const p of telo.children) zmeraj.observe(p)
    return () => zmeraj.disconnect()
  })
  $effect(() => {
    const pred = document.activeElement
    okno.showModal()
    const zrusOkno = pridajOkno(okno)
    const zrusVrstvu = untrack(() => otvorVrstvu(() => zavri()))
    return () => {
      zrusOkno()
      zrusVrstvu()
      okno.close()
      // Kto ovláda aplikáciu klávesnicou alebo čítačkou, pokračuje tam, odkiaľ okno otvoril. Polia sa vynechajú, aby na telefóne nevyskočila klávesnica.
      if (pred instanceof HTMLElement && pred.matches('button, a')) pred.focus({ preventScroll: true })
    }
  })
</script>

<dialog
  bind:this={okno}
  class:siroke
  aria-labelledby="{id}-nadpis"
  oncancel={(e) => {
    e.preventDefault()
    zavri()
  }}
  onpointerdown={(e) => (zacaloVedla = e.target === okno)}
  onclick={(e) => {
    // Zavrieť až po celom ťuknutí. Keby okno zmizlo už pri dotyku, ťuknutie by na telefóne dostalo to, čo je pod ním.
    if (zacaloVedla && e.target === okno) zavri()
  }}
>
  <div class="vnutro">
    <header>
      <h2 id="{id}-nadpis">{nadpis}</h2>
      <button class="tl-ikona" aria-label={txt().spolocne.zavriet} onclick={zavri}><Ikona meno="zavriet" /></button>
    </header>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="telo" bind:this={telo} role={posuvne ? 'group' : undefined} aria-labelledby={posuvne ? `${id}-nadpis` : undefined} tabindex={posuvne ? 0 : undefined}>{@render children()}</div>
  </div>
</dialog>

<style>
  dialog {
    width: min(480px, calc(100vw - 32px));
    max-width: none;
    max-height: min(86dvh, 760px);
    margin: auto;
    padding: 0;
    border: 0;
    border-radius: var(--r-okno);
    background: var(--papier);
    color: var(--text);
    box-shadow: var(--hrana), var(--tien-3);
    overflow: hidden;
  }
  dialog[open] {
    display: flex;
    animation: vyjdi var(--pohyb) var(--krivka);
  }
  dialog.siroke {
    width: min(640px, calc(100vw - 32px));
  }
  dialog::backdrop {
    background: var(--zaclona);
    animation: zatiahni var(--pohyb) var(--krivka);
  }
  .vnutro {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--m-3);
    padding: var(--m-3) var(--m-2) 0 var(--m-5);
  }
  .telo {
    overflow-y: auto;
    padding: var(--m-2) var(--m-5) var(--m-5);
    overscroll-behavior: contain;
  }
  .telo:focus-visible {
    outline-offset: -3px;
  }
  @media (max-width: 720px) {
    dialog,
    dialog.siroke {
      width: 100%;
      max-height: min(92dvh, var(--vyska, 92dvh));
      margin: auto 0 var(--klavesnica, 0px);
      border-radius: var(--r-okno) var(--r-okno) 0 0;
    }
    .telo {
      padding-bottom: calc(var(--m-5) + var(--dole));
    }
  }
  @keyframes vyjdi {
    from {
      opacity: 0;
      transform: translateY(28px);
    }
  }
  @keyframes zatiahni {
    from {
      opacity: 0;
    }
  }
</style>
