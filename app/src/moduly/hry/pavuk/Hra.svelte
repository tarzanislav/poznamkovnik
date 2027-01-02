<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pavúk: desať stĺpcov, dva balíčky. Stôl, karty a pohyb má spoločné s Pasiansom. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import Stol from '../karty/Stol.svelte'
  import { PAVUK } from './logika'

  let { stol }: Pick<ComponentProps<typeof Stol>, 'stol'> = $props()
</script>

<Stol {stol} pravidla={PAVUK} />
