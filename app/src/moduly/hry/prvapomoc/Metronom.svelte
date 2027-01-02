<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Rytmus stláčania: kruh sa stlačí s každým úderom a ráta do 30, potom nechá miesto na dva vdychy. Kto ich dal skôr, ťukne a stláča hneď. -->
<script lang="ts">
  import IkonaHry from '../IkonaHry.svelte'
  import { malyPohyb } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import type { Rytmus } from './rytmus.svelte'

  let { rytmus }: { rytmus: Rytmus } = $props()
  const t = $derived(htxt().prvapomoc)
  const u = $derived(rytmus.teraz)
  const vdych = $derived(u.faza === 'vdych')
  /** Stlačenie je rýchle, uvoľnenie pomalšie; pri vdychu kruh rastie. */
  const mierka = $derived(!rytmus.bezi || malyPohyb() ? 1 : vdych ? 0.84 + 0.16 * Math.sin(Math.PI * u.podiel) : u.podiel < 0.28 ? 1 - 0.2 * (u.podiel / 0.28) : 0.8 + 0.2 * Math.min(1, (u.podiel - 0.28) / 0.45))
  const obvod = 2 * Math.PI * 92
</script>

<div class="metronom" class:vdych>
  <button type="button" class="kruh" aria-label={rytmus.bezi ? (vdych ? t.hnedStlacam : t.zastavit) : t.spustit} onclick={() => (rytmus.bezi && !vdych ? rytmus.zastav() : rytmus.spusti())}>
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <circle class="draha" cx="100" cy="100" r="92" />
      <circle class="ostava" cx="100" cy="100" r="92" stroke-dasharray={obvod} stroke-dashoffset={obvod * (1 - (rytmus.bezi ? (vdych ? u.cislo / 2 : u.cislo / 30) : 0))} transform="rotate(-90 100 100)" />
    </svg>
    <span class="vnutro" class:uder={rytmus.bezi && u.podiel < 0.3} style:transform="scale({mierka})">
      {#if rytmus.bezi}<b class="cisla">{u.cislo}</b><span>{vdych ? t.vdych : t.stlac}</span>{#if vdych}<small>{t.hnedStlacam}</small>{/if}{:else}<IkonaHry meno="hrat" velkost={64} /><span>{t.spustit}</span>{/if}
    </span>
  </button>
  <div class="volba" role="group" aria-label={t.rytmus}>
    <button type="button" aria-pressed={rytmus.rezim === 'vdychy'} onclick={() => rytmus.prepni('vdychy')}><b class="cisla">30 : 2</b> <span>{t.sVdychmi}</span></button>
    <button type="button" aria-pressed={rytmus.rezim === 'stale'} onclick={() => rytmus.prepni('stale')}>{t.lenStlacat}</button>
  </div>
</div>

<style>
  .metronom {
    --f: #d63342;
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    min-height: 0;
    padding: 8px;
    container-type: size;
  }
  .vdych {
    --f: #2b78c2;
  }
  .kruh {
    position: relative;
    flex: none;
    width: min(92cqw, 100cqh - 60px);
    max-width: 380px;
    aspect-ratio: 1;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: #fff;
    -webkit-tap-highlight-color: transparent;
  }
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  circle {
    fill: none;
    stroke-width: 10;
    stroke-linecap: round;
  }
  .draha {
    stroke: oklch(100% 0 0 / 0.55);
  }
  .ostava {
    stroke: var(--f);
  }
  .vnutro {
    position: absolute;
    inset: 11%;
    display: grid;
    place-content: center;
    place-items: center;
    border-radius: 50%;
    background: radial-gradient(circle at 34% 26%, color-mix(in oklab, var(--f) 72%, #fff), var(--f) 48%, color-mix(in oklab, var(--f) 78%, #1a0b24));
    box-shadow:
      inset 0 2px 0 oklch(100% 0 0 / 0.35),
      0 10px 22px -6px oklch(25% 0.06 20 / 0.5);
    font-size: clamp(0.95rem, 7cqmin, 1.5rem);
    font-weight: 700;
    line-height: 1.1;
    text-align: center;
  }
  .vnutro b {
    font-size: clamp(3rem, 30cqmin, 7rem);
    font-weight: 780;
    line-height: 1;
  }
  .vnutro small {
    max-width: 11ch;
    font-size: clamp(0.8rem, 4.6cqmin, 1rem);
    font-weight: 600;
  }
  .volba {
    display: flex;
    flex: none;
    gap: 4px;
    padding: 4px;
    border-radius: 99px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .volba button {
    min-height: 44px;
    padding: 4px 14px;
    border: 0;
    border-radius: 99px;
    background: none;
    color: var(--text);
    font-size: var(--p-2);
    font-weight: 600;
    line-height: 1.15;
  }
  .volba [aria-pressed='true'] {
    background: var(--pero);
    color: var(--na-pere);
  }
  @media (prefers-reduced-motion: reduce) {
    .uder {
      outline: 6px solid #ffc93d;
    }
  }
</style>
