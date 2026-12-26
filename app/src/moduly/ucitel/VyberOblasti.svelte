<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kraj (Slovensko) alebo okres (Česko) školy. Vyberá sa raz, potom je tu len meno a „Zmeniť“. -->
<script lang="ts">
  import { tick } from 'svelte'
  import { vzhlad } from '../../lib/vzhlad.svelte'
  import { type KrajinaSkoly, menoOblasti, OBLASTI, rozoberOblast, zlozOblast } from './skola'
  import { utxt } from './texty.svelte'
  import { zvolOblast } from './ukony'
  import type { ZdrojOblasti } from './zdroje.svelte'

  let { zdroj }: { zdroj: ZdrojOblasti } = $props()

  const id = $props.id()
  const t = $derived(utxt().oblast)
  const krajiny = $derived<readonly KrajinaSkoly[]>(vzhlad.teraz.jazyk === 'cs' ? ['CZ', 'SK'] : ['SK', 'CZ'])
  /** Kým sa vyberá, ostane tu pole, aj keď je už niečo uložené: šípka na klávesnici mení kraj krok po kroku. */
  let meni = $state(false)
  let klavesmi = false
  let vyber = $state<HTMLSelectElement>()
  let zmenit = $state<HTMLButtonElement>()

  // Výber a meno sa striedajú na tom istom mieste; fokus ide s nimi, aby sa klávesnica ani čítačka nestratila.
  async function zvol(e: Event & { currentTarget: HTMLSelectElement }) {
    const o = rozoberOblast(e.currentTarget.value)
    if (!o) return
    meni = klavesmi
    await zvolOblast(o)
    if (!klavesmi) await hotovo()
  }
  async function hotovo() {
    if (!zdroj.oblast) return
    meni = false
    await tick()
    zmenit?.focus()
  }
  async function zmen() {
    meni = true
    await tick()
    vyber?.focus()
  }
</script>

{#if zdroj.oblast && !meni}
  <p class="zvolena"><span>{menoOblasti(zdroj.oblast)}</span><button class="tl tiche" aria-label="{t.zmenit}: {menoOblasti(zdroj.oblast)}" bind:this={zmenit} onclick={() => void zmen()}>{t.zmenit}</button></p>
{:else}
  <div>
    <label class="popis-pola" for="{id}-oblast">{t.nadpis}</label>
    <select
      class="pole"
      id="{id}-oblast"
      bind:this={vyber}
      aria-describedby="{id}-preco"
      value={zdroj.oblast ? zlozOblast(zdroj.oblast) : ''}
      onchange={zvol}
      onpointerdown={() => (klavesmi = false)}
      onkeydown={(e) => {
        klavesmi = true
        if (e.key !== 'Enter' || !zdroj.oblast) return
        // Bez toho by ten istý Enter hneď stlačil aj „Zmeniť“, na ktoré prejde fokus.
        e.preventDefault()
        void hotovo()
      }}
      onblur={() => (meni = false)}
    >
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
  /* V karte je okolo mena málo miesta, pole ho potrebuje viac. */
  div {
    padding: var(--m-2) 0;
  }
  .male {
    margin-top: 6px;
    color: var(--text-2);
  }
  .tl {
    margin-right: -18px;
  }
</style>
