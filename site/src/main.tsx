import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { App, naAtualizacoes, TITULO, TITULO_DADOS } from './App.tsx'
import { temBusca } from './lib/busca.ts'
import { carregarDados } from './lib/dados.ts'
import './estilo.css'

const raiz = document.getElementById('root')
if (!raiz) throw new Error('Elemento #root não encontrado.')

async function abrir(el: HTMLElement) {
  const naPagina = naAtualizacoes()
  const comBusca = !naPagina && temBusca(location.hash)
  document.title = naPagina ? TITULO_DADOS : TITULO
  // /dados: o texto pronto fica na tela até os dados chegarem, sem voltar para "Carregando…".
  const inicial = naPagina ? await carregarDados().catch(() => null) : null
  const app = (
    <StrictMode>
      <App naPagina={naPagina} comBusca={comBusca} inicial={inicial} />
    </StrictMode>
  )
  // A tela inicial pronta é a mesma do React: ele assume sem redesenhar. Em `npm run dev` não há nada pronto.
  if (el.childElementCount && !naPagina && !comBusca) hydrateRoot(el, app)
  else createRoot(el).render(app)
  requestAnimationFrame(() => delete el.dataset.pronto)
}
void abrir(raiz)
