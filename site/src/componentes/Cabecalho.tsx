import { useRef, useState } from 'react'

export function Marca() {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" fill="currentColor">
      <g transform="translate(0 -3)">
        <path d="M2 56Q27 16 59 29Q68 32 73 41L99 51 69 51Q28 48 24 74Q13 62 30 44Q14 48 2 56Z" />
        <circle cx="56" cy="39" r="6" fill="#000" />
        <circle cx="57" cy="39" r="3.12" />
        <path transform="translate(26.7 28) scale(.66)" d="M11 81Q31 15 55 59Q67 42 76 65Q85 53 90 81Z" />
      </g>
    </svg>
  )
}

const TEXTOS = {
  como: [
    'Como funciona',
    'Escolha até três lugares aonde você vai na rotina, como você se desloca e quanto quer pagar. O site compara os bairros de BH pelo tempo de viagem e pelo que mais importa para você.',
    'Os tempos, preços e demais informações vêm de dados públicos da Prefeitura, da polícia e do IBGE. Toda informação mostra de onde veio.',
    'Ao abrir um portal de anúncios, você leva o bairro, o tipo de negócio e o preço escolhido. Confira os filtros ao chegar.',
  ],
  privacidade: [
    'Privacidade',
    'Não pedimos nome, e-mail, renda nem endereço.',
    'A busca é feita no seu próprio navegador: suas respostas não são enviadas nem guardadas por nós.',
    'O link copiado leva a busca no próprio endereço. Só quem recebe o link vê as respostas.',
  ],
} as const

export function Cabecalho() {
  const menu = useRef<HTMLDialogElement>(null)
  const [texto, setTexto] = useState<keyof typeof TEXTOS | null>(null)
  const fechar = () => menu.current?.close()
  const ir = (id: string | null) => {
    fechar()
    if (id) document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
    else scrollTo({ top: 0, behavior: 'smooth' })
  }
  return (
    <header>
      <div className="brand">
        <Marca />
        Morar onde, uai?
      </div>
      <button
        type="button"
        className="blue"
        onClick={() => {
          setTexto(null)
          menu.current?.showModal()
        }}
      >
        Menu
      </button>
      {/* Clique fora do painel (no fundo) fecha; pelo teclado, o Esc nativo do <dialog> já fecha. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events */}
      <dialog
        ref={menu}
        className="menu"
        aria-label="Menu"
        onClick={(e) => e.target === e.currentTarget && fechar()}
      >
        <div className="menu-topo">
          {texto && (
            <button
              type="button"
              className="menu-x"
              aria-label="Voltar ao menu"
              onClick={() => setTexto(null)}
            >
              ←
            </button>
          )}
          <button type="button" className="menu-x" aria-label="Fechar menu" onClick={fechar}>
            ✕
          </button>
        </div>
        {texto ? (
          <div className="menu-texto">
            <h2>{TEXTOS[texto][0]}</h2>
            {TEXTOS[texto].slice(1).map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        ) : (
          <nav className="menu-links">
            <button type="button" onClick={() => ir(null)}>
              Início
            </button>
            <button type="button" onClick={() => setTexto('como')}>
              Como funciona
            </button>
            <button type="button" onClick={() => ir('guide')}>
              Como é viver em BH
            </button>
            <button type="button" onClick={() => ir('sources')}>
              De onde vêm os dados
            </button>
            <button type="button" onClick={() => setTexto('privacidade')}>
              Privacidade
            </button>
          </nav>
        )}
      </dialog>
    </header>
  )
}
