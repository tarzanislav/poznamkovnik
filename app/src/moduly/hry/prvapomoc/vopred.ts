// SPDX-License-Identifier: MPL-2.0
// Prvá pomoc sa stiahne už s úvodom Oddychu, aby išla bez internetu aj tomu, kto ju ešte neotvoril: v núdzi nemusí byť signál.
// Ide len o kód a texty (asi 45 kB), obrázky pribudnú pri prvom otvorení.

import { nacitajZdroje, Obsah } from '../objavy/obsah.svelte'
import { ulozKodHry } from '../obrazky'

export const stiahniPrvuPomoc = (): Promise<void> => Promise.all([import('./Hra.svelte'), new Obsah('prvapomoc').priprav(), nacitajZdroje('prvapomoc')]).then(ulozKodHry)
