<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Veta, ktorá je na každej obrazovke s hubami stále viditeľná (0031). Neskracuje sa a neposúva preč. -->
<script lang="ts">
  import { chod } from '../../../lib/cesta.svelte'
  import { htxt } from '../texty.svelte'

  let { zelena = false }: { /** Namiesto nej veta o muchotrávke zelenej a pomoc pri otrave. */ zelena?: boolean } = $props()
  const t = $derived(htxt().rastliny)
</script>

<div class="pozor" class:cervena={zelena} role="note">
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 3.200 22 20.500H2Z" fill="#ffcf3d" stroke="#8a5200" stroke-width="1.600" stroke-linejoin="round" /><path d="M12 9.500v5M12 17.600v.1" stroke="#5a3300" stroke-width="2.200" stroke-linecap="round" /></svg>
  {#if zelena}<p class="zelena">{t.zelenaVeta} <b>{t.otrava}</b> {t.otravaPovedz} <button type="button" onclick={() => chod('hry', 'prvapomoc')}>{t.prvaPomoc}</button></p>{:else}<p><b>{t.hubyVeta}</b></p>{/if}
</div>

<style>
  .pozor {
    display: flex;
    flex: none;
    gap: 8px;
    align-items: center;
    padding: 6px 12px;
    border: 1.5px solid #e0a021;
    border-radius: 14px;
    background: #fff3cf;
    color: #4a2c00;
  }
  :global([data-rezim='noc']) .pozor {
    background: #3a2a0c;
    color: #ffe3a3;
  }
  .cervena {
    border-color: #c8372d;
    background: #ffe7e2;
    color: #5f130c;
  }
  :global([data-rezim='noc']) .cervena {
    background: #411813;
    color: #ffcfc7;
  }
  svg {
    flex: none;
  }
  p {
    margin: 0;
    font-size: min(0.875rem, 4vw);
    line-height: 1.25;
  }
  b {
    font-weight: 680;
  }
  button {
    min-height: 44px;
    margin: -13px 0;
    padding: 0 4px;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    font-weight: 680;
    text-decoration: underline;
    cursor: pointer;
  }
</style>
