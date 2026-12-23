// SPDX-License-Identifier: MPL-2.0

/**
 * Písmeno skratky malým. Na ruskej klávesnici je na klávese K znak „л“ a na Macu s Alt mŕtvy kláves,
 * vtedy rozhoduje miesto klávesu. Inak znak, lebo Z a Y sú na slovenskej klávesnici vymenené.
 */
export function pismenoSkratky(e: Pick<KeyboardEvent, 'key' | 'code'>): string {
  return /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : e.code.replace(/^Key/, '').toLowerCase()
}

export const jeApple = (): boolean => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/** Skratky ukazujeme len tam, kde je myš alebo podložka, teda skoro určite aj klávesnica. */
export const maKlavesnicu = (): boolean => matchMedia('(any-hover: hover) and (any-pointer: fine)').matches
