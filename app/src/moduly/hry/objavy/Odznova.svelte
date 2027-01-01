<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Rozrobená úloha čaká na návrat, preto sa dá začať aj odznova. Omyl sa chvíľu dá vrátiť. -->
<script lang="ts">
  import { onDestroy } from 'svelte'
  import { oznam, zavriToast } from '../../../lib/toasty.svelte'
  import { txt } from '../../../lib/vzhlad.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { htxt } from '../texty.svelte'
  import { zahraj } from '../zvuky.svelte'

  let { zacate, zacni, vypnute = false }: {
    /** Bez začatej práce tlačidlo nevidno; Vrátiť v oznámení však ostane. */
    zacate: boolean
    /** Začne odznova a vráti, čím sa to dá vziať späť. */
    zacni: () => () => void
    vypnute?: boolean
  } = $props()
  let oznamenie: number | undefined
  function klik() {
    const spusti = zacni()
    zahraj('zamiesaj')
    oznamenie = oznam(htxt().objavy.odznovaHotovo, { ms: 7000, akcia: { text: txt().spolocne.vziatSpat, spusti } })
  }
  onDestroy(() => oznamenie !== undefined && zavriToast(oznamenie))
</script>

{#if zacate}<button type="button" class="tl odznova" disabled={vypnute} aria-label={htxt().objavy.odznova} title={htxt().objavy.odznova} onclick={klik}><IkonaHry meno="znova" /></button>{/if}

<style>
  .tl.odznova {
    flex: 0 0 auto;
    min-width: 48px;
    padding-inline: 12px;
  }
</style>
