import { defineConfig } from 'vitest/config'

export default defineConfig({ test: { name: 'predajna', environment: 'node', passWithNoTests: true } })
