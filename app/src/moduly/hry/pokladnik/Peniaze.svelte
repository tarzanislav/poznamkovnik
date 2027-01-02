<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zásuvka s priehradkami. Ťuknutím sa bankovka alebo minca vezme do ruky, ťuknutím v ruke sa vráti späť. -->
<script lang="ts">
  import { type Hotovost, jeBankovka, kusov, type Nominal, NOMINALY, odoberHotovost, pridajHotovost } from '@poznamkovnik/predajna'
  import Nominalka from './Nominal.svelte'
  import { eur, ptxt } from './texty.svelte'

  let {
    vRuke = $bindable(), zasuvka, popisRuky, od500 = false,
  }: {
    vRuke: Hotovost
    /** Čo sa dá vziať; bez nej koľko treba (zákazník podáva zo svojho). */
    zasuvka?: Hotovost
    popisRuky: string
    /** Aj dvesto a päťsto eur; zo zásuvky sa bežne nevydávajú. */
    od500?: boolean
  } = $props()

  const ponuka = $derived(NOMINALY.filter((n) => od500 || n <= 10_000 || kusov(zasuvka ?? {}, n) > 0))
  const ostava = (n: Nominal): number => (zasuvka ? kusov(zasuvka, n) - kusov(vRuke, n) : Infinity)
  const vRukeKusy = $derived(NOMINALY.flatMap((n) => Array.from({ length: kusov(vRuke, n) }, (_, i) => ({ n, i }))))
  const vezmi = (n: Nominal): void => void (vRuke = pridajHotovost(vRuke, { [n]: 1 }))
  function vrat(n: Nominal): void {
    const v = odoberHotovost(vRuke, { [n]: 1 })
    if (v.ok) vRuke = v.hodnota
  }
</script>

<div class="peniaze">
  {#each [true, false] as bankovky (bankovky)}
    <div class="rad" class:bankovky role="group" aria-label={bankovky ? ptxt().zasuvka.bankovky : ptxt().zasuvka.mince}>
      {#each ponuka.filter((n) => jeBankovka(n) === bankovky) as n (n)}
        <button disabled={ostava(n) <= 0} aria-label={eur(n)} onmousedown={(e) => e.preventDefault()} onclick={() => vezmi(n)}>
          <Nominalka {n} />
          {#if zasuvka}<span class="pocet">{ostava(n)}</span>{/if}
        </button>
      {/each}
    </div>
  {/each}
  <div class="ruka" role="group" aria-label={popisRuky}>
    {#if vRukeKusy.length === 0}<span class="nic">{popisRuky}</span>{/if}
    {#each vRukeKusy as { n, i } (`${n}-${i}`)}
      <button class="kus" aria-label={`${ptxt().platba.vrat}: ${eur(n)}`} onmousedown={(e) => e.preventDefault()} onclick={() => vrat(n)}><Nominalka {n} /></button>
    {/each}
  </div>
</div>

<style>
  .peniaze {
    display: grid;
    gap: 0.5em;
  }
  .rad {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.35em;
    padding: 0.35em;
    border-radius: 0.5em;
    background: #0e1412;
  }
  .rad.bankovky {
    grid-template-columns: repeat(auto-fit, minmax(5em, 1fr));
  }
  button {
    display: grid;
    place-items: center;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    touch-action: manipulation;
  }
  .rad button {
    position: relative;
    min-height: 3.5em;
    border-radius: 0.4em;
    background: linear-gradient(#2b3531, #222b27);
    box-shadow: inset 0 0.15em 0.35em rgb(0 0 0 / 0.5);
  }
  .rad button:active:not(:disabled) :global(span:first-child) {
    transform: translateY(-0.2em) scale(1.05);
  }
  .rad button:disabled {
    opacity: 0.35;
  }
  button:focus-visible {
    outline: 3px solid #ffd58a;
  }
  .pocet {
    position: absolute;
    right: 0.3em;
    bottom: 0.1em;
    padding: 0 0.35em;
    border-radius: 0.5em;
    background: #0e1412;
    color: #dfe9e3;
    font-size: 0.75em;
    font-variant-numeric: tabular-nums;
  }
  .ruka {
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    align-items: center;
    gap: 0.3em;
    min-height: 5.4em;
    padding: 0.5em;
    border: 2px dashed #5c6e65;
    border-radius: 0.5em;
  }
  .nic {
    margin: auto;
    color: #b6c5bd;
  }
  .kus {
    min-width: 2.6em;
    min-height: 2.6em;
  }
</style>
