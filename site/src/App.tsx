import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Cabecalho } from './componentes/Cabecalho.tsx'
import { Guia } from './componentes/Guia.tsx'
import { type Busca, BUSCA_INICIAL, escreverBusca, lerBusca } from './lib/busca.ts'
import { carregarDados, type Dados } from './lib/dados.ts'
import { fontes as montarFontes } from './lib/fontes.ts'
import { type Passo, Passos } from './passos/Passos.tsx'
import { Resultado } from './resultado/Resultado.tsx'

export function App() {
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState(false)
  const [busca, setBusca] = useState<Busca>(BUSCA_INICIAL)
  const [passo, setPasso] = useState<Passo>('lugares')
  const [editando, setEditando] = useState(false)
  const [foto, setFoto] = useState(0)
  const foco = useRef<'titulo' | 'caixa' | null>(null)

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
        lerEndereco(d)
      })
      .catch(() => setErro(true))
  }, [lerEndereco])

  useEffect(() => {
    if (!dados) return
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
    } else if (foco.current === 'caixa') {
      scrollTo({ top: 0, behavior: 'smooth' })
      document.getElementById('query')?.focus({ preventScroll: true })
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
  const recomecar = () => {
    setBusca(BUSCA_INICIAL)
    setEditando(false)
    history.replaceState(null, '', location.pathname + location.search)
    foco.current = 'caixa'
    setPasso('lugares')
    if (passo === 'lugares') {
      scrollTo({ top: 0, behavior: 'smooth' })
      document.getElementById('query')?.focus({ preventScroll: true })
    }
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
      <Guia fontes={fontes} />
      <footer>
        <span>Projeto independente · Dados públicos de Belo Horizonte</span>
        <button type="button" onClick={recomecar}>
          Recomeçar
        </button>
      </footer>
    </>
  )
}
