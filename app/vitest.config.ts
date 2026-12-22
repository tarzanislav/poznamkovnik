import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'

export default defineConfig({ plugins: [svelte()], test: { name: 'app', environment: 'node', css: true, passWithNoTests: true } })
