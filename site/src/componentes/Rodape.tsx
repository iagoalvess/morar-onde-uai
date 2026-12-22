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
          <a href="/dados">Dados</a>
        </nav>
        <a className="rodape-feito" href="https://vida-em-bh.pages.dev/">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M1 16Q6 0 12 16Q17 4 23 16M1 20Q6 4 12 20Q17 8 23 20" />
          </svg>
          Parte do Vida em BH
        </a>
      </div>
    </footer>
  )
}
