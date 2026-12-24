# Meranie čítania receptu z fotky

Miestny nástroj, na GitHube nebeží. Potrebuje Python s `playwright`, `opencv-python-headless` a `numpy`, Chrome a písma vymenované v `strany*.py`. Spúšťa sa v tomto priečinku; priečinky `strany` a `fotky` si treba vopred vytvoriť.

1. `python3 vyrob.py` vyrobí fotky prvej sady, `python3 vyrob.py n`, `t` a `z` druhej, tretej a štvrtej (správne odpovede sú v `odpoved*.json`).
2. `node ../zostav.mjs <priečinok> http://localhost:5105` pripraví aplikáciu, potom `ZOSTAVA=<priečinok> python3 chrome.py x vys-chrome '' zsk01 zcs01 …` prečíta fotky cez okno v aplikácii.
3. `node hodnot.mjs vys-chrome` spočíta správne slová a množstvá. Kód opráv a rozboru očakáva zbalený v `kod/kod.mjs` (knižnica z `fotka/oprav.ts`, `text-receptu.ts` a `suroviny.ts`).

**Pravidlo:** po každej zmene opráv treba novú sadu, ktorú nikto nevidel. Číslo zo sady, podľa ktorej sa ladilo, je vždy lepšie než skutočnosť.
