import { abrirMenu, Marca } from './Cabecalho.tsx'

export function Rodape() {
  return (
    <footer className="rodape">
      <div className="rodape-linha">
        <p className="rodape-selo">
          <span className="selo">
            <Marca />
          </span>
          Projeto independente, com dados públicos
        </p>
        <nav className="rodape-links" aria-label="Rodapé">
          <button type="button" onClick={() => abrirMenu('privacidade')}>
            Privacidade
          </button>
          <button type="button" onClick={() => abrirMenu('termos')}>
            Termos de uso
          </button>
          <a href="/atualizacoes">
            <span className="ponto" aria-hidden="true" />
            Atualizações
          </a>
        </nav>
        <p className="rodape-feito">Feito em Belo Horizonte</p>
      </div>
    </footer>
  )
}
