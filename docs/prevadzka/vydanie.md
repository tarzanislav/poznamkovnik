# Ako sa nová verzia dostane k ľuďom

## Dve pravidlá, ktoré platia vždy

1. **Nikdy nezmazať dáta.** Pred prechodom sa všetko uloží; keď sa to nepodarí, ostáva stará verzia. Zmena úložiska prebehne celá alebo vôbec. Pri plnom mieste, vypnutom telefóne, poškodenom stiahnutí aj páde novej verzie ostanú poznámky aj stará verzia.
2. **Nikdy neprerušiť činnosť.** Sama sa aplikácia aktualizuje len pri štarte alebo po dlhšom čase na pozadí (15 minút), a iba keď človek nič nerobí v žiadnom okne: nepíše, nenakupuje, nepáruje, nepozerá záchranný kód, nedováža, nič sa neodosiela. Čo aplikácia nevie, to neprerušuje. Inak ukáže malú ponuku „Použiť“. Potom je človek na tom istom mieste.

## Bežné vydanie

1. Pomocník pripraví žiadosť s vyšším číslom verzie. **Vy ju zlúčite.**
2. V **Actions** pri behu **Nasadenie** kliknite **Review deployments** → `release` → **Approve and deploy**. Najprv sa nasadí server, potom web.
3. To isté pri behu **Android (ostré vydanie)**. Ak web ešte nie je hotový, beh naň počká.

| Kde | Kedy to človek dostane | Čo urobí |
| --- | --- | --- |
| Prehliadač, iPhone | stiahne sa na pozadí do niekoľkých hodín; použije sa pri ďalšom otvorení | nič |
| Android (APK) | stiahne sa cez Wi-Fi, cez mobilné dáta až po súhlase; ponuka najviac raz za tri dni | ťukne na ponuku a potvrdí okno telefónu |

V Nastaveniach je „Skontrolovať novú verziu“ a „Čo je nové“.

## Keď je vydanie zlé

**Najprv ho zastavte, potom píšte pomocníkovi.** Poznámky sa týmto nikomu nezmažú.

- **Web:** Cloudflare → **Workers & Pages** → `poznamkovnik-app` → **Deployments** → tri bodky pri predošlej verzii → **Rollback**. Kto novú verziu ešte nemá, ten ju nedostane; ostatní sa pri ďalšom otvorení vrátia na predošlú.
- **Server:** to isté pri `poznamkovnik-sync`. Aplikácie zatiaľ píšu do zariadenia a všetko odošlú neskôr.
- **Android:** na GitHube otvorte **Releases** → predošlé vydanie → ceruzka → zaškrtnite **Set as latest release** → **Update release**. Nová verzia sa prestane ponúkať. Kto ju už má, počká na opravu s vyšším číslom; nižšiu verziu telefón nepovolí. **Vydanie ani jeho súbory nemažte.**
- **Aplikácia sa niekomu nespustí:** ukáže sa mu „Skúsiť znova“ a na webe aj „Použiť predošlú verziu“. **Nesmie ju odinštalovať ani mazať jej údaje.**
- **Staršia aplikácia by škodila serveru** (stane sa zriedka): pomocník zvýši `APLIKACIA_MIN`. Staršie verzie potom píšu len do zariadenia a ponúknu „Skontrolovať novú verziu“; po aktualizácii sa všetko odošle.

Vyskúšané pred vydaním: `python3 skusky/skusky.py j j2 j3 j4 j5 j6 j7 j8 j9 j10` a `python3 skusky/webkit.py verzia`. Nevyskúšané naostro: samotné tlačidlá v Cloudflare a na GitHube, skutočný iPhone.
