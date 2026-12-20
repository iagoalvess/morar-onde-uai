import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: ['site', 'dados', 'transito'],
    passWithNoTests: true,
  },
})
