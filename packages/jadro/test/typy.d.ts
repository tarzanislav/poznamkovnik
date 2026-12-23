// SPDX-License-Identifier: MPL-2.0
// Testy bežia v Node; typy Node nie sú závislosťou projektu, preto sú tu len tie, ktoré treba.
declare module 'node:fs' {
  export function readdirSync(cesta: URL, moznosti: { recursive: true; encoding: 'utf8' }): string[]
  export function readdirSync(cesta: URL): string[]
  export function readFileSync(cesta: URL, kodovanie: 'utf8'): string
  export function writeFileSync(cesta: URL, obsah: string): void
  export function mkdirSync(cesta: URL, moznosti: { recursive: true }): void
  export function existsSync(cesta: URL): boolean
}
declare const process: { readonly env: Readonly<Record<string, string | undefined>> }
declare function setImmediate(f: () => void): unknown
