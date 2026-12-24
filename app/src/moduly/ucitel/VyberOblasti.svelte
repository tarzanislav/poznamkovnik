<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kraj (Slovensko) alebo okres (Česko) školy. Vyberá sa raz, potom je tu len meno a „Zmeniť“. -->
<script lang="ts">
  import { vzhlad } from '../../lib/vzhlad.svelte'
  import { type KrajinaSkoly, menoOblasti, OBLASTI, rozoberOblast, zlozOblast } from './skola'
  import { utxt } from './texty.svelte'
  import { zvolOblast } from './ukony'
  import type { ZdrojOblasti } from './zdroje.svelte'

  let { zdroj }: { zdroj: ZdrojOblasti } = $props()

  const id = $props.id()
  const t = $derived(utxt().oblast)
  const krajiny = $derived<readonly KrajinaSkoly[]>(vzhlad.teraz.jazyk === 'cs' ? ['CZ', 'SK'] : ['SK', 'CZ'])
  let meni = $state(false)
  let vyber = $state<HTMLSelectElement>()

  function zvol(e: Event & { currentTarget: HTMLSelectElement }) {
    const o = rozoberOblast(e.currentTarget.value)
    if (!o) return
    meni = false
    void zvolOblast(o)
  }
  // Kto ťukol na „Zmeniť“, pokračuje rovno vo výbere aj klávesnicou.
  $effect(() => {
    if (meni) vyber?.focus()
  })
</script>

{#if zdroj.oblast && !meni}
  <p class="zvolena"><span>{menoOblasti(zdroj.oblast)}</span><button class="tl tiche" aria-label="{t.zmenit}: {menoOblasti(zdroj.oblast)}" onclick={() => (meni = true)}>{t.zmenit}</button></p>
{:else}
  <div>
    <label class="popis-pola" for="{id}-oblast">{t.nadpis}</label>
    <select class="pole" id="{id}-oblast" bind:this={vyber} aria-describedby="{id}-preco" value={zdroj.oblast ? zlozOblast(zdroj.oblast) : ''} onchange={zvol}>
      {#if !zdroj.oblast}<option value="">{t.vybrat}</option>{/if}
      {#each krajiny as k (k)}
        <optgroup label={t.krajiny[k]}>
          {#each OBLASTI[k] as oblast (oblast)}<option value={zlozOblast({ krajina: k, oblast })}>{menoOblasti({ krajina: k, oblast })}</option>{/each}
        </optgroup>
      {/each}
    </select>
    <p class="male" id="{id}-preco">{t.preco}</p>
  </div>
{/if}

<style>
  .zvolena {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0 var(--m-3);
  }
  .male {
    margin-top: 6px;
    color: var(--text-2);
  }
  .tl {
    margin-right: -18px;
  }
</style>
