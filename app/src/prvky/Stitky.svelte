<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Čo sa z napísaného rozpoznalo, ešte pred uložením. Ťuknutím sa to dá zmeniť. -->
<script lang="ts" module>
  import type { MenoIkony } from './ikony'

  export interface Stitok {
    readonly ikona: MenoIkony
    readonly text: string
    /** Štítok, ktorý sa ťuknutím hneď prepne a okno neotvára: čo to je, pre čítačku, a čo sa stane. */
    readonly prepni?: { readonly popis: string; readonly spusti: () => void }
  }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte'
  import Ikona from './Ikona.svelte'

  let {
    stitky,
    zmenit,
    otvor,
    chyba,
    hlaska = '',
    children,
  }: {
    stitky: readonly Stitok[]
    /** „Zmeniť: zajtra“ pre čítačku. */
    zmenit: (co: string) => string
    otvor: () => void
    /** Čo ešte treba povedať, napr. „Kedy?“. */
    chyba?: Stitok
    hlaska?: string
    children?: Snippet
  } = $props()
</script>

<div class="stitky">
  <div class="rad" aria-live="polite">
    {#each stitky as s (s.prepni?.popis ?? s.ikona)}
      <!-- Prepínací štítok necháva fokus v poli, aby sa klávesnica telefónu neschovala. -->
      <button type="button" aria-label={s.prepni ? `${s.prepni.popis}: ${s.text}` : zmenit(s.text)} onmousedown={(e) => s.prepni && e.preventDefault()} onclick={s.prepni?.spusti ?? otvor}><Ikona meno={s.ikona} velkost={18} />{s.text}</button>
    {/each}
    {#if chyba}<button type="button" class="chyba" onclick={otvor}><Ikona meno={chyba.ikona} velkost={18} />{chyba.text}</button>{/if}
  </div>
  {@render children?.()}
  {#if hlaska}<p class="zle" role="alert">{hlaska}</p>{/if}
</div>

<style>
  .stitky {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    /* Na malom telefóne s klávesnicou musí pole na písanie ostať vidieť. */
    max-height: calc(var(--vyska, 100dvh) - 170px);
    padding: 10px 12px;
    border-radius: 16px;
    background: var(--papier);
    overflow-y: auto;
    box-shadow: var(--hrana), var(--tien-1);
  }
  .stitky:not(:has(button, p)) {
    display: none;
  }
  .rad {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .rad:empty {
    display: none;
  }
  button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: 100%;
    min-height: var(--dotyk);
    padding: 4px 14px 4px 11px;
    border: 2px solid transparent;
    border-radius: 999px;
    background: var(--pero-jemne);
    color: var(--pero);
    font-size: var(--p-2);
    font-weight: 590;
    text-align: left;
  }
  .chyba {
    border-color: var(--pero);
    background: none;
  }
  .zle {
    color: var(--chyba);
    font-weight: 550;
  }
</style>
