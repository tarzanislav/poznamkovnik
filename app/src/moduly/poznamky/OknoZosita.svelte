<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nový zošit alebo úprava existujúceho: názov a farba obálky. -->
<script lang="ts">
  import type { Zosit } from '@poznamkovnik/jadro'
  import { jadro, skus } from '../../lib/app.svelte'
  import { oznamSoSpat } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import VyberFarby from '../../prvky/VyberFarby.svelte'
  import { farbaZosita, nazovZosita, poradieNaKoniec } from './logika'

  let {
    zosit,
    vsetky,
    zavri,
    hotovo,
  }: { zosit?: Zosit; vsetky: readonly Zosit[]; zavri: () => void; hotovo?: (id: string | undefined) => void } = $props()

  // svelte-ignore state_referenced_locally
  let nazov = $state(zosit ? nazovZosita(zosit, txt()) : '')
  // svelte-ignore state_referenced_locally
  let farba = $state(zosit ? farbaZosita(zosit) : (vsetky.length + 1) % 8)
  let pole: HTMLInputElement

  $effect(() => {
    if (!zosit) pole.focus()
  })

  const zbierka = () => (zosit ? jadro().priestor(zosit.priestor) : (jadro().sukromny ?? jadro().rodina.priestor.hodnota()))?.poznamky.zosity

  async function uloz(e: SubmitEvent) {
    e.preventDefault()
    const meno = nazov.trim()
    const kam = zbierka()
    if (!meno || !kam) return
    // Po zatvorení okna už `zosit` nie je; bez odloženia by sa namiesto úpravy založil nový.
    const upravovany = zosit
    const poradie = poradieNaKoniec(vsetky)
    zavri()
    if (upravovany) {
      // Neprepísaný predvolený názov ostane prázdny, aby sa prekladal podľa jazyka.
      const nezmeneny = meno === nazovZosita(upravovany, txt())
      await skus(() => kam.uprav(upravovany.id, { farba, ...(nezmeneny ? {} : { nazov: meno }) }))
    } else {
      const novy = await skus(() => kam.pridaj({ nazov: meno, farba, poradie }))
      if (novy) hotovo?.(novy.id)
    }
  }

  async function zmaz() {
    const kam = zbierka()
    if (!zosit || !kam) return
    const { id } = zosit
    zavri()
    const vratitelne = await skus(() => kam.zmaz(id))
    if (!vratitelne) return
    hotovo?.(undefined)
    oznamSoSpat(txt().poznamky.zositZmazany, vratitelne)
  }
</script>

<Okno nadpis={zosit ? txt().poznamky.upravitZosit : txt().poznamky.novyZosit} {zavri}>
  <form onsubmit={uloz}>
    <label>
      <span class="popis-pola">{txt().spolocne.nazov}</span>
      <input class="pole" bind:this={pole} bind:value={nazov} placeholder={txt().poznamky.zositPriklad} maxlength="60" autocomplete="off" />
    </label>
    <VyberFarby {farba} zmena={(f) => (farba = f)} />
    <div class="tlacidla">
      <button class="tl hlavne" disabled={!nazov.trim()}>{txt().spolocne.ulozit}</button>
      {#if zosit}<button type="button" class="tl tiche" onclick={zmaz}>{txt().poznamky.zmazatZosit}</button>{/if}
    </div>
  </form>
</Okno>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-5);
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: var(--m-2);
  }
</style>
