<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zošity ako na poličke: farebná obálka a biely štítok s názvom, aký poznáš zo školy. -->
<script lang="ts">
  import type { Zosit } from '@poznamkovnik/jadro'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { farbaZosita, nazovZosita } from './logika'

  let {
    zosity,
    pocty,
    vybrany,
    vyber,
    novy,
  }: {
    zosity: readonly Zosit[]
    pocty: ReadonlyMap<string, number>
    vybrany: string | undefined
    vyber: (id: string | undefined) => void
    novy: () => void
  } = $props()
</script>

<ul aria-label={txt().poznamky.zosity}>
  {#each zosity as z (z.id)}
    {@const n = pocty.get(z.id) ?? 0}
    <li>
      <button class="zosit f{farbaZosita(z)}" aria-pressed={vybrany === z.id} onclick={() => vyber(vybrany === z.id ? undefined : z.id)}>
        <span class="stitok">
          <span class="nazov">{nazovZosita(z, txt())}</span>
          <span class="pocet cisla" aria-label={txt().poznamky.pocet(n)}>{n}</span>
        </span>
      </button>
    </li>
  {/each}
  <li><button class="novy" onclick={novy}><Ikona meno="plus" /><span>{txt().poznamky.novyZosit}</span></button></li>
</ul>

<style>
  ul {
    display: flex;
    gap: 10px;
    margin: 0 calc(-1 * var(--kraj));
    padding: 6px var(--kraj) 12px;
    overflow-x: auto;
    scrollbar-width: none;
    scroll-padding: var(--kraj);
  }
  li {
    flex: none;
  }
  button {
    position: relative;
    display: block;
    width: 6rem;
    height: 7rem;
    padding: 0;
    border: 0;
    border-radius: 3px 9px 9px 3px;
  }
  .zosit {
    background: var(--obalka);
    filter: brightness(var(--jas-obalky));
    transition: transform var(--pohyb) var(--krivka);
  }
  /* Chrbát zošita */
  .zosit::before {
    content: '';
    position: absolute;
    inset: 0 auto 0 0;
    width: 9px;
    border-radius: 3px 0 0 3px;
    background: oklch(15% 0.03 262 / 0.24);
  }
  .stitok {
    position: absolute;
    top: 18px;
    right: 9px;
    left: 18px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    height: 3.75rem;
    padding: 6px 7px 4px;
    border-radius: 3px;
    background: #fff;
    color: oklch(25% 0.05 262);
    text-align: left;
  }
  .nazov {
    display: -webkit-box;
    flex: none;
    overflow: hidden;
    font-size: 0.84rem;
    font-weight: 700;
    line-height: 1.15;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow-wrap: anywhere;
  }
  .pocet {
    padding-top: 2px;
    border-top: 1.5px solid oklch(74% 0.135 18);
    color: oklch(45% 0.03 262);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.2;
  }
  /* Vybraný zošit je vytiahnutý z police */
  .zosit[aria-pressed='true'] {
    transform: translateY(-5px);
    box-shadow:
      0 0 0 3px var(--stol),
      0 0 0 6px var(--pero);
  }
  .novy {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    border: 2px dashed var(--obrys);
    background: none;
    color: var(--text-2);
    font-size: 0.8125rem;
    font-weight: 600;
    line-height: 1.2;
  }
  .novy:hover {
    background: var(--stlacene);
  }
  @media (min-width: 900px) {
    /* Myš sa do strany posúva ťažko, preto sa zošity na počítači zalomia. */
    ul {
      flex-wrap: wrap;
      gap: 12px 10px;
    }
    li:not(:last-child) {
      flex: 0 0 calc((100% - 30px) / 4);
    }
    .zosit {
      width: 100%;
      height: 6.125rem;
    }
    .stitok {
      top: 14px;
      right: 7px;
      left: 16px;
      height: 3.5rem;
    }
    .novy {
      flex-direction: row;
      width: auto;
      height: 40px;
      padding: 0 14px 0 10px;
      border-radius: 999px;
      border-width: 1.5px;
    }
  }
  .f0 { --obalka: var(--f0); }
  .f1 { --obalka: var(--f1); }
  .f2 { --obalka: var(--f2); }
  .f3 { --obalka: var(--f3); }
  .f4 { --obalka: var(--f4); }
  .f5 { --obalka: var(--f5); }
  .f6 { --obalka: var(--f6); }
  .f7 { --obalka: var(--f7); }
</style>
