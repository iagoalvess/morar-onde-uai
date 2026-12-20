import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Cabecalho } from './componentes/Cabecalho.tsx'
import { Guia } from './componentes/Guia.tsx'
import { Rodape } from './componentes/Rodape.tsx'
import { Atualizacoes } from './componentes/Atualizacoes.tsx'
import { type Busca, BUSCA_INICIAL, escreverBusca, lerBusca } from './lib/busca.ts'
import { carregarDados, type Dados } from './lib/dados.ts'
import { fontes as montarFontes } from './lib/fontes.ts'
import { Lugares } from './passos/Lugares.tsx'
import { CaixaFlutuante, type Passo, Passos } from './passos/Passos.tsx'
import { Resultado } from './resultado/Resultado.tsx'

// Página única; /dados (a página "Dados") é escolhida pelo caminho (o Pages e o Vite devolvem o index.html
// para ela). Os arquivos ficam em /dados/..., sem conflito: /dados/ (com barra) redireciona em public/_redirects.
const TITULO = document.title
const naAtualizacoes = () => location.pathname.replace(/\/+$/, '') === '/dados'
const NA_PAGINA = naAtualizacoes()
if (NA_PAGINA) document.title = 'Dados · Morar onde, uai?'

export function App() {
  const [atualizacoes, setAtualizacoes] = useState(NA_PAGINA)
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
        if (!NA_PAGINA) lerEndereco(d)
      })
      .catch(() => setErro(true))
  }, [lerEndereco])

  // Voltar do navegador depois de sair de /dados pela caixa flutuante: recarrega a página certa.
  useEffect(() => {
    const voltar = () => naAtualizacoes() !== atualizacoes && location.reload()
    addEventListener('popstate', voltar)
    return () => removeEventListener('popstate', voltar)
  }, [atualizacoes])

  // Vindo do menu em /dados: "/#guide" ou "/#sources" só existem depois dos dados.
  useEffect(() => {
    if (dados && /^#(guide|sources)$/.test(location.hash))
      document.getElementById(location.hash.slice(1))?.scrollIntoView()
  }, [dados])

  useEffect(() => {
    if (!dados || atualizacoes) return
    const mudou = () => location.hash.startsWith('#busca=') && lerEndereco(dados)
    addEventListener('hashchange', mudou)
    return () => removeEventListener('hashchange', mudou)
  }, [dados, lerEndereco, atualizacoes])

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
          ) : atualizacoes ? (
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
      {!atualizacoes && <Guia fontes={fontes} />}
      {atualizacoes && dados && (
        // A mesma caixa da página inicial; ao seguir, a busca continua na página inicial, no passo 2.
        <CaixaFlutuante>
          <Lugares
            prefixo="f-"
            todos={dados.lugares}
            escolhidos={busca.lugares.map((id) => dados.lugares[id]!)}
            mudar={(ids) => mudar({ lugares: ids })}
            seguir={() => {
              history.pushState(null, '', '/')
              document.title = TITULO
              setAtualizacoes(false)
              ir('meios')
            }}
          />
        </CaixaFlutuante>
      )}
      <Rodape />
    </>
  )
}
