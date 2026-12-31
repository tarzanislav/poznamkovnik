<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Lístok na ploche: hlavička, za ktorú sa posúva, a pod ňou poznámka alebo nákup (docs/rozhodnutia/0023). -->
<script lang="ts">
  import { tick } from 'svelte'
  import Ikona from '../prvky/Ikona.svelte'
  import VyberFarby from '../prvky/VyberFarby.svelte'
  import { txt } from '../lib/vzhlad.svelte'
  import { wtxt } from '../moduly/windows/texty.svelte'
  import Nakup from './Nakup.svelte'
  import { posun, povedz, stav, tahaj } from './stav.svelte'

  const nadpis = $derived(stav.hlavicka?.nazov ?? '')
  let nastavenie = $state(false)
  /** Uloženie trvá chvíľku pri každom písmene; povie sa o ňom, až keď sa nedarí. */
  let dlho = $state(false)
  $effect(() => {
    if (!stav.caka) return void (dlho = false)
    const casovac = setTimeout(() => (dlho = true), 4_000)
    return () => clearTimeout(casovac)
  })

  // Prázdny papier by na ploche len preblikol; okno sa ukáže, až keď je na ňom obsah alebo veta, prečo chýba.
  const jeCo = $derived(stav.text !== undefined || stav.veci !== undefined || stav.nejde !== undefined)
  $effect(() => {
    if (jeCo) void tick().then(() => povedz({ co: 'nakreslene' }))
  })

  // Ťahať sa začne, až keď sa myš so stlačeným tlačidlom pohne; samotné kliknutie nesmie okno chytiť.
  let od: { readonly x: number; readonly y: number } | undefined
  function pohyb(e: PointerEvent) {
    if (!od || e.buttons !== 1 || Math.hypot(e.screenX - od.x, e.screenY - od.y) < 4) return
    od = undefined
    tahaj()
  }
  const KROK = 24
  const SMERY: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-KROK, 0], ArrowRight: [KROK, 0], ArrowUp: [0, -KROK], ArrowDown: [0, KROK] }
  function klaves(e: KeyboardEvent) {
    const smer = SMERY[e.key]
    if (!smer) return
    e.preventDefault()
    posun(e.shiftKey ? { sirka: smer[0], vyska: smer[1] } : { x: smer[0], y: smer[1] })
  }
</script>

<main class="listok f{stav.farba}" aria-label={stav.hlavicka?.meno || wtxt().listok.meno}>
  <header>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="tahadlo" onpointerdown={(e) => e.button === 0 && (od = { x: e.screenX, y: e.screenY })} onpointermove={pohyb} onpointerup={() => (od = undefined)}>
      <button class="uchyt" aria-label={wtxt().listok.posunut} title={wtxt().listok.posunut} onkeydown={klaves}></button>
      <h1 title={nadpis}>{nadpis}</h1>
    </div>
    <button class="tl-ikona" aria-label={wtxt().listok.nastavenie} aria-expanded={nastavenie} onclick={() => (nastavenie = !nastavenie)}><Ikona meno="viac" velkost={20} /></button>
    <button class="tl-ikona" aria-label={wtxt().listok.zlozit} title={wtxt().listok.zlozit} onclick={() => povedz({ co: 'zloz' })}><Ikona meno="zavriet" velkost={18} /></button>
  </header>
  {#if nastavenie}
    <div class="ponuka">
      <VyberFarby farba={stav.farba} zmena={(farba) => povedz({ co: 'farba', farba })} />
      <button class="tl" onclick={() => ((nastavenie = false), povedz({ co: 'otvor' }))}><Ikona meno="von" velkost={20} />{wtxt().listok.otvorit}</button>
    </div>
  {/if}
  {#if stav.zlyhalo || dlho}
    <p class="chyba" role="alert">
      {stav.caka ? wtxt().listok.neulozene : txt().spolocne.nepodariloSa}
      {#if !stav.caka}<button class="tl-ikona" aria-label={txt().spolocne.zavrietOznam} onclick={() => (stav.zlyhalo = false)}><Ikona meno="zavriet" velkost={16} /></button>{/if}
    </p>
  {/if}
  {#if stav.hlavicka?.druh === 'zoznam'}
    <Nakup />
  {:else if stav.hlavicka}
    <!-- Editor je veľký, nákupný lístok ho nenačítava. -->
    {#await import('./Poznamka.svelte') then { default: Poznamka }}<Poznamka fotiek={stav.hlavicka.fotiek} />{/await}
  {/if}
</main>

<style>
  .listok {
    /* Celý lístok je jeden nepriehľadný papier; vedľajší text a obrysy sú na ňom o stupeň výraznejšie, aby mali dosť kontrastu. */
    --papier: var(--f-plocha);
    --papier-2: color-mix(in oklab, var(--f-plocha) 88%, var(--text));
    --stlacene: color-mix(in oklab, var(--f-plocha) 82%, var(--text));
    --linka: color-mix(in oklab, var(--f-plocha) 80%, var(--text));
    --text-3: var(--text-2);
    --obrys: var(--text-2);
    --pole: var(--f-plocha);
    --okraj: 40px;
    --vnutro: 10px;
    --dotyk: 32px;
    display: flex;
    flex-direction: column;
    height: 100vh;
    border-top: 5px solid var(--f-chrbat);
    background: var(--f-plocha);
    font-size: var(--p-2);
  }
  header {
    display: flex;
    align-items: center;
    padding: 0 4px 0 0;
  }
  .tahadlo {
    display: flex;
    flex: 1;
    align-items: center;
    align-self: stretch;
    min-width: 0;
    min-height: 36px;
    cursor: grab;
    user-select: none;
    -webkit-user-select: none;
  }
  .uchyt {
    flex: none;
    width: 22px;
    height: 32px;
    margin-left: 4px;
    padding: 5px 4px;
    border: 0;
    border-radius: 6px;
    background: radial-gradient(circle, var(--obrys) 1.5px, transparent 2px) 50% 50% / 7px 7px;
    background-clip: content-box;
    cursor: grab;
  }
  h1 {
    overflow: hidden;
    padding: 0 6px;
    font-size: var(--p-3);
    font-weight: 640;
    line-height: 1.3;
    text-overflow: ellipsis;
    text-wrap: nowrap;
  }
  .ponuka {
    display: grid;
    /* Aj na najmenšom lístku sa k farbám a tlačidlu dá dostať posunutím. */
    grid-template-columns: minmax(0, 1fr);
    flex: 0 1 auto;
    min-height: 0;
    overflow-y: auto;
    gap: var(--m-3);
    justify-items: start;
    padding: var(--m-2) var(--m-4) var(--m-3);
    border-bottom: 1px solid var(--linka);
  }
  .chyba {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 4px 4px 4px 14px;
    background: var(--chyba-jemne);
    color: var(--chyba);
  }
</style>
