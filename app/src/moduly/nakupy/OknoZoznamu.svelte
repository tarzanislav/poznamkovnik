<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nový zoznam alebo premenovanie. Kto ho uvidí, sa pýta len toho, kto je v rodine. -->
<script lang="ts">
  import type { Priestor, Zoznam } from '@poznamkovnik/jadro'
  import { skus } from '../../lib/app.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Segment from '../../prvky/Segment.svelte'

  let {
    zoznam,
    povodny,
    priestor,
    sukromny,
    rodina,
    zavri,
    hotovo,
  }: {
    zoznam?: Zoznam
    /** Zobrazený názov premenúvaného zoznamu. */
    povodny: string
    priestor?: Priestor
    sukromny: Priestor | undefined
    rodina: Priestor | undefined
    zavri: () => void
    hotovo: (id: string) => void
  } = $props()

  /* svelte-ignore state_referenced_locally */
  let nazov = $state(zoznam ? povodny : '')
  /* svelte-ignore state_referenced_locally */
  let komu = $state<'rodina' | 'ja'>(rodina ? 'rodina' : 'ja')
  let pole: HTMLInputElement
  $effect(() => pole.focus())

  async function uloz(e: SubmitEvent) {
    e.preventDefault()
    const meno = nazov.trim()
    if (!meno) return
    // Po zatvorení okna už vlastnosti nie sú; bez odloženia by sa premenovanie nevykonalo.
    const premenuvany = zoznam && priestor ? { id: zoznam.id, hlavicky: priestor.zoznamy.hlavicky } : undefined
    const kam = komu === 'rodina' ? (rodina ?? sukromny) : (sukromny ?? rodina)
    const zobrazeny = povodny
    const ohlas = hotovo
    zavri()
    if (premenuvany) {
      // Neprepísaný predvolený názov sa neuloží, aby ho každý v rodine videl vo svojom jazyku.
      if (meno !== zobrazeny) await skus(() => premenuvany.hlavicky.uprav(premenuvany.id, { nazov: meno }))
      return
    }
    const novy = await skus(() => kam!.zoznamy.hlavicky.pridaj({ nazov: meno, triedenie: 'kategoria' }))
    if (novy) ohlas(novy.id)
  }
</script>

<Okno nadpis={zoznam ? txt().spolocne.premenovat : txt().nakupy.novyZoznam} {zavri}>
  <form onsubmit={uloz}>
    <label><span class="popis-pola">{txt().spolocne.nazov}</span><input class="pole" bind:this={pole} bind:value={nazov} placeholder={txt().nakupy.zoznamPriklad} maxlength="60" autocomplete="off" /></label>
    {#if !zoznam && rodina && sukromny}
      <div>
        <span class="popis-pola">{txt().nakupy.komu}</span>
        <Segment
          popis={txt().nakupy.komu}
          hodnota={komu}
          zmena={(v) => (komu = v)}
          moznosti={[
            { id: 'rodina', text: txt().nakupy.vidiRodina, ikona: 'rodina' },
            { id: 'ja', text: txt().nakupy.lenJa, ikona: 'clovek' },
          ]}
        />
      </div>
    {/if}
    <button class="tl hlavne" disabled={!nazov.trim()}>{txt().spolocne.ulozit}</button>
  </form>
</Okno>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-5);
  }
</style>
