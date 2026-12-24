<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Úplné znenia licencií; súbor licencie.txt skladá zostavenie z použitých balíkov. -->
<script lang="ts">
  import { txt } from '../../lib/vzhlad.svelte'
  import { platforma } from '../../platforma'
  import Okno from '../../prvky/Okno.svelte'

  let { zavri }: { zavri: () => void } = $props()
  const nacitaj = async (subor: string) => {
    const o = await fetch(subor)
    if (!o.ok) throw new Error(String(o.status))
    return o.text()
  }
  // Súčasti, ktoré má navyše len aplikácia pre Android alebo Windows, sú vo vlastnom súbore; web ho nemá.
  const text = Promise.all([nacitaj('/licencie.txt'), ...(platforma.platforma === 'web' ? [] : [nacitaj(`/licencie-${platforma.platforma}.txt`)])]).then((t) => t.join('\n\n'))
</script>

<Okno nadpis={txt().nastavenia.licencie} siroke {zavri}>
  <p>{txt().nastavenia.licencieText}</p>
  {#await text}
    <p class="tlmene">{txt().spolocne.nacitavaSa}…</p>
  {:then t}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <pre tabindex="0">{t}</pre>
  {:catch}
    <p role="alert">{txt().spolocne.nepodariloSa}</p>
  {/await}
</Okno>

<style>
  pre {
    margin: var(--m-4) 0 0;
    font: 400 var(--p-1) / 1.5 var(--pismo);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
