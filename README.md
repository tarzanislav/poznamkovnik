# Poznámkovník

Bezplatná aplikácia na poznámky a nákupné zoznamy pre rodinu, bez reklám. Obsah sa šifruje v zariadení, server ho nevidí.

**Stav: pred prvým vydaním.** Aplikácia aj server fungujú v skúškach, ľuďom sa zatiaľ nedávajú.

## Čo vie

- poznámky so zošitmi, štítkami, hľadaním a košom, nákupné zoznamy s režimom v obchode
- Prehľad: čo je dnes dôležité, sviatky a meniny; na požiadanie počasie
- rodina: spoločné zoznamy a poznámky, veci len pre dospelých, spoločné zariadenie (napríklad tablet v kuchyni)
- pre učiteľov na požiadanie prázdniny a termíny školského roka, porady a odkazy (po slovensky a po česky)
- bez e-mailu a hesla; ďalšie zariadenie sa pripojí QR kódom, stratené poznámky vráti záchranný kód
- funguje bez internetu, v slovenčine, češtine, angličtine, nemčine a ruštine

Je to webová aplikácia, ktorá sa pridáva na plochu telefónu alebo počítača; na Androide je aj ako APK a vo Windows aj ako aplikácia pri hodinách.

## Kde čo je

| Priečinok | Obsah |
| --- | --- |
| `app/` | obrazovky (Svelte) |
| `packages/jadro/` | ukladanie, šifrovanie, synchronizácia |
| `packages/protokol/` | formát správ medzi zariadením a serverom |
| `server/` | Cloudflare Worker; obsah nevidí |
| `src-tauri/` | obal pre Android a Windows |
| `obsah/` | stránka s návodmi a zásadami súkromia |
| `docs/slovnik.md` | ako sa čo volá v piatich jazykoch |
| `docs/rozhodnutia/`, `docs/kontroly/`, `docs/prevadzka/` | prečo je čo tak, čo našli kontroly, ako sa to vydáva |

## Vyskúšať v počítači

Treba Node.js 22 a pnpm 10.

```
pnpm install --frozen-lockfile
pnpm --filter @poznamkovnik/app dev
```

Potom otvorte `http://localhost:5173/?ukazka`. Ukážka nič neukladá. Kontrola všetkého: `pnpm run kontrola`.

## Licencie

- aplikácia a spoločné balíky: MPL-2.0 (`LICENSE`)
- server (`server/`): AGPL-3.0 (`server/LICENSE`)
- obsah a texty (`obsah/`): CC BY-SA 4.0 (`obsah/LICENSE`); kalendár menín (`obsah/meniny/sk.json`, `cz.json`): MIT (`obsah/meniny/LICENSE`), zdrobneniny vedľa neho sú vlastné
- použité knižnice a písma: v aplikácii v časti „O aplikácii“, „Licencie“; pre Android aj `src-tauri/licencie-android.txt`
