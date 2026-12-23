/// <reference types="svelte" />
/// <reference types="vite/client" />

/** Verzia aplikácie z package.json (vite.config.ts). */
declare const __VERZIA__: string
/** Adresa synchronizácie z adresy.json (vite.config.ts). */
declare const __SYNC__: string
/** Verejný kľúč autora z odkazy.json; prázdny, kým ho autor nemá (vite.config.ts). */
declare const __AUTOR__: string
/** Adresa stránky s návodmi z adresy.json (vite.config.ts). */
declare const __STRANKA__: string

interface Window {
  /** Aplikácia sa vykreslila; záchranná stránka (public/zachrana.js) sa už neukáže. */
  poznamkovnikBezi?: () => void
}
