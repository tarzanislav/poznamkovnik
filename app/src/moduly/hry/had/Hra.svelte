<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import type { Stol } from '../rozhranie'
  let { stol }: { stol: Stol<{ n: number }> } = $props()
</script>
<button class="tl" onclick={() => stol.koniec({ vyhra: true, hodnota: 12 })}>{stol.sekund} {stol.bezi}</button>
