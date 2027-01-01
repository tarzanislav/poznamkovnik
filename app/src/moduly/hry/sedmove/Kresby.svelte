<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Farby sedmových kariet (srdce, guľa, žaluď, zeleň) a horník; dolník, kráľ a srdce sú v kresbách francúzskych kariet. -->
<script lang="ts">
  import Kresby from '../karty/Kresby.svelte'
</script>

<Kresby />
<svg width="0" height="0" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="ks-gula" cx="0.36" cy="0.3" r="0.8"><stop offset="0" stop-color="#fff0ac" /><stop offset="0.5" stop-color="#f2b632" /><stop offset="1" stop-color="#b56f0c" /></radialGradient>
    <linearGradient id="ks-orech" x1="0" y1="0" x2="1" y2="0.6"><stop offset="0" stop-color="#e2a35c" /><stop offset="0.5" stop-color="#b87233" /><stop offset="1" stop-color="#7f4717" /></linearGradient>
    <linearGradient id="ks-list" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fd06a" /><stop offset="0.5" stop-color="#48a24a" /><stop offset="1" stop-color="#1f7038" /></linearGradient>
    <symbol id="ks-f0" viewBox="0 0 24 24"><use href="#kk-f0" width="24" height="24" /></symbol>
    <symbol id="ks-f1" viewBox="0 0 24 24"><circle cx="12" cy="12.6" r="9.6" fill="url(#ks-gula)" /><path d="M2.5 11.2c5.8 2.6 13.2 2.6 19 0v3.2c-5.8 2.6-13.2 2.6-19 0Z" fill="#d8323e" /><path d="M2.5 11.2c5.8 2.6 13.2 2.6 19 0M2.5 14.4c5.8 2.6 13.2 2.6 19 0" fill="none" stroke="#7c4a06" stroke-width="0.7" /><circle cx="12" cy="18.8" r="1.3" fill="#7c4a06" /><path d="M12 19v2.8" stroke="#7c4a06" stroke-width="1.2" /><circle cx="12" cy="2.8" r="1.7" fill="none" stroke="#b56f0c" stroke-width="1.2" /><ellipse cx="8.3" cy="7.6" rx="2.5" ry="1.5" fill="#fff" opacity="0.7" transform="rotate(-32 8.3 7.6)" /></symbol>
    <symbol id="ks-f2" viewBox="0 0 24 24"><path d="M12 22.5c-4.3-1.7-6.9-5.7-6.9-10.7h13.8c0 5-2.6 9-6.9 10.7Z" fill="url(#ks-orech)" /><path d="M3.6 11.6C3.6 7.3 7.3 4.6 12 4.6s8.4 2.7 8.4 7c0 1.5-16.8 1.5-16.8 0Z" fill="#4f8a3a" /><path d="M5 9.6c4 1.3 10 1.3 14 0M7 7.1c3 1 7 1 10 0M8.5 5.5 6 12M12 4.8v7.7M15.5 5.5 18 12" fill="none" stroke="#2c5b22" stroke-width="0.7" /><path d="M12 4.9c0-1.6.7-2.8 2.2-3.7" fill="none" stroke="#6b4218" stroke-width="1.8" stroke-linecap="round" /><path d="M8.3 14c.2 2 1 3.7 2.2 5" fill="none" stroke="#ffe2b8" stroke-width="1.2" stroke-linecap="round" opacity="0.75" /></symbol>
    <symbol id="ks-f3" viewBox="0 0 24 24"><path d="M12 1.6c5.6 3.7 8.6 7.8 8.6 12 0 3.6-3.4 5.8-8.6 4.6-5.2 1.2-8.6-1-8.6-4.6 0-4.2 3-8.3 8.6-12Z" fill="url(#ks-list)" /><path d="M12 4.5v18M12 9l-4 2.8M12 9l4 2.8M12 13l-5 3.2M12 13l5 3.2" fill="none" stroke="#1a5a2c" stroke-width="1" stroke-linecap="round" /><path d="M6.2 11.4c.7-2 2-3.9 3.8-5.6" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity="0.55" /></symbol>
    <symbol id="ks-h" viewBox="0 0 100 96">
      <path d="M4 96c1-20 18-29 46-29s45 9 46 29Z" fill="var(--l1)" /><path d="M38 68h24l-4 28H42Z" fill="#fff6e4" /><path d="M36 68 50 82 64 68" fill="none" stroke="var(--l2)" stroke-width="5" stroke-linejoin="round" /><g fill="url(#kk-zlato)"><circle cx="50" cy="88" r="2.6" /><path d="M6 82c6-9 14-12 24-13l3 7c-10 1-17 5-21 12ZM94 82c-6-9-14-12-24-13l-3 7c10 1 17 5 21 12Z" /></g>
      <path d="M42 58h16v11c0 5-16 5-16 0Z" fill="#e9ad84" /><path d="M31 38c0 18 7 27 19 27s19-9 19-27c0-9-38-9-38 0Z" fill="url(#kk-plet)" /><path d="M29 36c-3 9-2 15 1 19 3-3 3-10 4-17h32c1 7 1 14 4 17 3-4 4-10 1-19Z" fill="#4a2c1a" />
      <path d="M50 53.5c-4-3-10-2.5-15 2.5 6 3 12 2.5 15-.5 3 3 9 3.5 15 .5-5-5-11-5.5-15-2.5Z" fill="#4a2c1a" /><path d="M46 60c2.5 1.6 5.5 1.6 8 0" fill="none" stroke="#b0593b" stroke-width="2" stroke-linecap="round" />
      <path d="M29 30 33 7c10-5 24-5 34 0l4 23Z" fill="var(--l1)" /><path d="M31 21c12-3 26-3 38 0l1 7c-13-3-27-3-40 0Z" fill="url(#kk-zlato)" /><path d="M20 35c8-7 18-9 30-9s22 2 30 9c-9-2-19-3-30-3s-21 1-30 3Z" fill="var(--l2)" /><path d="M66 20C70 6 78 0 86-1c1 10-5 18-15 23Z" fill="#fff6e4" stroke="var(--l2)" stroke-width="0.8" />
      <path d="M39 45c1.5-1.8 4-1.8 5.5 0M55.5 45c1.5-1.8 4-1.8 5.5 0" fill="none" stroke="#3b2212" stroke-width="2.2" stroke-linecap="round" /><path d="M38 40.5c2-1.4 4.5-1.4 6.5-.4M62 40.5c-2-1.4-4.5-1.4-6.5-.4" fill="none" stroke="#4a2c1a" stroke-width="2" stroke-linecap="round" />
    </symbol>
  </defs>
</svg>

<style>
  svg {
    position: absolute;
  }
</style>
