<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  let { kroky }: { kroky: readonly string[] } = $props()
</script>

<ol>
  {#each kroky as k, i (i)}<li><span aria-hidden="true">{i + 1}</span>{k}</li>{/each}
</ol>

<style>
  ol {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-3);
  }
  li {
    display: flex;
    align-items: center;
    gap: var(--m-3);
    text-align: left;
  }
  span {
    display: grid;
    flex: none;
    place-items: center;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: var(--pero-jemne);
    color: var(--pero);
    font-weight: 640;
  }
</style>
