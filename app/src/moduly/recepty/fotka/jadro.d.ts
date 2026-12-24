// SPDX-License-Identifier: MPL-2.0
// Čo z jadra rozpoznania (Tesseract preložený do WebAssembly) používame; vlastné typy balík nemá.

declare module 'tesseract.js-core/tesseract-core-simd-lstm.js' {
  interface TessBaseAPI {
    Init(priecinok: null, jazyky: string, motor: number): number
    SetVariable(meno: string, hodnota: string): void
    /** Načíta súbor „/input“; druhý údaj je uhol v radiánoch, o ktorý ho pritom otočí. Pri chybe vráti 1. */
    SetImageFile(exif: number, uhol: number): number
    FindLines(): void
    GetGradient(): number
    Recognize(sledovanie: null): number
    GetTSVText(strana: number): string
    MeanTextConf(): number
  }
  interface Modul {
    readonly FS: { writeFile(cesta: string, obsah: Uint8Array): void }
    readonly TessBaseAPI: new () => TessBaseAPI
  }
  const spusti: (volby: { wasmBinary: ArrayBuffer; TesseractProgress(percent: number): void; print(): void; printErr(): void }) => Promise<Modul>
  export default spusti
  export type { Modul, TessBaseAPI }
}
