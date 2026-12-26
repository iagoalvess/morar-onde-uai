// Depois do `vite build`: roda src/paginas.tsx no Node e grava em dist/ a tela inicial pronta e as páginas de bairro.
import react from '@vitejs/plugin-react'
import { runnerImport } from 'vite'

process.env.NODE_ENV = 'production'
const { module } = await runnerImport('./src/paginas.tsx', {
  configFile: false,
  root: import.meta.dirname,
  mode: 'production',
  plugins: [react()],
})
module.gerar(import.meta.dirname)
