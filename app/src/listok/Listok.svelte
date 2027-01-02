<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Lístok na ploche: hlavička, za ktorú sa posúva, a pod ňou poznámka alebo nákup (docs/rozhodnutia/0023). -->
<script lang="ts">
  import { tick } from 'svelte'
  import Ikona from '../prvky/Ikona.svelte'
  import VyberFarby from '../prvky/VyberFarby.svelte'
  import { textyDlazdic } from '../lib/dlazdice'
  import { txt, vzhlad } from '../lib/vzhlad.svelte'
  import Prepinac from '../prvky/Prepinac.svelte'
  import { pripravTexty as pripravNastenku } from '../moduly/nastenka/texty.svelte'
  import { wtxt } from '../moduly/windows/texty.svelte'
  import Casti from './Casti.svelte'
  import Citanie from './Citanie.svelte'
  import Dni from './Dni.svelte'
  import Nakup from './Nakup.svelte'
  import Ulohy from './Ulohy.svelte'
  import { posun, povedz, stav, tahaj } from './stav.svelte'
  import VyberKresby from './VyberKresby.svelte'

  const d = $derived(textyDlazdic(vzhlad.teraz.jazyk))
  /** Prečo sa odkaz alebo súbor nepridal; po chvíli zmizne sám. */
  const vetaDlazdice = $derived(stav.dlazdicaNejde && { adresa: d.zlaAdresa, druh: d.suborDruh, niet: d.suborNiet, plno: d.plno, nejde: txt().spolocne.nepodariloSa }[stav.dlazdicaNejde])
  $effect(() => {
    if (!stav.dlazdicaNejde) return
    const casovac = setTimeout(() => (stav.dlazdicaNejde = undefined), 9_000)
    return () => clearTimeout(casovac)
  })
  const odstranitelne = $derived(stav.dlazdice.filter((x) => stav.hlavicka?.druh === 'poznamka' && x.druh !== 'fotka').map((x) => x.id))
  let naozaj = $state(false)

  const nadpis = $derived(stav.hlavicka?.nazov ?? '')
  let nastavenie = $state(false)
  /** Uloženie trvá chvíľku pri každom písmene; povie sa o ňom, až keď sa nedarí. */
  let dlho = $state(false)
  $effect(() => {
    if (!stav.caka) return void (dlho = false)
    const casovac = setTimeout(() => (dlho = true), 4_000)
    return () => clearTimeout(casovac)
  })

  // Niekto z rodiny niečo pridal alebo prišiel čas pripomienky: lístok jemne bliká, kým sa ho človek nedotkne.
  const nove = $derived(!!stav.veci?.some((v) => v.nova && !v.odskrtnute) || !!stav.ulohy?.some((s) => s.veci.some((v) => (v.nova || v.teraz) && !v.odskrtnute)))
  let blikol = $state(0)
  $effect(() => {
    if (!nove) return
    blikol++
    const casovac = setInterval(() => blikol++, 7_000)
    return () => clearInterval(casovac)
  })

  // Prázdny papier by na ploche len preblikol; okno sa ukáže, až keď je na ňom obsah alebo veta, prečo chýba.
  const jeCo = $derived([stav.text, stav.veci, stav.ulohy, stav.dni, stav.citanie, stav.nejde, stav.hlavicka?.druh === 'nastenka' || stav.hlavicka?.druh === 'casti' ? stav.dlazdice : undefined].some((x) => x !== undefined))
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

<main class="listok pastel{stav.farba}" aria-label={stav.hlavicka?.meno || wtxt().listok.meno}>
  {#if nove}{#key blikol}<span class="blik" aria-hidden="true"></span>{/key}{/if}
  <span class="paska" aria-hidden="true"></span>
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
      {#if stav.hlavicka?.druh === 'poznamka'}
        <button class="tl" onclick={() => ((nastavenie = false), povedz({ co: 'pridajSubor' }))}><Ikona meno="plus" velkost={20} />{d.pridatSubor}</button>
        <p class="male tlmene">{d.lenTu}</p>
      {/if}
      <VyberFarby pastel farba={stav.farba} zmena={(farba) => povedz({ co: 'farba', farba })} />
      <VyberKresby />
      <div class="zvuk"><Prepinac nazov={wtxt().nastavenie.zvuk} zapnute={stav.zvuk} zmena={(ano) => povedz({ co: 'zvuk', ano })} /></div>
      <button class="tl" onclick={() => ((nastavenie = false), povedz({ co: 'otvor' }))}><Ikona meno="von" velkost={20} />{wtxt().listok.otvorit}</button>
      <button class="tl" onclick={() => ((nastavenie = false), povedz({ co: 'pridajDalsi' }))}><Ikona meno="plus" velkost={20} />{wtxt().listok.pridatDalsi}</button>
      {#if odstranitelne.length > 0}
        <button class="tl" onclick={() => (naozaj ? ((naozaj = nastavenie = false), povedz({ co: 'zmazDlazdice', ids: odstranitelne })) : (naozaj = true))}><Ikona meno="kos" velkost={20} />{naozaj ? d.naozaj : d.odstranitVsetky}</button>
      {/if}
      <button class="tl" onclick={() => povedz({ co: 'zlozVsetky' })}><Ikona meno="zavriet" velkost={20} />{wtxt().listok.zlozitVsetky}</button>
    </div>
  {/if}
  {#if stav.zlyhalo || dlho}
    <p class="chyba" role="alert">
      {stav.caka ? wtxt().listok.neulozene : txt().spolocne.nepodariloSa}
      {#if !stav.caka}<button class="tl-ikona" aria-label={txt().spolocne.zavrietOznam} onclick={() => (stav.zlyhalo = false)}><Ikona meno="zavriet" velkost={16} /></button>{/if}
    </p>
  {/if}
  {#if vetaDlazdice}<p class="chyba" role="alert">{vetaDlazdice}</p>{/if}
  {#if stav.hlavicka?.druh === 'zoznam'}
    <Nakup />
  {:else if stav.hlavicka?.druh === 'pripomienky'}
    <Ulohy />
  {:else if stav.hlavicka?.druh === 'dni'}
    <Dni />
  {:else if stav.hlavicka?.druh === 'recept' || stav.hlavicka?.druh === 'jedalnicek'}
    <Citanie />
  {:else if stav.hlavicka?.druh === 'casti'}
    <Casti />
  {:else if stav.hlavicka?.druh === 'nastenka'}
    {#await Promise.all([import('./Nastenka.svelte'), pripravNastenku()]) then [{ default: Nastenka }]}<Nastenka />{/await}
  {:else if stav.hlavicka}
    <!-- Editor je veľký, nákupný lístok ho nenačítava. -->
    {#await import('./Poznamka.svelte') then { default: Poznamka }}<Poznamka />{/await}
  {/if}
</main>

<style>
  .listok {
    /* Celý lístok je jeden nepriehľadný papier; vedľajší text a obrysy sú na ňom o stupeň výraznejšie, aby mali dosť kontrastu. */
    --papier: var(--f-listok);
    --papier-2: color-mix(in oklab, var(--f-listok) 90%, var(--text));
    --stlacene: color-mix(in oklab, var(--f-listok) 84%, var(--text));
    --linka: color-mix(in oklab, var(--f-listok) 84%, var(--text));
    --text-3: var(--text-2);
    --obrys: var(--text-2);
    --pole: var(--f-listok);
    --okraj: 34px;
    --vnutro: 12px;
    --dotyk: 30px;
    /* Lístok je malý, riadky má hustejšie než aplikácia. */
    --riadok: 27px;
    --rv: 2px;
    --stvorcek: 18px;
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100vh;
    overflow: hidden;
    background: var(--f-listok);
    font-size: var(--p-2);
  }
  :global([data-riadky='vysoke']) .listok {
    --riadok: 38px;
    --rv: 5px;
  }
  /* Svetlo zľava hore. Je vždy svetlejšie než papier (v noci tmavšie), preto kontrast písma len zvýši. */
  .listok::before {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(155deg, oklch(100% 0 0 / 0.55), transparent 46%);
    pointer-events: none;
  }
  :global([data-rezim='noc']) .listok::before {
    background: linear-gradient(155deg, transparent 40%, oklch(0% 0 0 / 0.22));
  }
  .listok > :global(*) {
    position: relative;
  }
  /* Kúsok ozdobnej lepiacej pásky, ktorou lístok drží na ploche. */
  .paska {
    position: absolute;
    top: -5px;
    left: calc(50% - 46px);
    width: 92px;
    height: 17px;
    background:
      radial-gradient(circle at 50% 50%, oklch(100% 0 0 / 0.75) 2px, transparent 2.6px) 0 1px / 13px 13px,
      color-mix(in oklab, var(--f-paska) 78%, var(--f-listok));
    box-shadow: 0 1px 2px oklch(0% 0 0 / 0.16);
    clip-path: polygon(0 0, 2% 18%, 0 34%, 2% 52%, 0 70%, 2% 86%, 0 100%, 100% 100%, 98% 84%, 100% 68%, 98% 50%, 100% 32%, 98% 16%, 100% 0);
    transform: rotate(-1.6deg);
    pointer-events: none;
  }
  .listok > .paska {
    position: absolute;
  }
  .listok > .blik {
    position: absolute;
    inset: 0;
    z-index: 2;
    box-shadow: inset 0 0 0 4px var(--f-paska), inset 0 0 46px 6px var(--f-paska);
    opacity: 0;
    pointer-events: none;
    animation: blik calc(var(--pohyb) * 5) ease-in-out 2;
  }
  @keyframes blik {
    50% {
      opacity: 0.85;
    }
  }
  .zvuk {
    width: 100%;
  }
  header {
    display: flex;
    align-items: center;
    padding: 10px 5px 0 0;
  }
  .tahadlo {
    display: flex;
    flex: 1;
    align-items: center;
    align-self: stretch;
    min-width: 0;
    min-height: 32px;
    cursor: grab;
    user-select: none;
    -webkit-user-select: none;
  }
  .uchyt {
    flex: none;
    width: 14px;
    height: 28px;
    padding: 3px 0;
    border: 0;
    border-radius: 6px;
    background: radial-gradient(circle, var(--obrys) 1.3px, transparent 1.8px) 50% 50% / 6px 6px;
    background-clip: content-box;
    cursor: grab;
    opacity: 0;
    transition: opacity var(--rychlo);
  }
  /* Bodky na chytenie nerušia, kým človek nejde lístok presúvať. */
  .tahadlo:hover .uchyt,
  .uchyt:focus-visible {
    opacity: 1;
  }
  header .tl-ikona {
    color: var(--text-2);
  }
  h1 {
    overflow: hidden;
    padding: 0 6px 0 0;
    font-size: 1.12rem;
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: -0.01em;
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
