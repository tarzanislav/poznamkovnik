// SPDX-License-Identifier: AGPL-3.0-only
import { build, type BuildOptions } from 'esbuild'
import { Log, LogLevel, Miniflare } from 'miniflare'

/** Zostaví vstup do jedného modulu, ako to robí wrangler. */
export async function zostavWorker(vstup: Pick<BuildOptions, 'entryPoints' | 'stdin'>): Promise<string> {
  const v = await build({ ...vstup, bundle: true, format: 'esm', target: 'es2024', external: ['cloudflare:workers'], write: false, logLevel: 'silent' })
  return v.outputFiles[0]!.text
}

/** `triedy`: väzba → trieda Durable Object so SQLite. `kam`: priečinok, v ktorom uložené údaje prežijú server; bez neho sú len dočasné. */
export function novyMiniflare(kod: string, triedy: Readonly<Record<string, string>>, nastavenia: Readonly<Record<string, string>> = {}, kam?: string): Miniflare {
  const env = Object.fromEntries(Object.entries(nastavenia).map(([k, value]) => [k, { type: 'text' as const, value }]))
  const objekty = Object.fromEntries(
    Object.entries(triedy).map(([vazba, exportName]) => [vazba, { type: 'durable-object' as const, worker: 'server', exportName }]),
  )
  return new Miniflare({
    host: '127.0.0.1', port: 0, log: new Log(LogLevel.ERROR), ...(kam === undefined ? {} : { resourcePersistencePath: kam }),
    workers: [{
      config: {
        name: 'server', compatibilityDate: '2026-12-01',
        manifest: { mainModule: 'worker.js', modulesRoot: '/', modules: { 'worker.js': { type: 'esm', contents: kod } } },
        env: { ...env, ...objekty },
        exports: Object.fromEntries(Object.values(triedy).map((t) => [t, { type: 'durable-object' as const, storage: 'sqlite' as const }])),
      },
      dev: { rootPath: '/' },
    }],
  })
}
