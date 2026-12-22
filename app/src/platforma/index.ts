// SPDX-License-Identifier: MPL-2.0
// Jediné miesto, kde sa vyberá platforma. Obal pre Android a Windows sem pridá svoju vetvu.

import type { ObalPlatformy } from './rozhranie'
import { webovaPlatforma } from './web'

export const platforma: ObalPlatformy = webovaPlatforma()

export type { Instalacia, ObalPlatformy, VysledokUkonu } from './rozhranie'
