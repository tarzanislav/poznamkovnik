<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Záchranný kód: ukázať, vytlačiť, uložiť. Nič nevynucuje, len poradí. -->
<script lang="ts">
  import { jadro, skus } from '../../lib/app.svelte'
  import Prenos from '../../lib/Prenos.svelte'
  import { datum } from '../../lib/cas'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { oznam, oznamChybu } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import { platforma } from '../../platforma'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'

  let { zavri }: { zavri: () => void } = $props()

  const odlozeny = sleduj(() => jadro().ucet.kodJeOdlozeny)
  let kod = $state('')
  $effect(() => {
    void skus(() => jadro().ucet.zachrannyKod()).then((k) => k && (kod = k))
  })
  const skupiny = $derived(kod.split('-'))

  async function uloz() {
    const subor = new Blob([txt().rodina.kodDokument(kod, datum(Date.now(), txt()))], { type: 'text/plain;charset=utf-8' })
    const v = await platforma.ulozSubor(txt().rodina.kodSubor, subor)
    if (v === 'nejde') oznamChybu()
  }
  async function kopiruj() {
    if ((await platforma.skopiruj(kod)) === 'hotovo') oznam(txt().spolocne.skopirovane)
    else oznamChybu()
  }
  async function mamHo() {
    zavri()
    await skus(() => jadro().ucet.potvrdOdlozenieKodu())
  }
</script>

<Okno nadpis={txt().rodina.kodNadpis} {zavri}>
  <div class="obsah">
    <p>{txt().rodina.kodText}</p>
    <div class="kod" aria-label={txt().rodina.kodNadpis}>
      {#each skupiny as s, i (i)}<span class="cisla">{s}</span>{/each}
    </div>
    <p class="pozor"><Ikona meno="pozor" velkost={22} /><span>{txt().rodina.kodPozor} {txt().rodina.kodKam}</span></p>
    <div class="tlacidla">
      <button class="tl" disabled={!kod} onclick={() => platforma.vytlac()}><Ikona meno="tlacit" velkost={22} />{txt().rodina.kodVytlacit}</button>
      <button class="tl" disabled={!kod} onclick={uloz}><Ikona meno="ulozit" velkost={22} />{txt().rodina.kodUlozit}</button>
      <button class="tl" disabled={!kod} onclick={kopiruj}><Ikona meno="poznamky" velkost={22} />{txt().rodina.kodSkopirovat}</button>
    </div>
    {#if odlozeny.hodnota === false}<button class="tl hlavne siroke" disabled={!kod} onclick={mamHo}>{txt().rodina.kodOdlozilSom}</button>{/if}
  </div>
</Okno>

<!-- Tlačí sa len tento list, nie celá aplikácia. -->
<Prenos>
  <pre class="na-tlac" aria-hidden="true">{kod ? txt().rodina.kodDokument(kod, datum(Date.now(), txt())) : ''}</pre>
</Prenos>

<style>
  .obsah {
    display: grid;
    gap: var(--m-4);
  }
  .kod {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px 4px;
    padding: var(--m-4) var(--m-2);
    border-radius: 12px;
    background: var(--papier-2);
    font-size: 1.32rem;
    font-weight: 640;
    letter-spacing: 0.05em;
    text-align: center;
    user-select: all;
    -webkit-user-select: all;
  }
  .pozor {
    display: flex;
    gap: 10px;
    padding: 12px 14px;
    border-radius: 10px;
    background: var(--papier-2);
    font-size: var(--p-2);
    line-height: 1.45;
  }
  .pozor :global(svg) {
    color: var(--text);
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .na-tlac {
    display: none;
  }
  @media print {
    :global(#app),
    :global(dialog) {
      display: none !important;
    }
    .na-tlac {
      display: block;
      padding: 20mm;
      font: 14pt/1.7 var(--pismo);
      white-space: pre-wrap;
    }
  }
</style>
