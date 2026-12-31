<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pochvala na spoločnú nástenku: komu, obrázok a pár slov. Žiadne body ani poradie. To isté okno mení starú. -->
<script lang="ts">
  import type { Clen, Karticka, Priestor } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import { skus } from '../../lib/app.svelte'
  import { denSuboru } from '../../lib/cas'
  import { nazovDlazdice } from '../../lib/dlazdice'
  import { DNI_POCHVALY, obrazokPochvaly, type ObrazokPochvaly, POCHVALY, SYMBOLY_POCHVAL } from '../../lib/pochvaly'
  import { oznamSoSpat } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import MriezkaObrazkov from '../../prvky/MriezkaObrazkov.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Znak from '../../prvky/Znak.svelte'
  import { inaFarba } from './logika'
  import { natxt } from './texty.svelte'
  import { pridajKarticku } from './ukony'

  let { priestor, nastenka, ludia, karticka, zavri }: { priestor: Priestor; nastenka: string; /** Koho sa dá pochváliť; prázdne na mojej, kde ostala po odchode z rodiny. */ ludia: readonly Clen[]; /** Chýba pri novej. */ karticka?: Karticka | undefined; zavri: () => void } = $props()

  const stara = untrack(() => karticka)
  let komu = $state(untrack(() => stara?.komu ?? (ludia.length === 1 ? ludia[0]!.id : undefined)))
  let obrazok = $state<string | undefined>(stara ? stara.pochvala : 'dakujem')
  let slova = $state(stara?.text ?? '')
  const skupina = $props.id()

  async function uloz(e: Event) {
    e.preventDefault()
    if (!komu) return
    const clen = ludia.find((c) => c.id === komu)
    const id = obrazok ?? 'dakujem'
    const text = slova.trim()
    zavri()
    // Názov a symbol sú pre verziu, ktorá pochvaly nepozná: ukáže ich ako oznam.
    const co = { komu, pochvala: id, ...(clen ? { nazov: nazovDlazdice(natxt().pochvala.pre(clen.meno)) } : {}), ...(id in SYMBOLY_POCHVAL ? { symbol: SYMBOLY_POCHVAL[id as ObrazokPochvaly] } : {}) }
    if (stara) return void (await skus(() => priestor.nastenky.karticky.uprav(stara.id, { ...co, text: text || null } as never)))
    const posledny = new Date()
    posledny.setDate(posledny.getDate() + DNI_POCHVALY - 1)
    await pridajKarticku(priestor, nastenka, { druh: 'pochvala', nazov: natxt().pochvala.nadpis, ...co, ...(text ? { text } : {}), farba: inaFarba(undefined), do: denSuboru(posledny) })
  }
  async function odober() {
    const { id } = stara!
    zavri()
    const spat = await skus(() => priestor.nastenky.karticky.zmaz(id))
    if (spat) oznamSoSpat(natxt().odobrata, spat, 'zmazane')
  }
</script>

{#snippet kresba(id: ObrazokPochvaly)}<img src={obrazokPochvaly(id)} alt="" loading="lazy" decoding="async" draggable="false" />{/snippet}

<Okno nadpis={natxt().pochvala.nadpis} {zavri}>
  <form onsubmit={uloz}>
    {#if ludia.length > 0}
      <fieldset>
        <legend class="popis-pola">{natxt().pochvala.komu}</legend>
        <div class="vedla">
          {#each ludia as c (c.id)}
            <label class="clovek"><input type="radio" name={skupina} checked={komu === c.id} onchange={() => (komu = c.id)} /><Znak meno={c.meno} farba={c.farba} zviera={c.zviera} velkost={28} /><span>{c.meno}</span></label>
          {/each}
        </div>
      </fieldset>
    {/if}
    <MriezkaObrazkov popis={natxt().pochvala.obrazok} moznosti={POCHVALY.map((id) => ({ id, text: natxt().pochvala.obrazky[id] }))} hodnota={obrazok} zmena={(id) => (obrazok = id)} obrazok={kresba} />
    <div class="slova">
      <label><span class="popis-pola">{natxt().pochvala.slova}</span><input class="pole" bind:value={slova} maxlength="140" autocomplete="off" /></label>
      <div class="vedla">
        {#each natxt().pochvala.vety as veta (veta)}<button class="tl veta" type="button" aria-pressed={slova === veta} onclick={() => (slova = slova === veta ? '' : veta)}>{veta}</button>{/each}
      </div>
    </div>
    <div class="koniec">
      {#if !stara}<p class="male tlmene">{natxt().pochvala.potrva}</p>{/if}
      <button class="tl hlavne siroke" disabled={!komu}>{txt().spolocne.ulozit}</button>
      {#if stara}<button class="tl siroke" type="button" onclick={() => void odober()}><Ikona meno="kos" velkost={20} />{natxt().odobrat}</button>{/if}
    </div>
  </form>
</Okno>

<style>
  form,
  .slova,
  .koniec {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  .slova,
  .koniec {
    gap: 10px;
  }
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  p {
    margin: 0;
  }
  .vedla {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .veta {
    max-width: 100%;
    font-weight: 550;
  }
  .veta[aria-pressed='true'] {
    background: var(--pero-jemne);
  }
  .clovek {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    max-width: 100%;
    min-height: 48px;
    padding: 4px 14px 4px 10px;
    border: 2px solid transparent;
    border-radius: var(--r-ovladac);
    background: var(--stlacene);
    font-weight: 550;
    cursor: pointer;
  }
  .clovek:has(:checked) {
    border-color: var(--pero);
    background: none;
  }
  .clovek:has(:focus-visible) {
    outline: 3px solid var(--pero);
    outline-offset: 2px;
  }
  .clovek span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .clovek input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
</style>
