<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Písanie programu v Pythone. Dá sa písať klávesnicou aj len tlačidlami: celé riadky pribúdajú so správnym odsadením,
     podmienka a číslo nahradia to, na čom stojí kurzor. Farby slov sú pod priehľadným textom poľa. -->
<script lang="ts">
  import { tick, type Snippet, untrack } from 'svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { htxt } from '../texty.svelte'
  import { zahraj } from '../zvuky.svelte'
  import { dopln, odsad, type Pole, vlozRiadok, vymaz } from './pisanie'
  import Zvyraznene from './Zvyraznene.svelte'

  let { text, zmena, upravuje, aktivny, zly, naUpravu, spusti, sprava }: {
    text: string
    zmena: (t: string) => void
    upravuje: boolean
    /** Číslo riadka, ktorý sa vykonáva. */
    aktivny: number | undefined
    zly: number | undefined
    naUpravu: () => void
    /** Ctrl a Enter. */
    spusti: () => void
    sprava: Snippet
  } = $props()

  const t = $derived(htxt().robot)
  /** Na dotykovej obrazovke sa klávesnica telefónu neotvorí, kým si ju človek nevypýta: zakryla by ostrov. */
  const dotyk = matchMedia('(pointer: coarse)').matches
  let klavesnica = $state(!dotyk)
  let pole = $state<HTMLTextAreaElement>()
  let posunX = $state(0)
  let posunY = $state(0)
  const riadky = $derived(text.split('\n'))
  let kdeJe = $state(0)
  let naposledyCislo = -1

  const RIADKY = ['forward()', 'turn_left()', 'turn_right()', 'take()', 'drop()', 'open_gate()', 'for i in range(3):', 'while path_ahead():', 'if path_ahead():', 'elif path_left():', 'else:', 'def move():', 'n = 0', 'n = n + 1'] as const
  const PODMIENKY = ['path_ahead()', 'path_left()', 'path_right()', 'item_here()', 'at_goal()', 'gate_ahead()', 'gears()', 'not ', ' and ', ' or '] as const
  const ZNAKY = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'n', '<', '>', '<=', '>=', '==', '+', '-', '=', '(', ')', ':'] as const

  const teraz = (): Pole => ({ text, od: pole!.selectionStart, po: pole!.selectionEnd })
  async function daj(nove: Pole, zvuk = true) {
    if (!upravuje) return naUpravu()
    if (zvuk) zahraj('poloz')
    zmena(nove.text)
    await tick()
    pole!.setSelectionRange(nove.od, nove.po)
    kdeJe = nove.od
    // Na dotyku pole fokus nedostane, aby klávesnica nevyskočila; kurzor ukazuje vyznačený riadok.
    if (klavesnica) pole!.focus({ preventScroll: true })
    ukazRiadok(nove.text.slice(0, nove.od).split('\n').length)
  }
  const ukazRiadok = (r: number) => {
    const [hore, v] = [(r - 1) * 26, pole!.clientHeight]
    if (hore < pole!.scrollTop) pole!.scrollTop = hore
    else if (hore + 40 > pole!.scrollTop + v) pole!.scrollTop = hore + 40 - v
  }
  function znak(z: string) {
    const p = teraz()
    void daj(dopln(p, z, naposledyCislo === p.od))
    naposledyCislo = /^\d$/.test(z) ? -2 : -1
    if (naposledyCislo === -2) void tick().then(() => (naposledyCislo = pole!.selectionStart))
  }
  function klaves(e: KeyboardEvent) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      spusti()
    } else if (e.key === 'Tab' && !unik) {
      e.preventDefault()
      void daj(odsad(teraz(), e.shiftKey ? -1 : 1), false)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      void daj(vlozRiadok(teraz(), '', true), false)
    } else if (e.key === 'Backspace' && pole!.selectionStart === pole!.selectionEnd) {
      e.preventDefault()
      void daj(vymaz(teraz()), false)
    }
    // Esc a potom Tab odíde z poľa, aby v ňom klávesnica neuviazla.
    unik = e.key === 'Escape'
  }
  let unik = false
  $effect(() => {
    const r = aktivny ?? zly
    if (r) untrack(() => ukazRiadok(r))
  })
  const kurzorRiadok = $derived(text.slice(0, kdeJe).split('\n').length)
</script>

<div class="pisanie">
  <div class="okno">
    <div class="cisla" aria-hidden="true" style:transform="translateY({-posunY}px)">{#each riadky as _, i (i)}<span class:zle={zly === i + 1}>{i + 1}</span>{/each}</div>
    <div class="papier">
      <div class="podklad" aria-hidden="true" style:transform="translate({-posunX}px, {-posunY}px)">
        {#each riadky as r, i (i)}<div class="radok" class:teraz={aktivny === i + 1} class:zly={zly === i + 1} class:tu={upravuje && !klavesnica && kurzorRiadok === i + 1}><Zvyraznene text={r} /></div>{/each}
      </div>
      <textarea
        bind:this={pole}
        value={text}
        aria-label={t.program}
        aria-describedby="z-pola"
        readonly={!upravuje}
        inputmode={klavesnica ? 'text' : 'none'}
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        wrap="off"
        oninput={(e) => (zmena(e.currentTarget.value), (kdeJe = e.currentTarget.selectionStart))}
        onkeydown={klaves}
        onclick={() => (upravuje ? undefined : naUpravu())}
        onselect={(e) => (kdeJe = e.currentTarget.selectionStart)}
        onpointerup={() => setTimeout(() => pole && (kdeJe = pole.selectionStart))}
        onkeyup={(e) => (kdeJe = e.currentTarget.selectionStart)}
        onscroll={(e) => ((posunX = e.currentTarget.scrollLeft), (posunY = e.currentTarget.scrollTop))}></textarea>
    </div>
  </div>
</div>

<p class="len-citacka" id="z-pola">{t.zPola}</p>
<div class="spodok">
  <div class="klavesy" class:skryta={!upravuje} inert={!upravuje}>
    <div class="posuv" style:order="1">
      <div class="rad" role="group" aria-label={t.prikazy}>{#each RIADKY as r (r)}<button type="button" class="riadkove" onclick={() => daj(vlozRiadok(teraz(), r))}>{r}</button>{/each}</div>
      <div class="rad" role="group" aria-label={t.podmienka}>{#each PODMIENKY as p (p)}<button type="button" class="ked" onclick={() => daj(dopln(teraz(), p))}>{p.trim()}</button>{/each}{#each ZNAKY as z (z)}<button type="button" class="znak" onclick={() => znak(z)}>{z}</button>{/each}</div>
    </div>
    <div class="uprava">
      <button type="button" aria-label={t.odsadenieMenej} onclick={() => daj(odsad(teraz(), -1))}><svg viewBox="0 0 24 24"><path d="M19 6H5M19 18H5M19 12h-7M8.5 9 5.5 12l3 3" /></svg></button>
      <button type="button" aria-label={t.odsadenieViac} onclick={() => daj(odsad(teraz(), 1))}><svg viewBox="0 0 24 24"><path d="M19 6H5M19 18H5M19 12h-7M5.5 9l3 3-3 3" /></svg></button>
      <button type="button" aria-label={t.novyRiadok} onclick={() => daj(vlozRiadok(teraz(), '', true))}><svg viewBox="0 0 24 24"><path d="M19 6v6.5H6M9.5 8.5l-4 4 4 4" /></svg></button>
      <button type="button" aria-label={t.zmazat} onclick={() => daj(vymaz(teraz()))}><svg viewBox="0 0 24 24"><path d="M9 6h10.5v12H9l-5-6 5-6ZM12 9.8l4.4 4.4M16.4 9.8 12 14.2" /></svg></button>
      <button type="button" aria-label={t.klavesnica} aria-pressed={klavesnica} onclick={() => ((klavesnica = !klavesnica), void tick().then(() => (klavesnica ? pole!.focus() : pole!.blur())))}><IkonaHry meno="ceruzka" /></button>
    </div>
  </div>
  {#if !upravuje}<div class="sprava">{@render sprava()}</div>{/if}
</div>

<style>
  .pisanie {
    display: flex;
    flex: 1;
    min-height: 0;
    padding: 4px 6px 6px;
  }
  .okno {
    display: flex;
    flex: 1;
    min-width: 0;
    overflow: hidden;
    border-radius: 14px;
    background: var(--papier-2);
    box-shadow: var(--vtlacene);
    font: 500 1rem / 26px ui-monospace, 'Cascadia Mono', Consolas, Menlo, 'Roboto Mono', monospace;
  }
  .cisla {
    flex: none;
    width: 34px;
    padding: 8px 8px 8px 0;
    color: var(--text-3);
    font-size: 0.8125rem;
    text-align: right;
  }
  .cisla span {
    display: block;
    height: 26px;
  }
  .zle {
    color: var(--chyba);
    font-weight: 750;
  }
  .papier {
    position: relative;
    flex: 1;
    min-width: 0;
    overflow: hidden;
  }
  .podklad {
    position: absolute;
    inset: 0 auto auto 0;
    min-width: 100%;
    padding: 8px 0 40px;
    pointer-events: none;
  }
  .radok {
    height: 26px;
    padding: 0 8px;
    border-radius: 7px;
    color: var(--text);
    white-space: pre;
  }
  .tu {
    background: color-mix(in oklab, var(--pero) 15%, transparent);
  }
  .teraz {
    background: oklch(84% calc(0.16 * var(--cs)) 92);
    color: #1f2325;
  }
  .zly {
    background: color-mix(in oklab, oklch(62% calc(0.2 * var(--cs)) 28) 34%, var(--papier));
  }
  textarea {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    padding: 8px 8px 40px;
    border: 0;
    background: none;
    color: transparent;
    caret-color: var(--text);
    font: inherit;
    line-height: 26px;
    white-space: pre;
    resize: none;
    overscroll-behavior: contain;
  }
  textarea:focus-visible {
    outline: 3px solid var(--pero);
    outline-offset: -3px;
    border-radius: 12px;
  }
  .spodok {
    position: relative;
    flex: none;
  }
  .klavesy {
    display: grid;
    gap: 6px;
    padding: 2px 0 4px;
  }
  /* Kým robot beží, polička ustúpi a program má viac miesta. */
  .skryta {
    display: none;
  }
  .posuv {
    display: grid;
    gap: 6px;
  }
  .rad {
    display: flex;
    gap: 6px;
    padding: 2px 2px 4px;
    overflow: auto hidden;
    scrollbar-width: none;
  }
  button {
    display: grid;
    flex: none;
    place-items: center;
    min-width: 44px;
    height: 44px;
    padding: 0 12px;
    border: 0;
    border-radius: 12px;
    background: var(--lesk), var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text);
    font: 600 0.9375rem / 1 ui-monospace, 'Cascadia Mono', Consolas, Menlo, 'Roboto Mono', monospace;
    white-space: nowrap;
  }
  button:active {
    box-shadow: var(--vtlacene);
    transform: translateY(1px);
  }
  .riadkove {
    border-left: 4px solid oklch(58% calc(0.13 * var(--cs)) 245);
  }
  .ked {
    border-left: 4px solid oklch(58% calc(0.16 * var(--cs)) 302);
  }
  .znak {
    padding: 0 8px;
  }
  .uprava {
    display: flex;
    gap: 6px;
    padding: 0 2px;
  }
  .uprava button {
    flex: 1;
    min-width: 0;
    padding: 0;
  }
  .uprava [aria-pressed='true'] {
    background: var(--lesk-pera), var(--pero);
    color: var(--na-pere);
  }
  .uprava svg {
    width: 24px;
    height: 24px;
  }
  .uprava path {
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .sprava {
    display: grid;
    min-height: 64px;
  }
  /* Na nízkej obrazovke sú všetky tlačidlá v jednom posúvanom rade, aby ostalo miesto na text. */
  @container uloha (max-height: 560px) {
    .klavesy {
      grid-auto-flow: column;
      justify-content: start;
      overflow: auto hidden;
      scrollbar-width: none;
    }
    .posuv {
      grid-auto-flow: column;
    }
    .rad {
      overflow: visible;
    }
    .uprava {
      grid-row: 1;
      padding: 2px 0 4px 2px;
    }
    .uprava button {
      flex: none;
      width: 46px;
    }
  }
</style>
