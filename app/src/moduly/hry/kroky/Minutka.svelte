<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Odpočet pri kroku, ktorý trvá (chladenie, tlak na ranu, odvápnenie). Ráta podľa hodín, preto sa pri zhasnutí nepomýli. -->
<script lang="ts">
  import IkonaHry from '../IkonaHry.svelte'
  import { casom } from '../zaznam'
  import { htxt } from '../texty.svelte'
  import { pripravZvuky, zahrajSilno } from '../zvuky.svelte'

  let { minut }: { minut: number } = $props()
  let koniec = $state(0)
  let teraz = $state(0)
  const ostava = $derived(Math.max(0, Math.ceil((koniec - teraz) / 1000)))

  function zacni() {
    pripravZvuky()
    teraz = Date.now()
    koniec = teraz + minut * 60_000
  }
  $effect(() => {
    if (!koniec) return
    const h = setInterval(() => {
      teraz = Date.now()
      if (teraz < koniec) return
      clearInterval(h)
      zahrajSilno('vyhra', [200, 120, 200, 120, 400])
    }, 250)
    return () => clearInterval(h)
  })
</script>

{#if koniec}
  <button type="button" class="tl siroke bezi" onclick={() => (koniec = 0)}><IkonaHry meno="hodiny" /><b class="cisla" role="timer">{ostava > 0 ? casom(ostava) : htxt().kroky.ubehlo}</b><span class="male">{htxt().kroky.zrusit}</span></button>
{:else}
  <button type="button" class="tl siroke" onclick={zacni}><IkonaHry meno="hodiny" />{htxt().kroky.odmerat(minut)}</button>
{/if}

<style>
  b {
    flex: 1;
    font-size: 1.5rem;
  }
</style>
