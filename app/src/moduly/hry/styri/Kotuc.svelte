<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kotúčik: žltý so slnkom a červený so srdcom, aby sa dali rozoznať aj bez farieb. -->
<script lang="ts">
  let { f }: { f: number } = $props()
</script>

<span class:cerveny={f < 0}>
  <svg viewBox="0 0 40 40" aria-hidden="true">
    {#if f > 0}<circle cx="20" cy="20" r="5.2" />{#each { length: 8 } as _, i (i)}<path d="M20 9.5v3.2" transform="rotate({i * 45} 20 20)" />{/each}
    {:else}<path class="srdce" d="M20 28.5c-5.4-4-8.3-7-8.3-10.5 0-2.7 1.9-4.6 4.3-4.6 1.7 0 3.2.9 4 2.4.8-1.5 2.3-2.4 4-2.4 2.4 0 4.3 1.9 4.3 4.6 0 3.5-2.9 6.5-8.3 10.5Z" />{/if}
  </svg>
</span>

<style>
  span {
    --a: #ffe680;
    --b: #fbbf2d;
    --c: #cf8508;
    position: absolute;
    inset: 5%;
    border-radius: 50%;
    background:
      radial-gradient(circle at 34% 24%, rgb(255 255 255 / 0.75), transparent 26%),
      radial-gradient(circle, transparent 0 57%, var(--c) 58% 60%, transparent 61%),
      radial-gradient(circle at 50% 40%, var(--a), var(--b) 60%, var(--c));
    box-shadow: inset 0 -2px 4px rgb(60 20 0 / 0.35), inset 0 2px 2px rgb(255 255 255 / 0.5), 0 2px 3px rgb(4 12 30 / 0.45);
  }
  .cerveny {
    --a: #ff8d80;
    --b: #e23c46;
    --c: #9d1530;
  }
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0.8;
  }
  circle,
  .srdce {
    fill: var(--c);
  }
  path {
    stroke: var(--c);
    stroke-width: 2.6;
    stroke-linecap: round;
  }
  .srdce {
    stroke: none;
  }
</style>
