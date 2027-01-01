<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kameň do Go: čierny je z bridlice (matný, s mäkkým leskom), biely zo skla (svetlo ním prechádza). -->
<script lang="ts">
  let { f }: { f: number } = $props()
</script>

<span class="k" class:biely={f === 2}></span>

<style>
  .k {
    position: absolute;
    inset: 3.5%;
    border-radius: 50%;
    background:
      radial-gradient(circle at 31% 25%, rgb(255 255 255 / 0.62), rgb(255 255 255 / 0.16) 15%, transparent 33%),
      radial-gradient(circle at 70% 82%, rgb(150 180 210 / 0.34), transparent 33%),
      radial-gradient(circle at 42% 36%, #5d6670, #2f353c 46%, #14171b 86%, #0b0d10);
    box-shadow: inset 0 0 0 0.5px rgb(0 0 0 / 0.6);
  }
  .biely {
    background:
      radial-gradient(circle at 30% 24%, #fff 0 7%, rgb(255 255 255 / 0) 24%),
      radial-gradient(circle at 70% 80%, rgb(255 255 255 / 0.95), rgb(255 255 255 / 0) 42%),
      radial-gradient(circle at 42% 36%, #fbfdfe, #e4ecf0 52%, #b6c6cf 86%, #93a7b3);
    box-shadow: inset 0 0 0 0.5px rgb(70 95 110 / 0.5);
  }
</style>
