// SPDX-License-Identifier: MPL-2.0
//
// Párovacia schránka `/k/<schranka>` (0003 §5.2). Binárne rámce server prepošle druhej strane
// tak, ako prišli, a ich obsah nepozná. Textové rámce sú len riadenie nižšie a `ping`/`pong`.
// Schránka prijme za celý svoj život najviac dve spojenia; po 5 minútach zanikne.

/** Textové rámce od servera. */
export const SCHRANKA_RAMEC = {
  /** Druhá strana je pripojená; odteraz sa dá posielať. Dostanú to obe strany. */
  pripojena: 'druha-strana',
  /** Druhá strana odišla. Párovanie sa nedá dokončiť, treba nový QR kód. */
  odisla: 'druha-strana-odisla',
} as const

/** Dôvody zatvorenia spojenia so schránkou. */
export const SCHRANKA_ZATVORENIE = {
  /** Už boli pripojené dve strany; QR kód je na jedno použitie. */
  obsadena: 4010,
  vyprsala: 4011,
  /** Rámec bol priveľký, textový alebo prišiel skôr, než sa pripojila druhá strana. */
  nespravne: 4012,
} as const
