<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Rýchly zápis: najprv píš, až potom povedz, kam to patrí. Kto okno len zavrie, má z textu poznámku. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { jadro, otvorenyZosit, skus } from '../lib/app.svelte'
  import { chod } from '../lib/cesta.svelte'
  import { sledujListu } from '../lib/lista.svelte'
  import { KLUC_ZAPISU as KLUC } from '../lib/prvy-zapis'
  import { strazRozpisane } from '../lib/rozpisane'
  import { oznam, oznamSoSpat } from '../lib/toasty.svelte'
  import { txt, vzhlad } from '../lib/vzhlad.svelte'
  import { zRychlehoZapisu } from '../moduly/poznamky/logika'
  import Ikona from '../prvky/Ikona.svelte'
  import Lenivo from '../prvky/Lenivo.svelte'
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
    if (text.trim() && (await doPoznamok())) return
    // Uložiť sa nedalo (napr. plné zariadenie): text ostane rozpísaný v tomto okne.
    void uloz().catch(() => {})
    zavri()
  }

  /** Druhé rýchle ťuknutie nesmie uložiť to isté znova. */
  let uklada = false
  async function raz(praca: () => Promise<boolean>): Promise<boolean> {
    if (uklada) return true
    uklada = true
    return praca().finally(() => (uklada = false))
  }

  const doPoznamok = () => raz(async () => {
    const kam = jadro().sukromny ?? jadro().rodina.priestor.hodnota()
    const p = await skus(() => kam!.poznamky.vytvor({ ...zRychlehoZapisu(text), zosit: otvorenyZosit.id, zdroj: zdielane ? 'zdielanie' : 'rucne' }))
    if (!p) return false
    await skonci()
    oznam(txt().zapis.ulozene, { akcia: { text: txt().zapis.otvorit, spusti: () => chod('poznamky', p.id) }, ms: 6000 })
    return true
  })

  // Slovník vecí patrí k nákupom; zápis ho potrebuje až tu.
  const nakupy = Promise.all([import('../moduly/nakupy/logika'), import('../moduly/nakupy/pridanie')])
  nakupy.catch(() => {})

  // Je v texte deň alebo čas? Pravidlá sa načítajú až s týmto oknom.
  const lista = sledujListu()
  let rozpoznaj = $state.raw<typeof import('../moduly/pripomienky/rozpoznaj').rozpoznaj>()
  void import('../moduly/pripomienky/rozpoznaj').then((m) => (rozpoznaj = m.rozpoznaj)).catch(() => {})
  /** Riadok, v ktorom je povedané kedy; len vtedy sa ponúkne pripomienka. */
  const sCasom = $derived.by(() => {
    if (!rozpoznaj || !lista.zapnuty('pripomienky')) return undefined
    const najdi = rozpoznaj
    return text.split('\n').slice(0, 20).find((r) => {
      const v = najdi(r.slice(0, 300), vzhlad.teraz.jazyk, new Date())
      return v.datum.length > 0 || v.cas.length > 0 || v.opakovanie.length > 0
    })
  })
  let pripomina = $state<string>()
  /** Jediný riadok hovorí už pripomienka; dlhší text by sa stratil, preto ostane aj ako poznámka. */
  const pripomenute = () => void (text.trim().includes('\n') ? doPoznamok() : skonci())

  const doNakupu = () => raz(async () => {
    const casti = await skus(() => nakupy)
    if (!casti) return false
    const [{ rozober }, { predvolenyZoznam, pridajNaZoznam }] = casti
    const kam = predvolenyZoznam()
    const nove = rozober(text, vzhlad.teraz.jazyk)
    if (!kam || nove.length === 0) return false
    const v = await skus(() => pridajNaZoznam(kam.priestor, kam.zoznam, nove, 'zachytenie'))
    if (!v) return false
    await skonci()
    if (v.pridane === 0 && v.uzBoli[0]) oznam(txt().nakupy.uzJe(v.uzBoli[0]))
    else oznamSoSpat(txt().nakupy.pridane(v.pridane), v, 'pridane')
    return true
  })
</script>

<Okno nadpis={txt().zapis.nadpis} zavri={odloz}>
  <textarea
    class="pole"
    rows="5"
    bind:this={pole}
    bind:value={text}
    placeholder={txt().zapis.pole}
    aria-label={txt().zapis.pole}
    onkeydown={(e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && text.trim()) void doPoznamok()
    }}></textarea>
  <div class="kam">
    <button class="tl hlavne" disabled={!text.trim()} onclick={doPoznamok}><Ikona meno="poznamky" velkost={22} />{txt().zapis.doPoznamok}</button>
    {#if sCasom}<button class="tl" onclick={() => (pripomina = sCasom)}><Ikona meno="pripomienky" velkost={22} />{txt().zapis.pripomenut}</button>{/if}
    {#if lista.zapnuty('nakupy')}<button class="tl" disabled={!text.trim()} onclick={doNakupu}><Ikona meno="nakupy" velkost={22} />{txt().zapis.doNakupu}</button>{/if}
  </div>
</Okno>
{#if pripomina !== undefined}
  <Lenivo nacitaj={() => import('../moduly/pripomienky/nacitaj').then((m) => m.nacitajNovu())} vlastnosti={{ text: pripomina, zavri: () => (pripomina = undefined), ulozena: pripomenute }} />
{/if}

<style>
  textarea {
    display: block;
    min-height: 132px;
    line-height: 1.5;
    resize: vertical;
  }
  .kam {
    display: grid;
    grid-template-columns: 1fr;
    gap: 8px;
    margin-top: var(--m-3);
  }
  .tl {
    min-height: 52px;
  }
  @media (min-width: 560px) {
    .kam {
      grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
    }
    .tl {
      padding: 8px 10px;
      font-size: var(--p-2);
    }
  }
</style>
