<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Vykreslí obsah priamo do tela stránky, mimo #app (na tlač). -->
<script lang="ts">
  import type { Snippet } from 'svelte'

  let { children }: { children: Snippet } = $props()

  function presun(prvok: HTMLElement) {
    document.body.append(prvok)
    return { destroy: () => prvok.remove() }
  }
</script>

<div use:presun>{@render children()}</div>
