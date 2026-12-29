<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zostava bez podpisového kľúča sa neobnovuje sama a novšiu verziu zistiť nevie; povie to a ukáže, kde ju nájsť (0015). -->
<script lang="ts">
  import { vzhlad } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { cestaStranky } from '../../texty/jazyky'
  import { wtxt } from './texty.svelte'
</script>

<a class="riadok" href={__STRANKA__ + cestaStranky(vzhlad.teraz.jazyk)} target="_blank" rel="noopener noreferrer">
  <Ikona meno="obnovit" />
  <span class="obsah"><b>{wtxt().verzia.nadpis}</b><span class="male tlmene">{wtxt().verzia.text}</span></span>
</a>

<style>
  .riadok {
    color: inherit;
    text-decoration: none;
  }
  .riadok :global(> svg) {
    color: var(--text-2);
  }
  .riadok:hover {
    background: var(--papier-2);
  }
  .obsah {
    flex-direction: column;
    gap: 0;
    align-items: flex-start;
    justify-content: center;
  }
  b {
    font-weight: 590;
  }
</style>
