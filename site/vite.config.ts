import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // bairro.html é o molde das páginas de bairro; paginas.mjs gera uma por bairro e apaga o molde.
  build: { rolldownOptions: { input: ['index.html', 'bairro.html'] } },
})
