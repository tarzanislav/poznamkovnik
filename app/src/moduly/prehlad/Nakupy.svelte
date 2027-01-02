<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zoznamy, na ktorých ešte niečo je. Veci z prvého sa dajú odškrtnúť hneď tu, ostatné sa otvoria ťuknutím. -->
<script lang="ts">
  import type { Polozka } from '@poznamkovnik/jadro'
  import { tick } from 'svelte'
  import { SvelteMap } from 'svelte/reactivity'
  import { skus } from '../../lib/app.svelte'
  import { chod } from '../../lib/cesta.svelte'
  import { oznamSoSpat } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import { strateny, zameraj } from '../../lib/zameraj'
  import Ikona from '../../prvky/Ikona.svelte'
  import Vec from '../nakupy/Vec.svelte'
  import { nazovZoznamu } from '../nakupy/veci'
  import { htxt } from './texty.svelte'
  import type { sledujNakupy, Spolocne } from './zdroje.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  let { zdroj, spolocne, nazov }: { zdroj: ReturnType<typeof sledujNakupy>; spolocne: Spolocne; nazov: string } = $props()

  const NAJVIAC = 6
  /** Práve odškrtnutá vec chvíľu ostane na mieste, aby bolo vidno fajku. */
  const drzane = new SvelteMap<string, true>()
  const veci = $derived(zdroj.spojene.polozky.filter((p) => !p.odskrtnute || drzane.has(p.id)))
  let sekcia: HTMLElement

  async function kup(p: Polozka) {
    if (p.odskrtnute || drzane.has(p.id)) return
    const { priestor } = zdroj
    const zoznam = zdroj.zoznamy[0]!.id
    const ids = [p.id, ...(zdroj.spojene.dvojnici.get(p.id) ?? [])]
    const odskrtni = (ano: boolean) => Promise.all(ids.map((id) => priestor!.zoznamy.odskrtni(zoznam, id, ano)))
    drzane.set(p.id, true)
    zdroj.drz(zoznam)
    setTimeout(() => {
      drzane.delete(p.id)
      if (drzane.size === 0) zdroj.drz(undefined)
      // Kto odškrtáva klávesnicou alebo čítačkou, pokračuje ďalšou vecou, po poslednej nadpisom.
      void tick().then(() => strateny() && zameraj(sekcia?.querySelector<HTMLElement>('[role=checkbox]') ?? document.querySelector<HTMLElement>('#obsah h1')!))
    }, 650)
    if (await skus(() => odskrtni(true))) oznamSoSpat(txt().nakupy.kupene(p.nazov), { vrat: async () => void (await odskrtni(false)) }, 'pridane')
  }
</script>

<section class="harok" aria-label={nazov} bind:this={sekcia}>
  <h2><ZnakCasti cast="nakupy" velkost={30} />{nazov}</h2>
  {#each zdroj.zoznamy as z, i (z.id)}
    <button class="zoznam" onclick={() => chod('nakupy', z.id)}>
      <Ikona meno={zdroj.rodina ? (z.priestor === zdroj.rodina.info.hodnota().id ? 'rodina' : 'clovek') : 'nakupy'} velkost={22} />
      <span><b>{nazovZoznamu(z, zdroj.rodina, txt())}</b><span class="male cisla">{txt().nakupy.ostava(z.pocetPoloziek - z.pocetOdskrtnutych)}</span></span>
      <Ikona meno="dalej" velkost={20} />
    </button>
    {#if i === 0}
      <ul>
        {#each veci.slice(0, NAJVIAC) as p (p.id)}<li><Vec polozka={drzane.has(p.id) ? { ...p, odskrtnute: true } : p} clenovia={z.priestor === zdroj.rodina?.info.hodnota().id ? spolocne.clenovia.hodnota : []} prepni={() => void kup(p)} /></li>{/each}
      </ul>
      {#if veci.length > NAJVIAC}<button class="tl tiche siroke" onclick={() => chod('nakupy', z.id)}>{htxt().este(veci.length - NAJVIAC)}</button>{/if}
    {/if}
  {/each}
</section>

<style>
  .zoznam {
    display: grid;
    grid-template-columns: var(--okraj) minmax(0, 1fr) auto;
    align-items: center;
    width: 100%;
    min-height: var(--riadok-2);
    padding: var(--rv) 12px var(--rv) 0;
    border: 0;
    background: none;
    text-align: left;
  }
  .zoznam > :global(svg:first-child) {
    margin-left: calc(var(--vnutro) + 3px);
    color: var(--text-2);
  }
  .zoznam > :global(svg:last-child) {
    color: var(--text-3);
  }
  .zoznam span {
    display: grid;
    min-width: 0;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .zoznam .male {
    color: var(--text-2);
  }
  .zoznam:active {
    background: var(--papier-2);
  }
  .zoznam:not(:nth-child(2)) {
    border-top: 1px solid var(--linka);
  }
</style>
