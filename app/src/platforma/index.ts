// SPDX-License-Identifier: MPL-2.0
// Jediné miesto, kde sa vyberá platforma. Android a Windows sem pridajú svoju vetvu.

import type { ObalPlatformy } from './rozhranie'
import { webovaPlatforma } from './web'

export const platforma: ObalPlatformy = webovaPlatforma()

export type { Instalacia, ObalPlatformy, VysledokUkonu } from './rozhranie'
