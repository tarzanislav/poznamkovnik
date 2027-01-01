<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Ako pomôcť vtákom: krátke karty s kresbou. -->
<script lang="ts">
  import type { ObsahOrnitologa } from './vtaky'

  let { obsah }: { obsah: ObsahOrnitologa } = $props()
  const u = $props.id()
</script>

<svg width="0" height="0" aria-hidden="true" class="farby">
  <defs>
    <linearGradient id="{u}d" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9a066" /><stop offset="0.5" stop-color="#b0743f" /><stop offset="1" stop-color="#7a4a26" /></linearGradient>
    <linearGradient id="{u}s" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="#ffffff" /><stop offset="1" stop-color="#cfe0ee" /></linearGradient>
    <linearGradient id="{u}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fb7dc" /><stop offset="1" stop-color="#c9ecf6" /></linearGradient>
    <linearGradient id="{u}k" x1="0" y1="0" x2="1" y2="0.6"><stop offset="0" stop-color="#e9ded0" /><stop offset="1" stop-color="#9a8a76" /></linearGradient>
    <radialGradient id="{u}p" cx="0.35" cy="0.28" r="0.9"><stop offset="0" stop-color="#c8a880" /><stop offset="1" stop-color="#7d5c3a" /></radialGradient>
    <radialGradient id="{u}e" cx="0.35" cy="0.28" r="0.9"><stop offset="0" stop-color="#d8f3ee" /><stop offset="1" stop-color="#74b5ae" /></radialGradient>
  </defs>
</svg>

<div class="rady">
  {#each obsah.pomoc as p (p.id)}
    <section class="harok">
      <span class="kresba"><svg viewBox="0 0 100 100" aria-hidden="true">
        {#if p.id === 'krmenie'}
          <rect x="46" y="62" width="8" height="38" fill="url(#{u}d)" />
          <path d="M22 62h56v7H22Z" fill="url(#{u}d)" /><path d="M26 34h4v28h-4ZM70 34h4v28h-4Z" fill="#8f5c34" />
          <path d="M30 62q8-9 20-9t20 9Z" fill="#4b3a30" /><path d="M34 60l3-2M42 58l3-2M52 57l3 1M60 59l3 1" stroke="#f0e2c2" stroke-width="1.6" stroke-linecap="round" />
          <path d="M12 38 50 12l38 26-4 5-34-23-34 23Z" fill="url(#{u}d)" /><path d="M10 37q18-22 40-31 22 9 40 31-18-10-40-23-22 13-40 23Z" fill="url(#{u}s)" />
          <g fill="#fff"><circle cx="14" cy="60" r="2" /><circle cx="88" cy="56" r="2.4" /><circle cx="86" cy="80" r="1.8" /><circle cx="18" cy="84" r="2.2" /></g>
        {:else if p.id === 'cistota'}
          <path d="M20 70h60v8H20Z" fill="url(#{u}d)" /><path d="M62 16 46 50" stroke="#a9764a" stroke-width="6" stroke-linecap="round" />
          <path d="M34 46q12-4 22 5l-6 18q-14-1-26-9Z" fill="#e9bd58" /><path d="M36 50l-8 12M43 50l-6 15M50 53l-5 15" stroke="#b07c22" stroke-width="2" stroke-linecap="round" />
          <path d="M34 46q12-4 22 5l-2 5q-11-8-22-6Z" fill="#c0392b" /><g fill="#4b3a30"><circle cx="66" cy="67" r="2.2" /><circle cx="74" cy="66" r="1.8" /><circle cx="82" cy="62" r="1.8" /><circle cx="88" cy="68" r="1.6" /></g>
          <path d="M14 30l3-7 3 7 7 3-7 3-3 7-3-7-7-3Z" fill="#fff" />
        {:else if p.id === 'voda'}
          <path d="M10 56q40 36 80 0l-8 14q-32 18-64 0Z" fill="url(#{u}k)" /><ellipse cx="50" cy="55" rx="41" ry="11" fill="url(#{u}k)" /><ellipse cx="50" cy="55" rx="35" ry="8" fill="url(#{u}v)" />
          <path d="M28 55q10 4 20 0M50 58q10 3 18-1" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.8" />
          <path d="M50 12q11 16 0 21-11-5 0-21Z" fill="url(#{u}v)" stroke="#3f8fb8" stroke-width="1.4" /><path d="M70 24q7 10 0 14-7-4 0-14Z" fill="url(#{u}v)" stroke="#3f8fb8" stroke-width="1.2" />
        {:else if p.id === 'budka'}
          <path d="M78 0h12v100H78Z" fill="#8a6a4e" /><path d="M78 0h4v100h-4Z" fill="#b08f6c" />
          <path d="M28 32 70 24v56l-42 6Z" fill="url(#{u}d)" /><path d="M20 32 50 12l30 10-6 5-24-7-25 16Z" fill="#7d4a2a" /><path d="M20 32 50 12l30 10-2 2-28-8Z" fill="#a8683c" />
          <circle cx="49" cy="46" r="9" fill="#2a1a10" /><path d="M41 42a9 9 0 0 1 12-4" stroke="#e8bd8a" stroke-width="2" fill="none" stroke-linecap="round" /><path d="M36 64l26-4M36 72l26-4" stroke="#7a4a26" stroke-width="1.4" opacity="0.6" />
        {:else if p.id === 'hniezdo'}
          <path d="M0 74q50-16 100 2l0 8q-50-16-100-2Z" fill="#8a6a4e" />
          <ellipse cx="38" cy="46" rx="10" ry="13" transform="rotate(-14 38 46)" fill="url(#{u}e)" /><ellipse cx="61" cy="46" rx="10" ry="13" transform="rotate(12 61 46)" fill="url(#{u}e)" /><ellipse cx="50" cy="43" rx="10" ry="13.500" fill="url(#{u}e)" />
          <path d="M14 50q36 16 72 0-2 28-36 28T14 50Z" fill="url(#{u}p)" /><path d="M14 52q36 16 72 0M17 60q33 14 66 0M24 69q26 9 52 0M20 54l14 10M44 60l16 6M66 58l12 8M30 72l10-8M56 74l14-12" stroke="#5c4028" stroke-width="1.800" fill="none" stroke-linecap="round" opacity="0.75" />
          <path d="M84 62q10-12 14-4-2 10-14 4Z" fill="#6fa83f" />
        {:else}
          <path d="M0 84q50-10 100 0v16H0Z" fill="#7fae4a" /><path d="M10 86l3-12M18 85l0-14M84 84l3-13M92 85l1-11" stroke="#4f8a34" stroke-width="2.4" stroke-linecap="round" />
          <path d="M44 82v8M58 82v8" stroke="#c98a5a" stroke-width="3" stroke-linecap="round" /><ellipse cx="51" cy="62" rx="26" ry="23" fill="url(#{u}p)" /><circle cx="42" cy="40" r="17" fill="url(#{u}p)" /><path d="M30 62q20 20 42 4-4 18-22 18T30 62Z" fill="#eadcc2" />
          <path d="M26 40 13 36l5 6-5 6Z" fill="#f2b23a" /><path d="M26 42l-8 0" stroke="#b0701c" stroke-width="1.400" /><circle cx="37" cy="37" r="3.600" fill="#1c1412" /><circle cx="36" cy="35.800" r="1.200" fill="#fff" />
          <path d="M58 54q16 2 18 18-14 2-20-8Z" fill="#6b4c2e" /><path d="M38 23l-2-7M43 22l1-8M48 24l5-6" stroke="#9a7850" stroke-width="2.200" stroke-linecap="round" />
        {/if}
      </svg></span>
      <div><h2>{p.nadpis}</h2><p>{p.text}</p></div>
    </section>
  {/each}
</div>

<style>
  .farby {
    position: absolute;
  }
  .rady {
    display: grid;
    gap: 10px;
  }
  section {
    display: grid;
    grid-template-columns: 92px 1fr;
    gap: 12px;
    align-items: center;
    padding: 12px;
    border-radius: 22px;
  }
  .kresba {
    display: block;
    align-self: start;
    overflow: hidden;
    border-radius: 18px;
    background: linear-gradient(160deg, #bfdff0, #e8f0cf);
    filter: var(--cf);
  }
  .kresba svg {
    display: block;
    width: 100%;
  }
  h2,
  p {
    margin: 0;
  }
  h2 {
    margin-bottom: 4px;
    font-size: var(--p-3);
    line-height: 1.2;
  }
  p {
    line-height: 1.4;
  }
  @media (max-width: 345px) {
    section {
      grid-template-columns: 72px 1fr;
    }
  }
  @media (min-width: 760px) {
    .rady {
      grid-template-columns: 1fr 1fr;
    }
  }
</style>
