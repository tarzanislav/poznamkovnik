// SPDX-License-Identifier: AGPL-3.0-only
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { novyMiniflare, zostavWorker } from './miniflare'

const priecinok = fileURLToPath(new URL('../skuska', import.meta.url))
const vstup = (obal: string) => zostavWorker({ stdin: { resolveDir: priecinok, contents: `import h from './index'; export { Skuska } from './index'; export default ${obal}` } })

it('skúšobný program: v miestnom workerd prejde všetko okrem jurisdikcie, ktorú pozná len Cloudflare', async () => {
  const mf = novyMiniflare(await vstup('{ fetch: (r, e) => h.fetch(r, { SKUSKA: { jurisdiction: () => e.SKUSKA } }) }'), { SKUSKA: 'Skuska' })
  try {
    const url = await mf.ready
    const o = await fetch(url)
    const html = await o.text()
    expect(o.headers.get('content-security-policy')).toMatch(/script-src 'sha256-[\w+/]{43}='/)
    expect(html.match(/✅ <b>/g)).toHaveLength(5)
    expect(html).toContain('❌ <b>Objekt je v jurisdikcii EÚ</b><br>jurisdikcia chýba')
    expect((await fetch(new URL('/ine', url))).status).toBe(404)
    const ws = new WebSocket(new URL('/spojenie', url).href.replace('http', 'ws'))
    await new Promise((ok) => ws.addEventListener('open', ok))
    const odpoved = new Promise<string>((ok) => ws.addEventListener('message', (e: MessageEvent<string>) => ok(e.data)))
    ws.send('1')
    expect(JSON.parse(await odpoved)).toHaveProperty('vznik')
    ws.close()
  } finally {
    await mf.dispose()
  }
})

it('skúšobný program: chyba jurisdikcie sa ukáže na stránke, nie ako pád', async () => {
  const mf = novyMiniflare(await vstup('h'), { SKUSKA: 'Skuska' })
  try {
    const o = await fetch(await mf.ready)
    expect(o.status).toBe(200)
    expect(await o.text()).toContain('❌ Niečo nefunguje')
  } finally {
    await mf.dispose()
  }
})
