// Páginas de bairro: o texto já vem pronto no HTML (paginas.tsx). Aqui só o menu e o rodapé ganham vida.
import { hydrateRoot } from 'react-dom/client'
import { Cabecalho } from './componentes/Cabecalho.tsx'
import { Rodape } from './componentes/Rodape.tsx'
import './estilo.css'

const topo = document.getElementById('topo')
const pe = document.getElementById('pe')
if (topo?.childElementCount) hydrateRoot(topo, <Cabecalho />)
if (pe?.childElementCount) hydrateRoot(pe, <Rodape />)
