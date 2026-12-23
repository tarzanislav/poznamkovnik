// SPDX-License-Identifier: MPL-2.0
import { platforma } from '../../platforma'

/** Tlačí sa z počítača; v telefóne a tablete by tlačidlo len zavadzalo. */
export const naTlac = (): boolean => platforma.platforma !== 'android' && matchMedia('(hover: hover) and (pointer: fine)').matches
