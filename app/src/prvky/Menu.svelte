<!-- SPDX-License-Identifier: MPL-2.0
     Podľa projektu Kometa, © 2026 tarzanislav, licencia MIT (ui/src/components/Menu.svelte).
     Zmenené: väčšie dotykové plochy, zaškrtnuté položky, Home a End, zatvorenie pri strate fokusu. -->
<script lang="ts" module>
  import type { MenoIkony } from './ikony'

  export interface PolozkaMenu {
    readonly text: string
    readonly ikona?: MenoIkony
    readonly nebezpecne?: boolean
    /** Jedna z možností, z ktorých platí práve jedna: `true` ukáže fajku. */
    readonly zaskrtnute?: boolean
    /** Jazyk textu, ak je iný než jazyk aplikácie (čítačka ho potom prečíta správne). */
    readonly lang?: string
    readonly akcia: () => void
  }
</script>

<script lang="ts">
  import { otvorVrstvu } from '../lib/cesta.svelte'
  import Ikona from './Ikona.svelte'

  let {
    popis,
    polozky,
    ikona = 'viac',
    text,
  }: {
    popis: string
    polozky: readonly PolozkaMenu[]
    ikona?: MenoIkony
    /** Viditeľný text vedľa ikony. */
    text?: string
  } = $props()

  let otvorene = $state(false)
  let obal: HTMLDivElement
  let zoznam = $state<HTMLDivElement>()

  $effect(() => {
    if (!otvorene) return
    zoznam?.querySelector('button')?.focus({ preventScroll: true })
    const klik = (e: PointerEvent) => {
      if (!obal.contains(e.target as Node)) otvorene = false
    }
    document.addEventListener('pointerdown', klik)
    const zrusVrstvu = otvorVrstvu(() => (otvorene = false))
    return () => {
      zrusVrstvu()
      document.removeEventListener('pointerdown', klik)
    }
  })

  function klaves(e: KeyboardEvent) {
    if (!otvorene) return
    const tl = [...(zoznam?.querySelectorAll('button') ?? [])]
    const i = tl.indexOf(document.activeElement as HTMLButtonElement)
    const na = (n: number) => {
      e.preventDefault()
      tl[(n + tl.length) % tl.length]?.focus()
    }
    if (e.key === 'Escape') {
      e.stopPropagation()
      e.preventDefault()
      otvorene = false
      obal.querySelector('button')?.focus()
    } else if (e.key === 'ArrowDown') na(i + 1)
    else if (e.key === 'ArrowUp') na(i - 1)
    else if (e.key === 'Home') na(0)
    else if (e.key === 'End') na(-1)
    else if (e.key === 'Tab') otvorene = false
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="menu" bind:this={obal} onkeydown={klaves}>
  <button class="tl-ikona" class:s-textom={text !== undefined} aria-haspopup="menu" aria-expanded={otvorene} aria-label={text ? `${popis}: ${text}` : popis} onclick={() => (otvorene = !otvorene)}>
    <Ikona meno={ikona} velkost={text ? 20 : undefined} />{text ?? ''}
  </button>
  {#if otvorene}
    <div class="zoznam" role="menu" aria-label={popis} bind:this={zoznam}>
      {#each polozky as p (p.text)}
        <button
          role={p.zaskrtnute === undefined ? 'menuitem' : 'menuitemradio'}
          aria-checked={p.zaskrtnute}
          tabindex="-1"
          class:nebezpecne={p.nebezpecne}
          onclick={() => {
            otvorene = false
            // Najprv späť na tlačidlo ponuky; ak položka otvorí okno, vráti sa fokus sem.
            obal.querySelector('button')?.focus({ preventScroll: true })
            p.akcia()
          }}
        >
          {#if p.ikona}<Ikona meno={p.ikona} velkost={22} />{/if}
          <span lang={p.lang}>{p.text}</span>
          {#if p.zaskrtnute}<Ikona meno="fajka" velkost={20} />{/if}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .s-textom {
    display: flex;
    gap: 6px;
    align-items: center;
    width: auto;
    padding: 0 10px;
    font-size: var(--p-2);
    font-weight: 590;
  }
  .menu {
    position: relative;
  }
  .zoznam {
    position: absolute;
    top: calc(100% + 4px);
    right: 0;
    z-index: 30;
    width: max-content;
    min-width: 230px;
    max-width: min(320px, calc(100vw - 32px));
    padding: 6px;
    border-radius: 14px;
    background: var(--papier);
    box-shadow:
      0 0 0 1px var(--linka),
      var(--tien-2);
    transform-origin: top right;
    animation: rozbal var(--rychlo) var(--krivka);
  }
  .zoznam button {
    display: flex;
    align-items: center;
    gap: var(--m-3);
    width: 100%;
    min-height: 48px;
    padding: var(--m-2) var(--m-3);
    border: 0;
    border-radius: 9px;
    background: none;
    font-weight: 500;
    text-align: left;
  }
  .zoznam span {
    flex: 1;
  }
  .zoznam button:hover,
  .zoznam button:focus-visible {
    background: var(--stlacene);
    outline: none;
  }
  .zoznam .nebezpecne {
    color: var(--chyba);
  }
  @keyframes rozbal {
    from {
      opacity: 0;
      transform: scale(0.94);
    }
  }
</style>
