<!-- SPDX-License-Identifier: MPL-2.0
     Podľa projektu Kometa, © 2026 tarzanislav, licencia MIT (ui/src/components/Toasty.svelte). -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { cesta } from '../lib/cesta.svelte'
  import { vrchneOkno } from '../lib/okna.svelte'
  import { oznamy, podrzToast, pustToast, type Toast, upracOznamy, zavriToast } from '../lib/toasty.svelte'
  import { txt } from '../lib/vzhlad.svelte'
  import Ikona from './Ikona.svelte'

  let miesto: HTMLElement
  let toasty: HTMLElement

  // Pod otvoreným oknom by oznam nebolo vidieť, nedalo by sa naň ťuknúť a čítačka by ho neprečítala.
  $effect(() => {
    const kam = vrchneOkno() ?? miesto
    if (toasty.parentElement !== kam) kam.append(toasty)
  })

  // Na telefóne je pole na zápis dole a nad ním svietia štítky a návrhy k tomu, čo človek práve píše. Oznam by ich zakryl, preto
  // je vtedy hore. Dole sa už nevráti: ťuknutie na „Vrátiť“ vezme poľu fokus a tlačidlo by spod prsta odskočilo.
  let hore = $state(false)
  const nadPolom = () => document.activeElement?.closest('.pole-pridat') && (hore = true)
  $effect(() => {
    if (oznamy.vsetky.length === 0) hore = false
    else nadPolom()
  })

  // Oznam leží nad koncom zoznamu. Zoznam preto dostane dole toľko miesta (--pod-oznamom), aby sa jeho posledný
  // riadok dal vysunúť nad oznam. Miesto len pribúda a zmizne až na ďalšej obrazovke, aby sa zoznam nepohol pod prstom.
  let miesta = 0
  $effect(() => {
    if (oznamy.vsetky.length === 0 || vrchneOkno()) return
    const zmeraj = new ResizeObserver(() => {
      // Pri otvorenej klávesnici je oznam hore a koniec zoznamu nezakrýva.
      if (document.documentElement.hasAttribute('data-klavesnica')) return
      const { top, height, bottom } = toasty.getBoundingClientRect()
      if (bottom < innerHeight / 2) return
      const lista = document.querySelector('nav')?.getBoundingClientRect()
      // Na počítači je lišta vľavo, nie dole.
      const spodok = lista && lista.height > 0 && lista.width > innerWidth / 2 ? lista.top : innerHeight
      const treba = Math.ceil(spodok - top) + 12
      if (height === 0 || treba <= miesta) return
      miesta = treba
      document.documentElement.style.setProperty('--pod-oznamom', `${treba}px`)
    })
    zmeraj.observe(toasty)
    return () => zmeraj.disconnect()
  })
  $effect(() => {
    void cesta.teraz
    if (untrack(() => oznamy.vsetky.length) > 0) return
    miesta = 0
    document.documentElement.style.removeProperty('--pod-oznamom')
  })
</script>

<svelte:document onvisibilitychange={() => document.visibilityState === 'visible' && upracOznamy()} onfocusin={() => oznamy.vsetky.length > 0 && nadPolom()} />

{#snippet toast(t: Toast)}
  <div class="toast" class:chyba={t.druh === 'chyba'} role="presentation" onpointerenter={() => podrzToast(t.id, 'ukazovatel')} onpointerleave={() => pustToast(t.id, 'ukazovatel')} onfocusin={() => podrzToast(t.id, 'fokus')} onfocusout={() => pustToast(t.id, 'fokus')}>
    {#if t.druh === 'chyba'}<Ikona meno="pozor" velkost={22} />{/if}
    <!-- Percentá len pre oči: čítačka by inak čítala každú zmenu. Text povie, čo sa deje. -->
    <p>{t.text}{#if t.podiel !== undefined}&nbsp;<span class="podiel" aria-hidden="true">{Math.floor(t.podiel * 100)} %</span>{/if}</p>
    {#if t.akcia}
      <button
        class="akcia"
        onclick={() => {
          t.akcia?.spusti()
          zavriToast(t.id)
        }}>{t.akcia.text}</button
      >
    {/if}
    {#if t.podiel !== undefined}<i class="ciara" aria-hidden="true" style:width="{t.podiel * 100}%"></i>{/if}
    <button class="zavri" aria-label={txt().spolocne.zavrietOznam} onclick={() => zavriToast(t.id)}><Ikona meno="zavriet" velkost={18} /></button>
  </div>
{/snippet}

<div class="miesto" bind:this={miesto}>
  <div class="toasty netlacit" class:v-okne={vrchneOkno() !== undefined} class:hore bind:this={toasty}>
    <!-- Čítačka ohlási, čo do oblasti pribudne: bežný oznam počká, chyba nie. Každý oznam je len v jednej z nich, takže ho prečíta raz. -->
    <div aria-live="polite">{#each oznamy.vsetky.filter((t) => t.druh !== 'chyba') as t (t.id)}{@render toast(t)}{/each}</div>
    <div aria-live="assertive">{#each oznamy.vsetky.filter((t) => t.druh === 'chyba') as t (t.id)}{@render toast(t)}{/each}</div>
  </div>
</div>

<style>
  .miesto {
    display: contents;
  }
  .toasty > div {
    display: contents;
  }
  .toasty {
    position: fixed;
    right: 0;
    bottom: calc(var(--nad-listou, 0px) + var(--dole) + var(--m-3) + var(--klavesnica, 0px));
    left: 0;
    z-index: 50;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--m-2);
    padding: 0 var(--m-3);
    pointer-events: none;
  }
  /* Okno na telefóne vychádza zdola a tlačidlá má dole, preto je v ňom oznam hore. Pri otvorenej klávesnici je hore
     stále: nad klávesnicou by na malom telefóne zakryl skoro celý zoznam aj to, čo človek práve píše. */
  .v-okne,
  :global([data-klavesnica]) .toasty {
    top: calc(var(--hore) + var(--m-3));
    bottom: auto;
  }
  @media (max-width: 899px) {
    .hore {
      top: calc(var(--hore) + var(--m-3));
      bottom: auto;
    }
  }
  .toast {
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    width: min(440px, 100%);
    min-height: 52px;
    padding: 4px 4px 4px var(--m-4);
    border-radius: 14px;
    background: var(--opak);
    color: var(--na-opaku);
    box-shadow: var(--tien-2);
    pointer-events: auto;
    animation: prilet var(--pohyb) var(--krivka);
  }
  p {
    flex: 1;
    min-width: 0;
    font-size: var(--p-2);
    font-weight: 500;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .podiel {
    font-variant-numeric: tabular-nums;
  }
  .ciara {
    position: absolute;
    bottom: 0;
    left: 0;
    height: 3px;
    background: currentColor;
    transition: width var(--pohyb) linear;
  }
  .toast button {
    display: grid;
    flex: none;
    place-items: center;
    min-width: var(--dotyk);
    min-height: var(--dotyk);
    border: 0;
    border-radius: 10px;
    background: none;
    color: inherit;
  }
  .toast > :global(svg) {
    flex: none;
    margin-right: 10px;
  }
  .toast .akcia {
    padding: 0 var(--m-3);
    text-decoration: underline;
    text-underline-offset: 4px;
    font-weight: 620;
    font-size: var(--p-2);
  }
  .toast button:focus-visible {
    outline-color: currentColor;
  }
  .chyba {
    background: var(--chyba);
    color: var(--papier);
  }
  @keyframes prilet {
    from {
      opacity: 0;
      transform: translateY(16px);
    }
  }
  @media (min-width: 900px) {
    .toasty {
      align-items: flex-end;
      padding-right: var(--m-5);
    }
  }
</style>
