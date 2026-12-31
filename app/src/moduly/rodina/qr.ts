// SPDX-License-Identifier: MPL-2.0
import { encodeQR } from 'qr'

/** Štvorčeky QR kódu. Dlhší text sa zmestí len s menšou rezervou na poškodenie; `undefined`: nezmestí sa vôbec. */
export function mriezkaQr(text: string): boolean[][] | undefined {
  for (const ecc of ['medium', 'low'] as const) {
    try {
      return encodeQR(text, 'raw', { ecc, border: 3 })
    } catch {
      // Skúsi sa úspornejší.
    }
  }
  return undefined
}
