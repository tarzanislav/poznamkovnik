<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Omaľovánka ako vektor: ostrá na každom displeji. Bez `vyber` je to len náhľad vo výbere. -->
<script lang="ts">
  import { htxt } from '../texty.svelte'
  import { DUHA, farba, V_SADE } from '../tvorive/farby'
  import { type Mandala, PAPIER, podPrstom, susedna, type Vyplne } from './vzory'
  import { CIARY } from './obraz'

  let { m, vyplne, noc, vyber }: { m: Mandala; vyplne: Vyplne; noc: boolean; vyber?: (plocha: number, x: number, y: number) => void } = $props()

  const t = $derived(htxt().tvorive)
  const c = $derived(CIARY[noc ? 'noc' : 'den'])
  let svg = $state<SVGSVGElement>()
  /** Plôška, na ktorej stoja šípky; Tab zastaví len na nej. */
  let kurzor = $state(0)

  const menoFarby = (f: number) => (f === 0 ? t.prazdna : f >= DUHA ? t.duha : t.farby[`f${(f - 1) % V_SADE === V_SADE - 1 ? V_SADE - 2 + Math.ceil(f / V_SADE) : (f - 1) % V_SADE}` as keyof typeof t.farby])
  const popis = (i: number) => {
    const p = m.plosky[i]!
    const k = m.kruhy[p.kruh]!
    return `${t.ploska(String(p.kruh + 1), k.drobne ? t.vsetkyNaraz : `${p.vKruhu + 1}/${k.pocet}`)}, ${menoFarby(vyplne[i]!)}`
  }

  function tukni(e: MouseEvent) {
    const o = svg!.getBoundingClientRect()
    // Ťuknutie z čítačky obrazovky nemá miesto, len cieľ.
    const ciel = (e.target as Element).getAttribute('data-i')
    const os = (v: number) => (v * 2 - 1) * PAPIER
    const i = e.detail === 0 && ciel !== null ? Number(ciel) : podPrstom(m, os((e.clientX - o.left) / o.width), os((e.clientY - o.top) / o.height))
    if (i === undefined) return
    kurzor = i
    vyber!(i, e.clientX, e.clientY)
  }
  function klaves(e: KeyboardEvent) {
    const kam = ({ ArrowLeft: 'vlavo', ArrowRight: 'vpravo', ArrowUp: 'hore', ArrowDown: 'dole' } as const)[e.key]
    if (kam) {
      kurzor = susedna(m, kurzor, kam)
      svg!.querySelector<SVGPathElement>(`[data-i="${kurzor}"]`)?.focus({ preventScroll: true })
    } else if (e.key === 'Enter' || e.key === ' ') {
      const r = svg!.querySelector(`[data-i="${kurzor}"]`)!.getBoundingClientRect()
      vyber!(kurzor, r.left + r.width / 2, r.top + r.height / 2)
    } else return
    e.preventDefault()
  }
</script>

{#if vyber}
  <!-- Ťuknutia rieši celý obrázok naraz, aby sa dala trafiť aj drobná guľôčka. -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <svg class="zive" bind:this={svg} viewBox="{-PAPIER} {-PAPIER} {2 * PAPIER} {2 * PAPIER}" role="group" aria-label={t.obrazok} stroke={c.ciara} stroke-width={c.hrubka} onclick={tukni} onkeydown={klaves}>
    {#each m.plosky as p, i (i)}<path d={p.d} fill={vyplne[i] ? farba(vyplne[i]!, noc) : c.prazdna} role="button" tabindex={i === kurzor ? 0 : -1} aria-label={popis(i)} data-i={i} />{/each}
    <path class="vyber" d={m.plosky[kurzor]!.d} />
  </svg>
{:else}
  <svg viewBox="{-PAPIER} {-PAPIER} {2 * PAPIER} {2 * PAPIER}" aria-hidden="true" stroke={c.ciara} stroke-width={c.hrubka * 1.3}>
    {#each m.plosky as p, i (i)}<path d={p.d} fill={vyplne[i] ? farba(vyplne[i]!, noc) : c.prazdna} />{/each}
  </svg>
{/if}

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
    stroke-linejoin: round;
  }
  .zive {
    cursor: pointer;
    touch-action: manipulation;
  }
  .zive path {
    /* Obdĺžnik okolo plôšky by mýlil, fokus ukazuje jej obrys (.vyber). */
    outline-color: transparent;
    transition: fill var(--rychlo) var(--krivka);
  }
  .vyber {
    display: none;
    fill: none;
    stroke: #fff;
    stroke-width: 26;
    paint-order: stroke;
    filter: drop-shadow(0 0 1px #000) drop-shadow(0 0 2px #000);
    pointer-events: none;
  }
  .zive:has(:focus-visible) .vyber {
    display: block;
  }
</style>
