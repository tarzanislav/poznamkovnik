<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Značka príkazu: rovnaká na poličke aj v programe. -->
<script lang="ts" module>
  import type { Druh } from './program'

  const CESTY: Readonly<Record<Druh | 'def', string>> = {
    dopredu: 'M12 19.5V5M6 10.8 12 4.8l6 6',
    vlavo: 'M18.5 19v-4.5a5 5 0 0 0-5-5H5.5M9.8 4.8 5 9.5l4.8 4.7',
    vpravo: 'M5.5 19v-4.5a5 5 0 0 1 5-5h8M14.2 4.8 19 9.5l-4.8 4.7',
    vezmi: 'M12 15V4.5M7.5 8.8 12 4.3l4.5 4.5M4.8 14.5v3.2a2 2 0 0 0 2 2h10.4a2 2 0 0 0 2-2v-3.2',
    vloz: 'M12 3.8v10.5M7.5 10 12 14.5l4.5-4.5M4.8 14.5v3.2a2 2 0 0 0 2 2h10.4a2 2 0 0 0 2-2v-3.2',
    otvor: 'M8 15.8a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 11.8h8.2M17 12v3.6M20.2 12v2.6',
    opakuj: 'M19 9.5A7.6 7.6 0 0 0 5.3 8.2M5 14.5a7.6 7.6 0 0 0 13.7 1.3M5.3 3.8v4.5h4.5M18.7 20.2v-4.5h-4.5',
    kym: 'M19 9.5A7.6 7.6 0 0 0 5.3 8.2M5 14.5a7.6 7.6 0 0 0 13.7 1.3M5.3 3.8v4.5h4.5M18.7 20.2v-4.5h-4.5M12 11.9v.2',
    ak: 'M12 20.5v-7M12 13.5 6 7.5M12 13.5l6-6M6 12V7h5M18 7.5v.1',
    akinak: 'M12 20.5v-7M12 13.5 6 7.5M12 13.5l6-6M5.7 11.5V7h4.5M18.3 11.5V7h-4.5',
    zavolaj: 'm12 3.8 2.5 5.3 5.7.8-4.1 4.1 1 5.8-5.1-2.8-5.1 2.8 1-5.8-4.1-4.1 5.7-.8L12 3.8Z',
    def: 'm12 3.8 2.5 5.3 5.7.8-4.1 4.1 1 5.8-5.1-2.8-5.1 2.8 1-5.8-4.1-4.1 5.7-.8L12 3.8Z',
    nula: 'M12 5c-2.8 0-4.3 2.6-4.3 7s1.5 7 4.3 7 4.3-2.6 4.3-7-1.5-7-4.3-7Z',
    plus: 'M4.5 12h8M8.5 8v8M16 8.5l3-2.3V18',
  }
</script>

<script lang="ts">
  let { druh, velkost = 22 }: { druh: Druh | 'def'; velkost?: number } = $props()
</script>

<svg width={velkost} height={velkost} viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={CESTY[druh]} /></svg>

<style>
  svg {
    display: block;
    flex: none;
  }
  path {
    fill: none;
    stroke: currentColor;
    stroke-width: 2.3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
