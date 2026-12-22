// SPDX-License-Identifier: MPL-2.0
// Jediné miesto, kde sa vyberá platforma. Obal pre Windows sem pridá svoju vetvu.

import { androidPlatforma, jeObalAndroid } from './android'
import type { ObalPlatformy } from './rozhranie'
import { webovaPlatforma } from './web'

export const platforma: ObalPlatformy = jeObalAndroid() ? androidPlatforma() : webovaPlatforma()

export type { Instalacia, ObalPlatformy, VysledokUkonu } from './rozhranie'
