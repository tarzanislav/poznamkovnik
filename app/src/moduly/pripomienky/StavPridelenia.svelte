<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Komu vec patrí a čo o nej vie druhý. Ten, komu patrí, tu má „Beriem“ a „Hotovo“; kto ju pridelil, vidí, či ju druhý videl. -->
<script lang="ts">
  import type { Clen } from '@poznamkovnik/jadro'
  import { jadro, najdiClena } from '../../lib/app.svelte'
  import { kedy } from '../../lib/cas'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Znak from '../../prvky/Znak.svelte'
  import { komuPatri, prijmi, type Uloha, vybav } from './ukony'
  import { meno } from './logika'
  import { ptxt } from './texty.svelte'

  let { uloha, clenovia, hotovo = () => void vybav(uloha) }: { uloha: Uloha; clenovia: readonly Clen[]; hotovo?: () => void } = $props()

  const rodinna = $derived(komuPatri(uloha) !== 'ja')
  const ja = $derived(jadro().ja(uloha.priestor))
  const moja = $derived(uloha.komu === ja)
  const cudzia = $derived(uloha.pridelil !== undefined && uloha.pridelil !== ja)
  const hotova = $derived(uloha.hotovo_kedy !== undefined)

  const veta = $derived.by(() => {
    const t = ptxt().komu
    const kto = (id: string | undefined) => meno(clenovia, id)
    if (hotova) return t.vybavene(kto(uloha.hotovo_kto), kedy(uloha.hotovo_kedy!, Date.now(), txt()))
    if (uloha.komu === undefined) return t.rodina
    if (moja) return [cudzia && t.od(kto(uloha.pridelil)), (uloha.prijate !== undefined || !cudzia) && t.beriesTo].filter(Boolean).join(' · ')
    if (uloha.prijate !== undefined) return t.berie(kto(uloha.komu))
    if (cudzia) return t.pre(kto(uloha.komu))
    return uloha.videne === undefined ? t.nevidene(kto(uloha.komu)) : t.videne(kto(uloha.komu), kedy(uloha.videne, Date.now(), txt()))
  })
  /** O kom veta hovorí. */
  const osoba = $derived(najdiClena(clenovia, hotova ? uloha.hotovo_kto : moja && cudzia ? uloha.pridelil : uloha.komu))
  /** Prevziať sa dá spoločná vec aj tá, ktorú mi niekto pridelil a ešte o mne nevie. */
  const daSaPrijat = $derived(!hotova && uloha.prijate === undefined && (uloha.komu === undefined || (moja && cudzia)))
</script>

{#if rodinna}
  <div class="stav">
    <p class="male">{#if osoba?.zviera}<Znak {...osoba} velkost={20} />{:else}<Ikona meno={uloha.komu === undefined ? 'rodina' : 'clovek'} velkost={17} />{/if}{veta}</p>
    {#if daSaPrijat && clenovia.length > 1}
      <div class="tlacidla">
        <button class="tl" onclick={() => void prijmi(uloha)}>{ptxt().komu.beriem}</button>
        {#if moja}<button class="tl" onclick={hotovo}>{ptxt().komu.hotovo}</button>{/if}
      </div>
    {/if}
  </div>
{/if}

<style>
  .stav {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 2px 12px;
  }
  p {
    display: flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
    color: var(--text-2);
    overflow-wrap: anywhere;
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
</style>
