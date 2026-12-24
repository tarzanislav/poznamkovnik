<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Rýchly zápis: najprv píš, až potom povedz, kam to patrí. Kto okno len zavrie, má z textu poznámku. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { jadro, otvorenyZosit, skus } from '../lib/app.svelte'
  import { chod } from '../lib/cesta.svelte'
  import { KLUC_ZAPISU as KLUC } from '../lib/prvy-zapis'
  import { rastie } from '../lib/rastie'
  import { strazRozpisane } from '../lib/rozpisane'
  import { oznamSoSpat } from '../lib/toasty.svelte'
  import { txt } from '../lib/vzhlad.svelte'
  import { zRychlehoZapisu } from '../moduly/poznamky/logika'
  import Okno from '../prvky/Okno.svelte'

  let { zavri, zdielane = '' }: { zavri: () => void; zdielane?: string } = $props()

  let text = $state('')
  let nacitane = $state(false)
  let pole: HTMLTextAreaElement
  const pridaj = (...casti: string[]) => (text = casti.filter(Boolean).join('\n'))
  const rozpisane = jadro().nastavenia.zariadenie(KLUC, '').pripravene().then((t) => {
    pridaj(t, text)
    nacitane = true
  })
  // Kým sa rozpísané neprečíta, nič sa nezapisuje: prázdne pole by ho prepísalo.
  const uloz = () => rozpisane.then(() => jadro().nastavenia.nastavZariadenie(KLUC, text))

  $effect(() => {
    pole.focus()
    return strazRozpisane(uloz)
  })
  // Zdieľaný text môže prísť aj vtedy, keď je okno už otvorené a niečo v ňom je.
  $effect(() => {
    if (nacitane && zdielane) pridaj(untrack(() => text), zdielane)
  })
  $effect(() => {
    void text
    const casovac = setTimeout(() => void uloz().catch(() => {}), 400)
    return () => clearTimeout(casovac)
  })

  async function skonci() {
    text = ''
    zavri()
    await uloz().catch(() => {})
  }
  /** Krížik, ťuknutie vedľa aj Späť: napísané sa nesmie potichu schovať, človek by ho hľadal medzi poznámkami. */
  async function odloz() {
    if (text.trim() && (await doPoznamok()) !== false) return
    // Uložiť sa nedalo (napr. plné zariadenie): text ostane rozpísaný v tomto okne.
    void uloz().catch(() => {})
    zavri()
  }

  /** Druhé rýchle ťuknutie nesmie uložiť to isté znova; vráti `undefined`. */
  let uklada = false
  async function raz(praca: () => Promise<boolean>): Promise<boolean | undefined> {
    if (uklada) return undefined
    uklada = true
    return praca().finally(() => (uklada = false))
  }

  const doPoznamok = () => raz(async () => {
    const kam = (jadro().sukromny ?? jadro().rodina.priestor.hodnota())!.poznamky
    const p = await skus(() => kam.vytvor({ ...zRychlehoZapisu(text), zosit: otvorenyZosit.id, zdroj: zdielane ? 'zdielanie' : 'rucne' }))
    if (!p) return false
    await skonci()
    oznamSoSpat(txt().zapis.ulozene, { vrat: async () => void (await kam.zmaz(p.id)) }, 'pridane', undefined, () => chod('poznamky', p.id))
    return true
  })

  // Rozoznávania a ostatné ciele sa načítajú až s týmto oknom. Kým nie sú, alebo keď sa to nepodarí, dá sa uložiť poznámka.
  let Ciele = $state.raw<typeof import('./Ciele.svelte').default>()
  void import('./nacitaj').then((m) => m.nacitajCiele()).then((c) => (Ciele = c), () => {})
  let ciele = $state<{ odosli: () => Promise<void> }>()
  const odosli = () => void (ciele ? ciele.odosli() : doPoznamok())
</script>

<Okno nadpis={txt().zapis.nadpis} zavri={odloz}>
  <textarea
    class="pole"
    rows="3"
    use:rastie={text}
    bind:this={pole}
    bind:value={text}
    placeholder={txt().zapis.pole}
    aria-label={txt().zapis.pole}
    onkeydown={(e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && text.trim()) odosli()
    }}></textarea>
  {#if Ciele}
    <Ciele bind:this={ciele} {text} pole={() => pole} {doPoznamok} uloz={raz} hotovo={() => void skonci()} />
  {:else}
    <button class="tl hlavne siroke" disabled={!text.trim()} onclick={odosli}>{txt().zapis.doPoznamok}</button>
  {/if}
</Okno>

<style>
  textarea {
    display: block;
    field-sizing: content;
    min-height: 96px;
    max-height: 34dvh;
    line-height: 1.5;
    resize: none;
  }
  /* Miesto na tlačidlo s mikrofónom v rohu poľa. */
  textarea:has(+ :global(.ciele .mikrofon button)) {
    padding-right: 52px;
  }
  .tl {
    min-height: 52px;
    margin-top: var(--m-3);
  }
</style>
