<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Krátka správa nad doskou („Počítač: pas“). Rodič má position: relative. -->
<script lang="ts">
  let { text, dole = false }: { text: string; /** Pri spodnom okraji; po chvíli ustúpi, aby nezakrývala kamene. */ dole?: boolean } = $props()
</script>

{#key text}<p class:dole role="status">{text}</p>{/key}

<style>
  p {
    position: absolute;
    top: 3%;
    left: 50%;
    z-index: 25;
    width: max-content;
    max-width: 92%;
    padding: 9px 16px;
    border-radius: 18px;
    background: rgb(30 20 12 / 0.88);
    box-shadow: 0 6px 18px rgb(20 10 0 / 0.4);
    color: #fff6e6;
    font-size: var(--p-2);
    font-weight: 600;
    line-height: 1.3;
    text-align: center;
    pointer-events: none;
    transform: translateX(-50%);
    animation: priplav calc(var(--pohyb) * 1.2) var(--krivka);
  }
  .dole {
    top: auto;
    bottom: 6%;
    animation: priplav calc(var(--pohyb) * 1.2) var(--krivka), zmizni calc(var(--pohyb) * 2) 6s forwards;
  }
  @keyframes zmizni {
    to {
      opacity: 0;
    }
  }
  @keyframes priplav {
    from {
      opacity: 0;
      transform: translate(-50%, -12px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    p {
      animation-name: none;
    }
    .dole {
      animation: zmizni 0s 6s forwards;
    }
  }
</style>
