<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Odpočet pri kroku, ktorý trvá (chladenie, tlak na ranu, odvápnenie). Ráta podľa hodín, preto sa pri zhasnutí nepomýli. -->
<script module lang="ts">
  /** Kedy sa spustené odpočty skončia. Ostanú, aj keď sa človek pozrie na ďalší krok a vráti sa. */
  const spustene = new Map<string, number>()
</script>

<script lang="ts">
  import { untrack } from 'svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { casom } from '../zaznam'
  import { htxt } from '../texty.svelte'
  import { pripravZvuky, zahrajSilno } from '../zvuky.svelte'

  let { minut, id }: { minut: number; /** Ktorý krok odmeriava. */ id: string } = $props()
  let koniec = $state(untrack(() => spustene.get(id) ?? 0))
  let teraz = $state(Date.now())
  const ostava = $derived(Math.max(0, Math.ceil((koniec - teraz) / 1000)))

  function zacni() {
    pripravZvuky()
    teraz = Date.now()
    koniec = teraz + minut * 60_000
    spustene.set(id, koniec)
  }
  function zrus() {
    koniec = 0
    spustene.delete(id)
  }
  $effect(() => {
    if (!koniec) return
    const h = setInterval(() => {
      teraz = Date.now()
      if (teraz < koniec) return
      clearInterval(h)
      spustene.delete(id)
      zahrajSilno('vyhra', [200, 120, 200, 120, 400])
    }, 250)
    return () => clearInterval(h)
  })
</script>

{#if koniec}
  <button type="button" class="tl siroke bezi" onclick={zrus}><IkonaHry meno="hodiny" /><b class="cisla" role="timer">{ostava > 0 ? casom(ostava) : htxt().kroky.ubehlo}</b><span class="male">{htxt().kroky.zrusit}</span></button>
{:else}
  <button type="button" class="tl siroke" onclick={zacni}><IkonaHry meno="hodiny" />{htxt().kroky.odmerat(minut)}</button>
{/if}

<style>
  b {
    flex: 1;
    font-size: 1.5rem;
  }
</style>
