<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nález: maľovaný obrázok, keď už je, inak vlastná kresba na tom istom mieste. Je to ozdoba, názov stojí vždy vedľa. -->
<script lang="ts">
  import { obrazokHry } from '../obrazky'
  import { nalezId } from './data'
  import { type IdNalezu, nalez } from './nalezy'

  let { id }: { id: IdNalezu } = $props()
  const u = $props.id()
  const meno = $derived(nalezId(id)?.obrazok)
  const maluj = $derived(meno ? obrazokHry(meno) : undefined)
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
