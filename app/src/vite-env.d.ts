/// <reference types="svelte" />
/// <reference types="vite/client" />

/** Verzia aplikácie z package.json (vite.config.ts). */
declare const __VERZIA__: string
/** Adresa synchronizácie z adresy.json (vite.config.ts). */
declare const __SYNC__: string
/** Prvá polovica verejného kľúča autora z odkazy.json; prázdna, kým ho autor nemá (vite.config.ts). */
declare const __AUTOR__: string
/** Má aplikácia kľúč autora? Kým nie, „Napíš nám“ v nej nie je. */
declare const __ODKAZY__: boolean
/** Adresa stránky s návodmi z adresy.json (vite.config.ts). */
declare const __STRANKA__: string
/** Zostava pre aplikáciu vo Windows (src-tauri/nastroje/web-windows.mjs). Inde je `false` a kód len pre Windows sa do zostavy nedostane. */
declare const __WINDOWS__: boolean

interface Window {
  /** Aplikácia sa vykreslila; záchranná stránka (public/zachrana.js) sa už neukáže. */
  poznamkovnikBezi?: () => void
}
