<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pasians: sedem stĺpcov a štyri ciele; stôl, karty a pohyb má spoločné s Pavúkom a Voľnými poľami. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import Stol from '../karty/Stol.svelte'
  import { PASIANS } from './logika'

  let { stol }: Pick<ComponentProps<typeof Stol>, 'stol'> = $props()
</script>

<Stol {stol} pravidla={PASIANS} />
