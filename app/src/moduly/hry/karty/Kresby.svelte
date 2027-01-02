<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kresby kariet, raz na stole; každá karta si z nich berie cez <use>. Farby figúr idú z premenných karty
     (--l1 látka, --l2 tieň látky), takže srdcový aj pikový kráľ sú tá istá kresba v inom kabáte. -->
<script lang="ts" module>
  // Len kresby, žiadny kód.
</script>

<svg width="0" height="0" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="kk-cervena" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#f4525b" /><stop offset="0.55" stop-color="#d62839" /><stop offset="1" stop-color="#a5152b" /></linearGradient>
    <linearGradient id="kk-tmava" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#4b5a78" /><stop offset="0.5" stop-color="#27324a" /><stop offset="1" stop-color="#131a2b" /></linearGradient>
    <linearGradient id="kk-zlato" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a3" /><stop offset="0.5" stop-color="#f3bf4a" /><stop offset="1" stop-color="#c98a1f" /></linearGradient>
    <linearGradient id="kk-plet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2c6" /><stop offset="1" stop-color="#f3bf98" /></linearGradient>

    <!-- farby v štvorci 24 × 24 -->
    <symbol id="kk-f0" viewBox="0 0 24 24"><path d="M12 21.6C5.6 16.8 1.8 13 1.8 8.5 1.8 5.2 4.2 2.8 7.2 2.8c2 0 3.8 1.1 4.8 2.9 1-1.8 2.8-2.9 4.8-2.9 3 0 5.4 2.4 5.4 5.7 0 4.5-3.8 8.3-10.2 13.1Z" fill="url(#kk-cervena)" /><path d="M4.3 8.4c0-2 1.3-3.4 3-3.5" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity="0.6" /></symbol>
    <symbol id="kk-f1" viewBox="0 0 24 24"><path d="M12 1.4c1.8 3.9 4.6 7.5 8.2 10.6-3.6 3.1-6.4 6.7-8.2 10.6-1.8-3.9-4.6-7.5-8.2-10.6C7.4 8.9 10.2 5.3 12 1.4Z" fill="url(#kk-cervena)" /><path d="M6.7 11.7c1.7-1.5 3.2-3.2 4.4-5" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity="0.6" /></symbol>
    <symbol id="kk-f2" viewBox="0 0 24 24"><path d="M12 1.9a4.9 4.9 0 0 1 4.3 7.3 5 5 0 1 1-3.2 8.1c.1 2 .9 3.6 2.5 4.9H8.4c1.6-1.3 2.4-2.9 2.5-4.9a5 5 0 1 1-3.2-8.1A4.9 4.9 0 0 1 12 1.9Z" fill="url(#kk-tmava)" /><path d="M9.3 6.5c.1-1.3 1-2.2 2.2-2.4" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity="0.45" /></symbol>
    <symbol id="kk-f3" viewBox="0 0 24 24"><path d="M12 1.5c1.9 4 9.7 7.4 9.7 12.6 0 2.9-2.2 4.7-4.7 4.7-1.7 0-3-.8-3.9-2 .1 2.2.9 4 2.5 5.4H8.4c1.6-1.4 2.4-3.2 2.5-5.4-.9 1.2-2.2 2-3.9 2-2.5 0-4.7-1.8-4.7-4.7C2.3 8.9 10.1 5.5 12 1.5Z" fill="url(#kk-tmava)" /><path d="M4.7 13.6c.2-1.5 1.6-2.9 3.2-4.3" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity="0.45" /></symbol>

    <!-- Figúry: poprsie 100 × 96, dole ho odreže okraj karty. -->
    <symbol id="kk-j" viewBox="0 0 100 96">
      <path d="M6 96c1-20 17-28 44-28s43 8 44 28Z" fill="var(--l1)" /><path d="M50 68c-9 0-17 1-23 3l23 25 23-25c-6-2-14-3-23-3Z" fill="#fff6e4" /><path d="m50 96-14-24 14 5 14-5Z" fill="var(--l2)" /><circle cx="50" cy="84" r="3" fill="url(#kk-zlato)" />
      <path d="M27 40c-4 16-3 27 3 31 4 2 9 0 10-4h20c1 4 6 6 10 4 6-4 7-15 3-31Z" fill="#a8622c" /><path d="M42 58h16v10c0 5-16 5-16 0Z" fill="#e9ad84" />
      <path d="M31 38c0 18 7 27 19 27s19-9 19-27c0-9-38-9-38 0Z" fill="url(#kk-plet)" />
      <path d="M30 42c1-9 6-13 13-13 9 0 11 4 27 4v8c-9 0-16-2-22-6-6 6-11 7-18 7Z" fill="#a8622c" />
      <path d="M22 31C21 14 36 4 54 5c17 1 26 11 26 25-10-5-17-6-28-6-12 0-20 2-30 7Z" fill="var(--l1)" /><path d="M21 33c9-6 19-8 31-8s20 2 29 7l-1 5c-9-5-17-6-28-6s-21 2-30 7Z" fill="url(#kk-zlato)" />
      <path d="M71 24C76 9 87 2 97 3c0 11-8 20-22 25Z" fill="url(#kk-zlato)" /><path d="M73 26C79 16 86 9 94 5" fill="none" stroke="var(--l2)" stroke-width="1.6" stroke-linecap="round" />
      <path d="M40 46.5c1.5-1.8 4-1.8 5.5 0M54.5 46.5c1.5-1.8 4-1.8 5.5 0" fill="none" stroke="#5a3218" stroke-width="2.2" stroke-linecap="round" /><path d="M44.5 56c3.5 3 7.5 3 11 0" fill="none" stroke="#b0593b" stroke-width="2.2" stroke-linecap="round" />
      <g fill="#f08a72" opacity="0.45"><circle cx="37.5" cy="52.5" r="3.5" /><circle cx="62.5" cy="52.5" r="3.5" /></g>
    </symbol>
    <symbol id="kk-q" viewBox="0 0 100 96">
      <path d="M22 40C12 62 12 84 18 96h64c6-12 6-34-4-56Z" fill="#6d3a22" /><path d="M12 96c2-17 16-25 38-25s36 8 38 25Z" fill="var(--l1)" /><path d="M32 73c4 12 11 17 18 17s14-5 18-17c-5-1-11-2-18-2s-13 1-18 2Z" fill="url(#kk-plet)" />
      <path d="M30 73c5 14 12 20 20 20s15-6 20-20" fill="none" stroke="url(#kk-zlato)" stroke-width="4" /><circle cx="50" cy="92" r="4" fill="var(--l2)" stroke="#f3bf4a" stroke-width="1.5" />
      <path d="M43 58h14v12c0 6-14 6-14 0Z" fill="#e9ad84" /><path d="M31 40c0 17 7 26 19 26s19-9 19-26c0-12-38-12-38 0Z" fill="url(#kk-plet)" />
      <path d="M50 24c-15 0-24 9-26 24-1 8 2 14 5 17 0-14 5-24 21-32 16 8 21 18 21 32 3-3 6-9 5-17-2-15-11-24-26-24Z" fill="#7f462a" /><path d="M50 27c-12 2-20 9-22 22M50 27c12 2 20 9 22 22" fill="none" stroke="#a8663f" stroke-width="1.6" opacity="0.7" />
      <path d="M27 25 23 6l12 9L50 1l15 14 12-9-4 19c-15-5-31-5-46 0Z" fill="url(#kk-zlato)" stroke="#b67a18" stroke-width="1.2" stroke-linejoin="round" /><path d="M27 25c15-5 31-5 46 0l-1 5c-14-5-30-5-44 0Z" fill="#c98a1f" /><circle cx="50" cy="13.5" r="3.8" fill="var(--l1)" /><circle cx="35" cy="18" r="2.4" fill="var(--l1)" /><circle cx="65" cy="18" r="2.4" fill="var(--l1)" />
      <path d="M39 46.5c1.8-2 4.7-2 6.5 0M54.5 46.5c1.8-2 4.7-2 6.5 0" fill="none" stroke="#4b2614" stroke-width="2.2" stroke-linecap="round" /><path d="M45 55.5c1.5-1.2 3-1.2 5-.3 2-.9 3.5-.9 5 .3-2.5 3.6-7.5 3.6-10 0Z" fill="#cf4a4f" />
      <g fill="#f08a72" opacity="0.5"><circle cx="37" cy="52.5" r="3.8" /><circle cx="63" cy="52.5" r="3.8" /></g><circle cx="29.5" cy="58" r="2.6" fill="url(#kk-zlato)" /><circle cx="70.5" cy="58" r="2.6" fill="url(#kk-zlato)" />
    </symbol>
    <symbol id="kk-k" viewBox="0 0 100 96">
      <path d="M4 96c1-21 18-30 46-30s45 9 46 30Z" fill="var(--l1)" /><path d="M20 72c-4 6-6 14-7 24h15c2-10 6-19 12-26ZM80 72c4 6 6 14 7 24H72c-2-10-6-19-12-26Z" fill="#fff6e4" /><g fill="#4a3a30"><circle cx="21" cy="84" r="1.5" /><circle cx="26" cy="76" r="1.5" /><circle cx="19" cy="92" r="1.5" /><circle cx="79" cy="84" r="1.5" /><circle cx="74" cy="76" r="1.5" /><circle cx="81" cy="92" r="1.5" /></g>
      <path d="M28 38c-6 14-5 25 0 31l10-4h24l10 4c5-6 6-17 0-31Z" fill="#d9d2c6" /><path d="M31 36c0 19 7 28 19 28s19-9 19-28c0-9-38-9-38 0Z" fill="url(#kk-plet)" />
      <path d="M30 46c1 6 4 8 8 8 5 0 8-2 12-2s7 2 12 2c4 0 7-2 8-8 3 20-6 38-20 42-14-4-23-22-20-42Z" fill="#efe9de" /><path d="M50 53c-5-2-11-1-14 4 5 2 11 2 14-1 3 3 9 3 14 1-3-5-9-6-14-4Z" fill="#fffdf6" /><path d="M44 61c4 2.6 8 2.6 12 0" fill="none" stroke="#b0593b" stroke-width="2.2" stroke-linecap="round" /><path d="M41 69c1 7 4 12 9 16 5-4 8-9 9-16" fill="none" stroke="#cfc6b6" stroke-width="1.6" stroke-linecap="round" />
      <path d="M26 29 18 8l15 8L50 0l17 16 15-8-8 21Z" fill="var(--l2)" /><path d="M24 31 16 7l17 10L50 0l17 17L84 7l-8 24c-17-5-35-5-52 0Z" fill="url(#kk-zlato)" stroke="#b67a18" stroke-width="1.2" stroke-linejoin="round" /><path d="M24 31c17-5 35-5 52 0l-1 7c-16-5-34-5-50 0Z" fill="#c98a1f" />
      <circle cx="50" cy="16" r="4.6" fill="var(--l1)" /><circle cx="32" cy="22" r="2.8" fill="var(--l1)" /><circle cx="68" cy="22" r="2.8" fill="var(--l1)" /><circle cx="50" cy="1.5" r="0" />
      <path d="M39 44.5c1.5-1.7 4-1.7 5.5 0M55.5 44.5c1.5-1.7 4-1.7 5.5 0" fill="none" stroke="#5a3218" stroke-width="2.2" stroke-linecap="round" /><path d="M37 40c2.5-2 6-2.2 8-1M63 40c-2.5-2-6-2.2-8-1" fill="none" stroke="#efe9de" stroke-width="2.6" stroke-linecap="round" />
    </symbol>
  </defs>
</svg>

<style>
  svg {
    position: absolute;
  }
</style>
