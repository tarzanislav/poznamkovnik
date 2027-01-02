<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nález: vlastná kresba, kým maľovaný obrázok nemajú všetky nálezy; v jednej vitríne by boli inak dva štýly. Je to ozdoba,
     názov stojí vždy vedľa. -->
<script lang="ts" module>
  import { obrazokHry } from '../obrazky'
  import { NALEZY, nalezId } from './data'

  const VSETKY = NALEZY.every((n) => n.obrazok && obrazokHry(n.obrazok))
</script>

<script lang="ts">
  import { type IdNalezu, nalez } from './nalezy'

  let { id }: { id: IdNalezu } = $props()
  const u = $props.id()
  const maluj = $derived(VSETKY ? obrazokHry(nalezId(id)!.obrazok!) : undefined)
</script>

{#if maluj}<img src={maluj} alt="" draggable="false" />{:else}<svg viewBox="0 0 400 400" aria-hidden="true">{@html nalez(id, u)}</svg>{/if}

<style>
  img,
  svg {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
</style>
