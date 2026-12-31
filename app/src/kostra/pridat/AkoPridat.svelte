<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- „Ako sem niečo pridať“: tri vety podľa zariadenia, na prázdnej nástenke. -->
<script lang="ts">
  import { akoPridat } from './navod'
  import { pdtxt } from './texty.svelte'
</script>

<section>
  <h2>{pdtxt().ako}</h2>
  <ol>
    {#each akoPridat() as veta, i (i)}<li>{veta}</li>{/each}
  </ol>
</section>

<style>
  section {
    max-width: 30rem;
    margin: var(--m-3) auto 0;
    padding: 14px 18px 16px;
    border-radius: 16px;
    background: var(--papier-2);
  }
  h2 {
    margin: 0 0 8px;
    font-size: var(--p-3);
  }
  ol {
    display: grid;
    margin: 0;
    padding: 0;
    counter-reset: krok;
    gap: 8px;
    line-height: 1.4;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: 1.6rem minmax(0, 1fr);
    align-items: baseline;
    counter-increment: krok;
    gap: 8px;
  }
  li::before {
    border-radius: 999px;
    background: var(--pero-jemne);
    color: var(--pero);
    content: counter(krok);
    font-weight: 640;
    line-height: 1.6rem;
    text-align: center;
  }
</style>
