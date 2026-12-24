<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nastavenia, ktoré patria počítaču s Windows: spúšťanie po prihlásení a skratka na rýchly zápis (0015). -->
<script lang="ts">
  import { jadro, skus } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { oznamChybu } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import { platforma, type Skratka } from '../../platforma'
  import Prepinac from '../../prvky/Prepinac.svelte'
  import { menoSkratky } from './pripoj.svelte'
  import { jePlatna, KLUC_SKRATKY, PREDVOLENA, zKlavesov } from './skratka'
  import { wtxt } from './texty.svelte'

  const { nastavenia } = jadro()
  const { windows } = platforma
  const t = $derived(wtxt().nastavenie)

  let spusta = $state<boolean>()
  const zistiSpustanie = () => windows?.spustanie().then((v) => (spusta = v), () => {})
  void zistiSpustanie()
  // Zapnúť aj vypnúť sa to dá i v Správcovi úloh; po návrate do okna má prepínač hovoriť pravdu.
  $effect(() => {
    const vratil = () => void zistiSpustanie()
    addEventListener('focus', vratil)
    return () => removeEventListener('focus', vratil)
  })
  async function prepniSpustanie(ano: boolean) {
    try {
      spusta = await windows?.spustanie(ano)
    } catch {
      oznamChybu(t.spustanieNejde)
      await zistiSpustanie()
      spusta = !ano
    }
  }

  const ulozena = sleduj(() => nastavenia.zariadenie<Skratka | null>(KLUC_SKRATKY, PREDVOLENA))
  const skratka = $derived(ulozena.hodnota === undefined ? PREDVOLENA : ulozena.hodnota)
  /** Skratka, ktorú drží iný program: uložená, alebo tá, ktorú si človek práve skúsil zvoliť. */
  let obsadena = $state.raw<Skratka>()
  let nehodiSa = $state(false)
  let caka = $state(false)
  let tlacidlo = $state<HTMLButtonElement>()

  $effect(() => {
    if (ulozena.nacitane && skratka) void windows?.skratka(skratka).then((v) => (obsadena = v === 'obsadena' ? skratka : undefined))
  })

  const uloz = (s: Skratka | null) => skus(() => nastavenia.nastavZariadenie(KLUC_SKRATKY, s))
  async function zapni(ano: boolean) {
    caka = nehodiSa = false
    obsadena = undefined
    if (!ano) await windows?.skratka(null)
    await uloz(ano ? PREDVOLENA : null)
  }

  async function klaves(e: KeyboardEvent) {
    if (!caka) return
    // Tab nesmie nikoho uväzniť.
    if (e.key === 'Tab' && !e.ctrlKey && !e.altKey) return void (caka = false)
    e.preventDefault()
    e.stopPropagation()
    if (e.key === 'Escape') return void (caka = false)
    const nova = zKlavesov(e)
    if (!nova || e.repeat) return
    nehodiSa = !jePlatna(nova)
    if (nehodiSa) return
    const v = await windows?.skratka(nova)
    obsadena = v === 'obsadena' ? nova : undefined
    if (v !== 'hotovo') return
    caka = false
    await uloz(nova)
  }
</script>

<section class="harok" aria-label={t.nadpis}>
  <h2>{t.nadpis}</h2>
  {#if spusta !== undefined}
    <Prepinac nazov={t.spustanie} popis={t.spustaniePopis} bind:zapnute={() => spusta ?? false, (v) => (spusta = v)} zmena={(ano) => void prepniSpustanie(ano)} />
  {/if}
  {#if ulozena.nacitane}
    <div class="skratka">
      <Prepinac nazov={t.skratka} popis={skratka ? t.skratkaPopis(menoSkratky(skratka)) : ''} zapnute={skratka !== null} zmena={(ano) => void zapni(ano)} />
      {#if skratka}
        <p class="male" class:chyba={obsadena || nehodiSa} role="status">{#if obsadena}{t.obsadena(menoSkratky(obsadena))}{:else if nehodiSa}{t.nehodiSa}{:else if caka}{t.stlac}{/if}</p>
        <button class="tl" bind:this={tlacidlo} aria-pressed={caka} onclick={() => ((caka = !caka), (nehodiSa = false))} onkeydown={klaves} onblur={() => (caka = false)}>{caka ? txt().spolocne.zrusit : t.zmenit}</button>
      {/if}
    </div>
  {/if}
  <p class="male tlmene">{t.priHodinach}</p>
</section>

<style>
  section,
  .skratka {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-3);
    justify-items: start;
  }
  section {
    padding: var(--m-4);
  }
  .skratka {
    gap: var(--m-2);
    width: 100%;
  }
  h2 {
    font-size: var(--p-3);
    font-weight: 620;
  }
  p:empty {
    display: none;
  }
  .chyba {
    color: var(--chyba);
  }
</style>
