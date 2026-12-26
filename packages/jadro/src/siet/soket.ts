// SPDX-License-Identifier: MPL-2.0
// Samostatne od `spojenie.ts`, lebo toto potrebuje už otvorenie jadra: kódovanie správ by inak čakalo na prvej obrazovke.

/** Časť WebSocketu, ktorú jadro používa; testy ju nahrádzajú vlastnou sieťou. */
export interface Soket {
  binaryType: string
  onopen: ((e: never) => void) | null
  onmessage: ((e: { readonly data: unknown }) => void) | null
  onclose: ((e: { readonly code: number }) => void) | null
  onerror: ((e: never) => void) | null
  send(data: Uint8Array<ArrayBuffer> | string): void
  close(kod?: number): void
}
export type OtvorSoket = (url: string) => Soket

export const otvorWebSocket: OtvorSoket = (url) => new WebSocket(url) as unknown as Soket
