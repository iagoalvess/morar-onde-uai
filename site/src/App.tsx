import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Cabecalho } from './componentes/Cabecalho.tsx'
import { Guia } from './componentes/Guia.tsx'
import { Rodape } from './componentes/Rodape.tsx'
import { Atualizacoes } from './componentes/Atualizacoes.tsx'
import { type Busca, BUSCA_INICIAL, escreverBusca, lerBusca } from './lib/busca.ts'
import { carregarDados, type Dados } from './lib/dados.ts'
import { fontes as montarFontes } from './lib/fontes.ts'
import { type Passo, Passos } from './passos/Passos.tsx'
import { Resultado } from './resultado/Resultado.tsx'

// Página única; /atualizacoes é escolhida pelo caminho (o Pages e o Vite devolvem o index.html para ela).
const ATUALIZACOES = location.pathname.replace(/\/+$/, '') === '/atualizacoes'
if (ATUALIZACOES) document.title = 'Atualizações dos dados · Morar onde, uai?'

export function App() {
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState(false)
  const [busca, setBusca] = useState<Busca>(BUSCA_INICIAL)
  const [passo, setPasso] = useState<Passo>('lugares')
  const [editando, setEditando] = useState(false)
  const [foto, setFoto] = useState(0)
  const foco = useRef<'titulo' | null>(null)

  // Link com #busca= abre direto no resultado.
  const lerEndereco = useCallback((d: Dados) => {
    const b = lerBusca(location.hash, d.lugares.length)
    if (b) {
      setBusca(b)
      setPasso('resultado')
    }
  }, [])

  useEffect(() => {
    carregarDados()
      .then((d) => {
        setDados(d)
        if (!ATUALIZACOES) lerEndereco(d)
      })
      .catch(() => setErro(true))
  }, [lerEndereco])

  // Vindo do menu em /atualizacoes: "/#guide" ou "/#sources" só existem depois dos dados.
  useEffect(() => {
    if (dados && /^#(guide|sources)$/.test(location.hash))
      document.getElementById(location.hash.slice(1))?.scrollIntoView()
  }, [dados])

  useEffect(() => {
    if (!dados || ATUALIZACOES) return
    const mudou = () => location.hash.startsWith('#busca=') && lerEndereco(dados)
    addEventListener('hashchange', mudou)
    return () => removeEventListener('hashchange', mudou)
  }, [dados, lerEndereco])

  // O estado da busca fica no endereço enquanto o resultado está aberto.
  useEffect(() => {
    if (passo === 'resultado') history.replaceState(null, '', escreverBusca(busca))
  }, [passo, busca])

  useEffect(() => {
    document.body.classList.toggle('work', passo !== 'lugares')
    document.body.classList.toggle('res', passo === 'resultado')
    if (foco.current === 'titulo') {
      scrollTo(0, 0)
      document.getElementById('title')?.focus({ preventScroll: true })
    }
    foco.current = null
  }, [passo])

  const mudar = useCallback((m: Partial<Busca>) => setBusca((b) => ({ ...b, ...m })), [])
  const ir = (p: Passo) => {
    if (p === 'resultado') setEditando(false)
    foco.current = 'titulo'
    setPasso(p)
  }
  const editar = (p: Passo) => {
    setEditando(true)
    foco.current = 'titulo'
    setPasso(p)
  }

  const fontes = useMemo(() => dados && montarFontes(dados.bairros.periodos, dados.indice), [dados])

  return (
    <>
      <div className="notice">
        Suas respostas ficam só com você. Não guardamos nada.{dados?.exemplo && ' · Dados de exemplo'}
      </div>
      <div className="frame">
        <Cabecalho />
        <main>
          {erro ? (
            <p className="sub" role="alert">
              Não conseguimos carregar os dados. Recarregue a página em instantes.
            </p>
          ) : !dados || !fontes ? (
            <p className="sub" aria-busy="true">
              Carregando…
            </p>
          ) : ATUALIZACOES ? (
            <Atualizacoes dados={dados} />
          ) : passo === 'resultado' ? (
            <Resultado
              key={escreverBusca(busca)}
              dados={dados}
              fontes={fontes}
              busca={busca}
              foto={foto}
              editar={editar}
            />
          ) : (
            <Passos
              passo={passo}
              busca={busca}
              mudar={mudar}
              ir={ir}
              editando={editando}
              lugares={dados.lugares}
              foto={foto}
              mudarFoto={setFoto}
            />
          )}
        </main>
      </div>
      {!ATUALIZACOES && <Guia fontes={fontes} />}
      <Rodape />
    </>
  )
}
