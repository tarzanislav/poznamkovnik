<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kam poznámka patrí: jeden zošit a ľubovoľné štítky. Zmena platí hneď, netreba nič potvrdzovať. -->
<script lang="ts">
  import type { Poznamka, Poznamky, Stitok, Zosit } from '@poznamkovnik/jadro'
  import { skus } from '../../lib/app.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import { najdiPodlaMena, nazovZosita } from './logika'

  let {
    poznamka,
    kde,
    zosity,
    stitky,
    zavri,
  }: { poznamka: Poznamka; kde: Poznamky; zosity: readonly Zosit[]; stitky: readonly Stitok[]; zavri: () => void } = $props()

  let novy = $state('')
  const meno = $props.id()

  const nastavZosit = (id: string | null) => skus(() => kde.uprav(poznamka.id, { zosit: id }))
  const nastavStitky = (ids: readonly string[]) => skus(() => kde.uprav(poznamka.id, { stitky: ids }))

  async function pridaj(e: SubmitEvent) {
    e.preventDefault()
    const nazov = novy.trim()
    if (!nazov) return
    novy = ''
    const s = najdiPodlaMena(stitky, nazov) ?? (await skus(() => kde.stitky.pridaj({ nazov })))
    if (s && !poznamka.stitky.includes(s.id)) await nastavStitky([...poznamka.stitky, s.id])
  }
</script>

<Okno nadpis={txt().poznamky.zositMenu} {zavri}>
  <fieldset>
    <legend class="len-citacka">{txt().poznamky.zositMenu}</legend>
    <label><input type="radio" name={meno} checked={!poznamka.zosit} onchange={() => nastavZosit(null)} /><span>{txt().poznamky.bezZosita}</span></label>
    {#each zosity as z (z.id)}
      <label><input type="radio" name={meno} checked={poznamka.zosit === z.id} onchange={() => nastavZosit(z.id)} /><span>{nazovZosita(z, txt())}</span></label>
    {/each}
  </fieldset>

  <h3>{txt().poznamky.stitky}</h3>
  {#if stitky.length > 0}
    <fieldset>
      <legend class="len-citacka">{txt().poznamky.stitky}</legend>
      {#each stitky as s (s.id)}
        {@const ma = poznamka.stitky.includes(s.id)}
        <label>
          <input type="checkbox" checked={ma} onchange={() => nastavStitky(ma ? poznamka.stitky.filter((x) => x !== s.id) : [...poznamka.stitky, s.id])} />
          <span>{s.nazov}</span>
        </label>
      {/each}
    </fieldset>
  {/if}
  <form onsubmit={pridaj}>
    <input class="pole" bind:value={novy} placeholder={txt().poznamky.stitokPriklad} aria-label={txt().poznamky.novyStitok} maxlength="40" autocomplete="off" />
    <button class="tl" disabled={!novy.trim()}><Ikona meno="plus" velkost={20} />{txt().spolocne.pridat}</button>
  </form>
</Okno>

<style>
  fieldset {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
    padding: 0;
    border: 0;
  }
  label {
    position: relative;
    display: inline-flex;
    align-items: center;
    min-height: var(--dotyk);
    padding: 0 16px;
    border: 1.5px solid var(--obrys);
    border-radius: 999px;
    color: var(--text-2);
    font-weight: 600;
    cursor: pointer;
  }
  input:not(.pole) {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  label:has(:checked) {
    border-color: var(--pero);
    background: var(--pero);
    color: var(--na-pere);
  }
  label:has(:focus-visible) {
    outline: 3px solid var(--pero);
    outline-offset: 2px;
  }
  h3 {
    margin: var(--m-5) 0 var(--m-2);
  }
  form {
    display: flex;
    gap: 8px;
    margin-top: var(--m-3);
  }
  .pole {
    flex: 1;
    min-width: 0;
  }
  .tl {
    flex: none;
  }
</style>
