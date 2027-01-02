<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Čo príde: obloha, tlakomer a pár znakov; človek predpovedá ako meteorológ. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { konfety } from '../iskry'
  import { nahodaZo, novyZarodok, zamiesaj } from '../nahoda'
  import { ukazDalej } from '../objavy/dalej'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import ObrazOblaku from './ObrazOblaku.svelte'
  import type { ObsahMeteorologa } from './typy'

  let { obsah, hotovo }: { obsah: ObsahMeteorologa; hotovo: () => void } = $props()
  const t = $derived(htxt().meteorolog)
  const r = nahodaZo(novyZarodok())
  const KOL = 6
  const nove = () => zamiesaj(obsah.situacie, r).slice(0, KOL).map((s) => ({ ...s, rada: zamiesaj([0, 1, 2], r) }))
  let hra = $state.raw(untrack(nove))
  let kolo = $state(0)
  let vybrana = $state<number>()
  let spravne = $state(0)
  const s = $derived(hra[kolo])
  function hadaj(i: number) {
    if (vybrana !== undefined) return
    vybrana = i
    if (i === 0) (spravne++, zahraj('bod', spravne))
    else zahraj('zle')
  }
  function dalej() {
    kolo++
    vybrana = undefined
    if (kolo < hra.length) return
    zahrajSilno('vyhra', [30, 50])
    if (spravne >= KOL - 1) konfety()
  }
</script>

{#if s}
  <div class="vrch">
    {#key s.id}<div class="obraz"><ObrazOblaku oblak={s.oblak} sirka={420} /></div>{/key}
    <div class="harok pristroj">
      <svg viewBox="0 0 120 120" role="img" aria-label="{t.tlak}: {t.tlaky[s.tlak + 1]}">
        <defs><radialGradient id="tlakomer" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="#fffdf4" /><stop offset="1" stop-color="#e9dcc0" /></radialGradient><linearGradient id="mosadz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6dc8e" /><stop offset="0.5" stop-color="#c8963a" /><stop offset="1" stop-color="#8a5f1c" /></linearGradient></defs>
        <circle cx="60" cy="60" r="56" fill="url(#mosadz)" /><circle cx="60" cy="60" r="47" fill="url(#tlakomer)" />
        {#each { length: 25 } as _, i (i)}{@const a = (-210 + i * 10) * (Math.PI / 180)}<path d="M{60 + Math.cos(a) * (i % 4 === 0 ? 36 : 40)} {60 + Math.sin(a) * (i % 4 === 0 ? 36 : 40)}L{60 + Math.cos(a) * 44} {60 + Math.sin(a) * 44}" stroke="#5a4a30" stroke-width={i % 4 === 0 ? 2.4 : 1.2} />{/each}
        <g stroke="#4a9df0" stroke-width="2.200" fill="none" stroke-linecap="round"><path d="M24 80l-3 5M30 84l-3 5M36 86l-3 5" /></g>
        <g stroke="#f0a51e" stroke-width="2" stroke-linecap="round"><circle cx="90" cy="84" r="4.500" fill="#ffd24a" /><path d="M90 76v-2M98 84h2M96 78l1.500-1.500M84 78l-1.500-1.500" /></g>
        <g class="rucicka" style:rotate="{s.tlak * 70}deg"><path d="M60 24l4 36h-8Z" fill="#b83a2c" /><path d="M57 60h6l-1.500 17h-3Z" fill="#7a2018" /></g>
        <circle cx="60" cy="60" r="6.500" fill="url(#mosadz)" stroke="#6a4818" />
      </svg>
      <span><span class="male tlmene">{t.tlak}</span><b>{t.tlaky[s.tlak + 1]}</b></span>
    </div>
  </div>
  <section class="harok otazka">
    <p class="hlavicka"><span>{s.znaky}</span><span class="cisla">{kolo + 1}/{hra.length}</span></p>
    <p class="pytaj">{t.coPride}</p>
    <div class="moznosti">{#each s.rada as i (i)}<button type="button" disabled={vybrana !== undefined} class:dobre={vybrana !== undefined && i === 0} class:zle={vybrana === i && i !== 0} onclick={() => hadaj(i)}>{s.moznosti[i]}</button>{/each}</div>
    {#if vybrana !== undefined}<p role="status">{s.preco}</p><button type="button" class="tl hlavne" {@attach ukazDalej} onclick={dalej}>{htxt().objavy.dalej}</button>{/if}
  </section>
{:else}
  <section class="harok otazka vysledok"><h2 class="cisla">{spravne}/{hra.length}</h2><p>{t.predpovedHotova}</p><div class="dvojica"><button type="button" class="tl" onclick={hotovo}>{t.dost}</button><button type="button" class="tl hlavne" onclick={() => ((hra = nove()), (kolo = spravne = 0))}>{htxt().objavy.esteRaz}</button></div></section>
{/if}

<style>
  h2,
  p {
    margin: 0;
  }
  .vrch {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 124px;
    gap: 10px;
    width: 100%;
    max-width: 760px;
    margin: 0 auto;
  }
  .obraz {
    height: clamp(150px, 30vh, 300px);
    border-radius: 22px;
    box-shadow: var(--tien-2);
    overflow: hidden;
  }
  .pristroj {
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 6px;
    padding: 8px;
    border-radius: 22px;
    line-height: 1.2;
    text-align: center;
  }
  .pristroj > span {
    display: grid;
  }
  .pristroj svg {
    width: min(104px, 100%);
    filter: var(--cf);
  }
  .rucicka {
    transform-origin: 60px 60px;
    transition: rotate var(--pohyb) cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  .otazka {
    display: grid;
    gap: 10px;
    width: 100%;
    max-width: 760px;
    margin: 0 auto;
    padding: 14px 16px;
    border-radius: 24px;
    line-height: 1.4;
  }
  .hlavicka {
    display: flex;
    gap: 14px;
    justify-content: space-between;
  }
  .pytaj {
    font-weight: 660;
  }
  .moznosti {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr));
    gap: 8px;
  }
  .moznosti button {
    min-height: 54px;
    padding: 8px 14px;
    border: 3px solid transparent;
    border-radius: 18px;
    background: var(--papier-2);
    color: var(--text);
    line-height: 1.25;
    text-align: left;
  }
  .moznosti .dobre {
    border-color: #3fa85f;
  }
  .moznosti .zle {
    border-color: #d8674e;
    opacity: 0.8;
  }
  .vysledok {
    justify-items: center;
    text-align: center;
  }
  .vysledok h2 {
    font-size: 2rem;
  }
  .dvojica {
    display: flex;
    gap: 10px;
    width: min(100%, 380px);
  }
  .dvojica .tl {
    flex: 1;
  }
</style>
