<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zošity: pokojná dlaždica s malým zošitom vo farbe z jednej harmónie. Farba je len v znaku, nie v celej ploche. -->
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
        <svg viewBox="0 0 26 34" aria-hidden="true"><path class="obalka" d="M3 1h18a4 4 0 0 1 4 4v24a4 4 0 0 1-4 4H3a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2Z" /><path class="chrbat" d="M3 1h3v32H3a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2Z" /><rect class="stitok" x="10" y="8" width="10" height="7" rx="1.5" /></svg>
        <span class="text">
          <span class="nazov">{nazovZosita(z, txt())}</span>
          <span class="pocet cisla"><span aria-hidden="true">{n}</span><span class="len-citacka">{txt().poznamky.pocet(n)}</span></span>
        </span>
      </button>
    </li>
  {/each}
  <li><button class="novy" onclick={novy}><Ikona meno="plus" /><span>{txt().poznamky.novyZosit}</span></button></li>
</ul>

<style>
  ul {
    display: flex;
    gap: 8px;
    margin: 0 calc(-1 * var(--kraj));
    padding: 0 var(--kraj) 16px;
    overflow-x: auto;
    scrollbar-width: none;
    scroll-padding: var(--kraj);
  }
  li {
    flex: none;
  }
  button {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 56px;
    padding: 0 18px 0 12px;
    border: 0;
    border-radius: var(--r-ovladac);
    background: var(--pole);
    color: var(--text);
    text-align: left;
    box-shadow: var(--hrana), var(--tien-1);
  }
  svg {
    flex: none;
    width: 24px;
    height: 32px;
  }
  .obalka {
    fill: var(--f-chrbat);
  }
  .chrbat {
    fill: oklch(15% 0.01 260 / 0.22);
  }
  .stitok {
    fill: oklch(100% 0 0 / 0.86);
  }
  .text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .nazov {
    overflow: hidden;
    font-size: var(--p-2);
    font-weight: 590;
    line-height: 1.3;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .pocet {
    position: relative;
    color: var(--text-3);
    font-size: var(--p-1);
    line-height: 1.25;
  }
  .zosit[aria-pressed='true'] {
    background: var(--lesk-pera), var(--pero);
    color: var(--na-pere);
  }
  .zosit[aria-pressed='true'] .pocet {
    color: inherit;
  }
  .novy {
    gap: 6px;
    padding: 0 16px 0 12px;
    background: none;
    color: var(--text-2);
    font-size: var(--p-2);
    font-weight: 550;
    box-shadow: none;
  }
  .novy:hover {
    background: var(--stlacene);
  }
  @media (min-width: 900px) {
    /* Myš sa do strany posúva ťažko, preto sa zošity na počítači zalomia. */
    ul {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    button {
      width: 100%;
    }
  }
</style>
