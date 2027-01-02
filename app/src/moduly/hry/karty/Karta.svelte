<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jedna francúzska karta 100 × 140. Znak hore je veľký, aby ho bolo vidno aj v kope na úzkom telefóne; pod ním je veľká
     farba alebo pokojná figúra. Rub má vzor lístkov vo farbe vzhľadu; keď je `karta-rub.webp`, použije sa ten. -->
<script lang="ts">
  import { obrazokKarty } from '../obrazky'
  import { cervena, farba, hodnota, ZNAKY } from './karty'

  let { k, licom = true }: { k: number; licom?: boolean } = $props()
  const h = $derived(hodnota(k))
  const f = $derived(`#kk-f${farba(k)}`)
  const rub = obrazokKarty('rub')
</script>

<span class="lic" class:rub={!licom} class:cervena={cervena(k)}>
  {#if licom}
    <svg viewBox="0 0 100 140" focusable="false">
      <text x={h === 9 ? 4 : 8} y="45" font-size="50" class:desat={h === 9}>{ZNAKY[h]}</text>
      <use href={f} x="61" y="11" width="33" height="33" />
      {#if h > 9}
        <use href="#kk-{['j', 'q', 'k'][h - 10]}" x="5" y="50" width="90" height="86.4" />
      {:else}
        {#if h === 0}<circle cx="50" cy="94" r="38" class="kruh" /><circle cx="50" cy="94" r="33" class="kruh tenky" />{/if}
        <use href={f} x={h === 0 ? 24 : 17} y={h === 0 ? 69 : 60} width={h === 0 ? 52 : 66} height={h === 0 ? 52 : 66} />
      {/if}
    </svg>
  {:else if rub}<img src={rub} alt="" draggable="false" />
  {:else}<i></i>{/if}
</span>

<style>
  .lic {
    --l1: #35507f;
    --l2: #1d2f55;
    position: absolute;
    inset: 0;
    overflow: hidden;
    border-radius: calc(var(--kw) * 0.1);
    background: linear-gradient(165deg, #fffefb 30%, #f4eee1);
    box-shadow: inset 0 0 0 max(0.6px, calc(var(--kw) * 0.011)) rgb(110 90 60 / 0.42);
  }
  .cervena {
    --l1: #c9353f;
    --l2: #7f1626;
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
    filter: var(--cf);
  }
  text {
    fill: #1c2539;
    font-family: var(--pismo);
    font-weight: 740;
  }
  .desat {
    letter-spacing: -5px;
  }
  .cervena text {
    fill: #c81f33;
  }
  .kruh {
    fill: none;
    stroke: #d9a53a;
    stroke-width: 2.4;
  }
  .tenky {
    stroke-width: 1;
  }
  /* Rub: rám a sieť lístkov, farbu berie zo vzhľadu aplikácie. */
  .rub {
    --r1: oklch(50% calc(0.085 * var(--cs)) var(--hz0));
    --r2: oklch(36% calc(0.075 * var(--cs)) var(--hz0));
    background: #fdfaf2;
  }
  i {
    position: absolute;
    inset: calc(var(--kw) * 0.055);
    overflow: hidden;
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
