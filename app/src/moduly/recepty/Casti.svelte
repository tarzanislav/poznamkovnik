<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Prepínač medzi receptami a jedálničkom. -->
<script lang="ts">
  import { vymen } from '../../lib/cesta.svelte'
  import Segment from '../../prvky/Segment.svelte'
  import { rtxt } from './texty.svelte'

  let { teraz }: { teraz: 'recepty' | 'jedalnicek' } = $props()
</script>

<div>
  <Segment
    popis={rtxt().recepty}
    hodnota={teraz}
    zmena={(v) => (v === 'recepty' ? vymen('recepty') : vymen('recepty', 'jedalnicek'))}
    moznosti={[
      { id: 'recepty', text: rtxt().recepty, ikona: 'recepty' },
      { id: 'jedalnicek', text: rtxt().jedalnicek, ikona: 'kalendar' },
    ]}
  />
</div>

<style>
  div {
    margin-bottom: var(--m-3);
  }
  @media (min-width: 900px) {
    div {
      max-width: 26rem;
    }
  }
</style>
