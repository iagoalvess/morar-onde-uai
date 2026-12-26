import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Cabecalho } from './componentes/Cabecalho.tsx'
import { Guia } from './componentes/Guia.tsx'
import { Rodape } from './componentes/Rodape.tsx'
import { Atualizacoes } from './componentes/Atualizacoes.tsx'
import { type Busca, BUSCA_INICIAL, escreverBusca, lerBusca, temBusca } from './lib/busca.ts'
import { carregarDados, type Dados } from './lib/dados.ts'
import { fontes as montarFontes } from './lib/fontes.ts'
import { Lugares } from './passos/Lugares.tsx'
import { CaixaFlutuante, type Passo, Passos } from './passos/Passos.tsx'
import { Resultado } from './resultado/Resultado.tsx'

// Início e /dados (a página "Dados"), escolhidas pelo caminho em main.tsx. Os arquivos ficam em /dados/..., sem
// conflito: /dados/ (com barra) redireciona em public/_redirects. O build roda este componente no Node para deixar
// a primeira tela pronta no HTML (paginas.tsx): nada de document ou location fora de efeitos e eventos.
export const TITULO = 'Morar em BH · O bairro certo para a sua rotina'
export const TITULO_DADOS = 'De onde vêm os dados · Morar em BH'
export const naAtualizacoes = () => location.pathname.replace(/\/+$/, '') === '/dados'

const NENHUM: Dados['lugares'] = []

type Props = {
  /** Abre em /dados. */
  naPagina?: boolean
  /** O endereço já traz uma busca: espera os dados em vez de mostrar o primeiro passo. */
  comBusca?: boolean
  inicial?: Dados | null
}

export function App({ naPagina = false, comBusca = false, inicial = null }: Props) {
  const [atualizacoes, setAtualizacoes] = useState(naPagina)
  const [dados, setDados] = useState(inicial)
  const [erro, setErro] = useState(false)
  const [busca, setBusca] = useState<Busca>(BUSCA_INICIAL)
  const [passo, setPasso] = useState<Passo>('lugares')
  const [editando, setEditando] = useState(false)
  const [foto, setFoto] = useState(0)
  const foco = useRef<'titulo' | null>(null)

  // Link com busca abre direto no resultado.
  const lerEndereco = useCallback((d: Dados) => {
    const b = lerBusca(location.hash, d.lugares)
    if (b) {
      setBusca(b)
      setPasso('resultado')
    }
  }, [])

  useEffect(() => {
    if (inicial) return
    carregarDados()
      .then((d) => {
        setDados(d)
        if (!naPagina) lerEndereco(d)
      })
      .catch(() => setErro(true))
  }, [lerEndereco, naPagina, inicial])

  // Voltar do navegador depois de sair de /dados pela caixa flutuante: recarrega a página certa.
  useEffect(() => {
    const voltar = () => naAtualizacoes() !== atualizacoes && location.reload()
    addEventListener('popstate', voltar)
    return () => removeEventListener('popstate', voltar)
  }, [atualizacoes])

  // Vindo do menu em /dados: "/#guide" só existe depois dos dados.
  useEffect(() => {
    if (dados && location.hash === '#guide') document.getElementById(location.hash.slice(1))?.scrollIntoView()
  }, [dados])

  useEffect(() => {
    if (!dados || atualizacoes) return
    const mudou = () => temBusca(location.hash) && lerEndereco(dados)
    addEventListener('hashchange', mudou)
    return () => removeEventListener('hashchange', mudou)
  }, [dados, lerEndereco, atualizacoes])

  // O estado da busca fica no endereço enquanto o resultado está aberto.
  useEffect(() => {
    if (passo === 'resultado' && dados) history.replaceState(null, '', escreverBusca(busca, dados.lugares))
  }, [passo, busca, dados])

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
          ) : (!dados || !fontes) && (atualizacoes || comBusca || passo === 'resultado') ? (
            <p className="sub" aria-busy="true">
              Carregando…
            </p>
          ) : dados && atualizacoes ? (
            <Atualizacoes dados={dados} />
          ) : dados && fontes && passo === 'resultado' ? (
            <Resultado
              key={escreverBusca(busca, dados.lugares)}
              dados={dados}
              fontes={fontes}
              busca={busca}
              foto={foto}
              editar={editar}
            />
          ) : (
            <Passos
              passo={passo as Exclude<Passo, 'resultado'>}
              busca={busca}
              mudar={mudar}
              ir={ir}
              editando={editando}
              lugares={dados?.lugares ?? NENHUM}
              foto={foto}
              mudarFoto={setFoto}
            />
          )}
        </main>
      </div>
      {!atualizacoes && <Guia />}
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
