<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Políčko na množstvo: kusy, alebo kilogramy s desatinnou čiarkou. Von ide vždy celé číslo (kusy alebo gramy). -->
<script lang="ts">
  import { untrack } from 'svelte'

  let { hodnota = $bindable(), vaha = false, popis }: { hodnota: number | undefined; vaha?: boolean; popis: string } = $props()

  let text = $state(untrack(() => (hodnota === undefined ? '' : vaha ? String(hodnota / 1000).replace('.', ',') : String(hodnota))))
  function precitaj(): void {
    const n = Number(text.trim().replace(',', '.'))
    hodnota = text.trim() === '' || !Number.isFinite(n) || n < 0 ? undefined : vaha ? Math.round(n * 1000) : Math.round(n)
  }
</script>

<span><input class="pk-pole" inputmode={vaha ? 'decimal' : 'numeric'} aria-label={popis} bind:value={text} oninput={precitaj} /> {vaha ? 'kg' : 'ks'}</span>

<style>
  span {
    white-space: nowrap;
  }
</style>
