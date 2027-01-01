// SPDX-License-Identifier: MPL-2.0
// Kresby na kartách sa robia po jednej na snímku, aby sa obrazovka otvorila hneď a ani na slabom telefóne sa nezasekla.

const rad: (() => void)[] = []
let bezi = false

export function zarad(co: () => void): void {
  rad.push(co)
  if (bezi) return
  bezi = true
  const dalsi = (): void => {
    const od = performance.now()
    while (rad.length && performance.now() - od < 10) rad.shift()!()
    if (rad.length) requestAnimationFrame(dalsi)
    else bezi = false
  }
  requestAnimationFrame(dalsi)
}
