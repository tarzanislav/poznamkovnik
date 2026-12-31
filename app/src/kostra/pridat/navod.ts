// SPDX-License-Identifier: MPL-2.0
import { platforma } from '../../platforma'
import { pdtxt } from './texty.svelte'

/** Klávesa, s ktorou sa na tomto počítači vkladá. */
export const klavesVlozenia = (agent = navigator.userAgent): string => (/Macintosh|Mac OS X/u.test(agent) ? 'Cmd' : 'Ctrl')

/** Tri vety, ako sa sem dá niečo dostať z tohto zariadenia. */
export function akoPridat(agent = navigator.userAgent, dotyk = navigator.maxTouchPoints): readonly string[] {
  if (platforma.platforma === 'android' || /Android/u.test(agent)) return pdtxt().android
  if (/iPhone|iPad|iPod/u.test(agent) || (/Macintosh/u.test(agent) && dotyk > 1)) return pdtxt().iphone
  return pdtxt().pocitac(klavesVlozenia(agent))
}
