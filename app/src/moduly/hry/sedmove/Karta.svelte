<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Sedmová karta 100 × 140: veľký znak, farba v rohu a v strede veľká farba alebo figúra. Dolník má farbu dole, horník
     hore, ako na skutočných kartách. -->
<script lang="ts">
  import { obrazokKarty } from '../obrazky'
  import { htxt } from '../texty.svelte'
  import { DOLNIK, ESO, farba, hodnota, KRAL } from './karty'

  let { k, licom = true }: { k: number; licom?: boolean } = $props()
  const h = $derived(hodnota(k))
  const f = $derived(`#ks-f${farba(k)}`)
  const znak = $derived(h < DOLNIK ? String(h + 7) : (htxt().sedmove.znaky as Readonly<Record<string, string>>)[`h${h}`]!)
  const rub = obrazokKarty('rub')
</script>

<span class="lic f{farba(k)}x" class:rub={!licom}>
  {#if licom}
    <svg viewBox="0 0 100 140" focusable="false">
      <text x="8" y="45" font-size={znak.length > 1 ? 44 : 50} letter-spacing={znak.length > 1 ? -4 : 0}>{znak}</text>
      <use href={f} x="62" y="11" width="31" height="31" />
      {#if h >= DOLNIK && h !== ESO}
        <use href={h === DOLNIK ? '#kk-j' : h === KRAL ? '#kk-k' : '#ks-h'} x="5" y="50" width="90" height="86.4" />
        {#if h === DOLNIK}<use href={f} x="68" y="106" width="26" height="26" />{/if}
      {:else}
        {#if h === ESO}<circle cx="50" cy="94" r="38" class="kruh" /><circle cx="50" cy="94" r="33" class="kruh tenky" />{/if}
        <use href={f} x={h === ESO ? 23 : 17} y={h === ESO ? 67 : 60} width={h === ESO ? 54 : 66} height={h === ESO ? 54 : 66} />
      {/if}
    </svg>
  {:else if rub}<img src={rub} alt="" draggable="false" />
  {:else}<i></i>{/if}
</span>

<style>
  .lic {
    position: absolute;
    inset: 0;
    overflow: hidden;
    border-radius: calc(var(--kw) * 0.1);
    background: linear-gradient(165deg, #fffefb 30%, #f4eee1);
    box-shadow: inset 0 0 0 max(0.6px, calc(var(--kw) * 0.011)) rgb(110 90 60 / 0.42);
  }
  .f0x {
    --z: #c81f33;
    --l1: #c9353f;
    --l2: #7f1626;
  }
  .f1x {
    --z: #a5640a;
    --l1: #e0a02c;
    --l2: #8a4f08;
  }
  .f2x {
    --z: #70421a;
    --l1: #96602f;
    --l2: #57330f;
  }
  .f3x {
    --z: #22773a;
    --l1: #3f9a4a;
    --l2: #1c5f30;
  }
  svg,
  img {
    display: block;
    width: 100%;
    height: 100%;
  }
  /* Svetlý okraj okolo rubu: karty v kope a na zelenom stole sa od seba odlíšia. */
  img {
    box-sizing: border-box;
    padding: calc(var(--kw) * 0.04);
    border-radius: inherit;
    object-fit: fill;
  }
  text {
    fill: var(--z);
    font-family: var(--pismo);
    font-weight: 740;
  }
  .kruh {
    fill: none;
    stroke: #d9a53a;
    stroke-width: 2.4;
  }
  .tenky {
    stroke-width: 1;
  }
  .rub {
    --r1: oklch(50% calc(0.085 * var(--cs)) var(--hz0));
    --r2: oklch(36% calc(0.075 * var(--cs)) var(--hz0));
    background: #fdfaf2;
  }
  i {
    position: absolute;
    inset: calc(var(--kw) * 0.055);
    border-radius: calc(var(--kw) * 0.065);
    background:
      radial-gradient(circle at 50% 50%, oklch(96% 0.03 90 / 0.95) 0 8%, var(--r2) 8.6% 11%, transparent 11.6%),
      radial-gradient(circle at 50% 50%, var(--r1) 0 19%, oklch(92% 0.06 90 / 0.9) 19.6% 21.5%, transparent 22%),
      linear-gradient(45deg, transparent 44%, oklch(92% 0.05 90 / 0.36) 45% 55%, transparent 56%) 0 0 / calc(var(--kw) * 0.18) calc(var(--kw) * 0.18),
      linear-gradient(-45deg, transparent 44%, oklch(92% 0.05 90 / 0.36) 45% 55%, transparent 56%) 0 0 / calc(var(--kw) * 0.18) calc(var(--kw) * 0.18),
      linear-gradient(160deg, var(--r1), var(--r2));
    box-shadow: inset 0 0 0 max(0.7px, calc(var(--kw) * 0.018)) oklch(94% 0.05 90 / 0.75);
  }
  :global([data-rezim='noc']) .lic:not(.rub) {
    filter: brightness(0.9);
  }
</style>
