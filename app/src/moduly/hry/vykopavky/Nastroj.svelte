<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Maľované náradie. Je to ozdoba, názov stojí vždy vedľa. -->
<script lang="ts">
  import { obrazokHry } from '../obrazky'

  let { druh }: { druh: 'kladivko' | 'stetec' | 'lopatka' } = $props()
</script>

<img src={obrazokHry(`nalez-${druh}`)} alt="" draggable="false" />

<style>
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
</style>
