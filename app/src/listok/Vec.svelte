<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Riadok s fajkou: vec v nákupe alebo pripomienka. -->
<script lang="ts">
  import Stvorcek from '../prvky/Stvorcek.svelte'

  let { nazov, popis = '', vpravo = '', nova = '', hotova, prepni }: { nazov: string; popis?: string; vpravo?: string; /** Štítok pri veci, ktorú tu ešte nikto nevidel. */ nova?: string; hotova: boolean; prepni: () => void } = $props()
</script>

<li>
  <button class="vec" class:hotova role="checkbox" aria-checked={hotova} aria-label={[nazov, nova, vpravo, popis].filter(Boolean).join(', ')} onclick={prepni}>
    <Stvorcek zaskrtnuty={hotova} />
    <span class="telo"><span class="nazov">{nazov}</span>{#if popis}<span class="popis">{popis}</span>{/if}</span>
    <span class="vpravo cisla">{#if nova}<span class="nova">{nova}</span>{/if}{vpravo}</span>
  </button>
</li>

<style>
  .vec {
    display: grid;
    grid-template-columns: var(--okraj) minmax(0, 1fr) auto;
    align-items: center;
    width: 100%;
    min-height: var(--riadok);
    padding: var(--rv) 14px var(--rv) 0;
    border: 0;
    background: none;
    text-align: left;
    user-select: none;
    -webkit-user-select: none;
  }
  .vec:hover {
    background: var(--papier-2);
  }
  .telo {
    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .nazov {
    font-size: var(--p-3);
    font-weight: 520;
    line-height: 1.2;
  }
  .popis,
  .vpravo {
    color: var(--text-2);
    line-height: 1.2;
  }
  .vpravo {
    display: flex;
    align-items: center;
    gap: 6px;
    padding-left: 8px;
  }
  .nova {
    max-width: 9em;
    padding: 1px 8px;
    overflow: hidden;
    border-radius: 999px;
    background: var(--pero);
    color: var(--na-pere);
    font-size: var(--p-1);
    font-weight: 640;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .hotova .nazov {
    color: var(--text-2);
    font-weight: 500;
    text-decoration: line-through;
    text-decoration-thickness: 1.5px;
  }
</style>
