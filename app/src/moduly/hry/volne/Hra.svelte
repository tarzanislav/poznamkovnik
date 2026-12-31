<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Voľné polia: všetky karty lícom hore. Stôl, karty a pohyb má spoločné s Pasiansom. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import Stol from '../karty/Stol.svelte'
  import { VOLNE_POLIA } from './logika'

  let { stol }: Pick<ComponentProps<typeof Stol>, 'stol'> = $props()
</script>

<Stol {stol} pravidla={VOLNE_POLIA} />
