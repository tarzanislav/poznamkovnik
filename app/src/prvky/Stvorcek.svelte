<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Štvorček na odškrtnutie na okraji riadka. Je len obraz; rola a stav patria tlačidlu okolo neho. -->
<script lang="ts">
  let { zaskrtnuty }: { zaskrtnuty: boolean } = $props()
</script>

<span class="stvorcek" class:zaskrtnuty><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.6 4.6 4.6L19 7.4" /></svg></span>

<style>
  .stvorcek {
    display: grid;
    place-items: center;
    justify-self: start;
    width: var(--stvorcek, 28px);
    height: var(--stvorcek, 28px);
    margin-left: var(--vnutro);
    border: 1.75px solid var(--obrys);
    border-radius: 8px;
    transition:
      background-color var(--rychlo),
      border-color var(--rychlo);
  }
  svg {
    width: 23px;
    height: 23px;
  }
  path {
    fill: none;
    stroke: var(--na-pere);
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-dasharray: 22;
    stroke-dashoffset: 22;
  }
  .zaskrtnuty {
    border-color: var(--pero);
    background: var(--pero);
  }
  .zaskrtnuty path {
    stroke-dashoffset: 0;
    transition: stroke-dashoffset var(--pohyb) var(--krivka);
  }
</style>
