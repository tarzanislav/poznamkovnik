<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Rýchly zápis: najprv píš, až potom povedz, kam to patrí. Kto okno len zavrie, má z textu poznámku.
     Čo príde zvonku (zdieľanie, schránka, fotka), to isté okno ukáže ako „Kam to dáme?“ s dlaždicami (0025). -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { jadro, otvorenyZosit, skus } from '../lib/app.svelte'
  import { chod } from '../lib/cesta.svelte'
  import { prijate } from '../lib/prijate.svelte'
  import { KLUC_ZAPISU as KLUC } from '../lib/prvy-zapis'
  import { rastie } from '../lib/rastie'
  import { strazRozpisane } from '../lib/rozpisane'
  import { oznamSoSpat } from '../lib/toasty.svelte'
  import { txt } from '../lib/vzhlad.svelte'
  import { zRychlehoZapisu } from '../moduly/poznamky/logika'
  import Okno from '../prvky/Okno.svelte'

  let { pise, pis, zavri }: { /** Okno si človek otvoril na písanie; inak je tu len kvôli tomu, čo prišlo zvonku. */ pise: boolean; pis: () => void; zavri: () => void } = $props()
  const zvonku = $derived(prijate.teraz)

  let text = $state('')
  let pole = $state<HTMLTextAreaElement>()
  let zdielane = false
  const pridaj = (...casti: string[]) => (text = casti.filter(Boolean).join('\n'))
  const rozpisane = jadro().nastavenia.zariadenie(KLUC, '').pripravene().then((t) => {
    pridaj(t, text)
  })
  // Kým sa rozpísané neprečíta, nič sa nezapisuje: prázdne pole by ho prepísalo.
  const uloz = () => rozpisane.then(() => jadro().nastavenia.nastavZariadenie(KLUC, text))

  $effect(() => pole?.focus())
  $effect(() => strazRozpisane(uloz))
  /** Vec zvonku je na svojom mieste. Okno ostane, len keď je v ňom ešte niečo rozpísané. */
  function vybavene() {
    prijate.dalsie()
    if (pise && !text.trim() && !prijate.teraz) zavri()
  }
  /** Text zvonku chce človek najprv upraviť: pribudne k tomu, čo je rozpísané. */
  function doPola(co: string) {
    void rozpisane.catch(() => {}).then(() => pridaj(untrack(() => text), co))
    zdielane = true
    pis()
    prijate.dalsie()
  }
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
    if (zvonku) return kam ? kam.zahod() : vybavene()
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
    oznamSoSpat(txt().zapis.ulozene, { vrat: async () => void (await kam.zmaz(p.id)) }, 'pridane', p.id, () => chod('poznamky', p.id))
    return true
  })

  // Rozoznávania a ostatné ciele sa načítajú až s týmto oknom. Kým nie sú, alebo keď sa to nepodarí, dá sa uložiť poznámka.
  let Ciele = $state.raw<typeof import('./Ciele.svelte').default>()
  void import('./nacitaj').then((m) => m.nacitajCiele()).then((c) => (Ciele = c), () => {})
  let ciele = $state<{ odosli: () => Promise<void> }>()
  const odosli = () => void (ciele ? ciele.odosli() : doPoznamok())

  let Kam = $state.raw<typeof import('./pridat/Kam.svelte').default>()
  let kam = $state<{ zahod: () => void }>()
  $effect(() => {
    // Keby sa výber nestiahol, text sa dá uložiť aspoň ako poznámka.
    if (zvonku && !Kam) void import('./nacitaj').then((m) => m.nacitajKam()).then((k) => (Kam = k), () => doPola(zvonku.text))
  })
</script>

<Okno nadpis={zvonku ? txt().zapis.kam : txt().zapis.nadpis} zavri={odloz}>
  {#if zvonku}
    {#key zvonku}{#if Kam}<Kam bind:this={kam} co={zvonku} hotovo={vybavene} pis={doPola} />{:else}<p class="tlmene">{txt().spolocne.nacitavaSa}…</p>{/if}{/key}
  {:else}
  <textarea
    class="pole"
    data-prijima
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
