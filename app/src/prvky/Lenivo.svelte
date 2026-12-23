<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Komponent, ktorý sa načíta až vtedy, keď ho treba. Keď sa to nepodarí, povie to oznam a obrazovka beží ďalej. -->
<script lang="ts" generics="T extends { zavri: () => void }">
  import { type Component, untrack } from 'svelte'
  import { skus } from '../lib/app.svelte'

  let { nacitaj, vlastnosti }: { nacitaj: () => Promise<Component<T>>; vlastnosti: T } = $props()

  let Obsah = $state.raw<Component<T>>()
  $effect(() => {
    void untrack(() => skus(nacitaj)).then((o) => (o ? (Obsah = o) : vlastnosti.zavri()))
  })
</script>

{#if Obsah}<Obsah {...vlastnosti} />{/if}
