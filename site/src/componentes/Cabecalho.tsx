import { useRef } from 'react'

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

export function Cabecalho() {
  const menu = useRef<HTMLDialogElement>(null)
  return (
    <header>
      <div className="brand">
        <Marca />
        Morar onde, uai?
      </div>
      <button type="button" className="blue" onClick={() => menu.current?.showModal()}>
        Menu
      </button>
      <dialog ref={menu} aria-labelledby="about">
        <h2 id="about">Como funciona</h2>
        <p>
          Escolha até três lugares e compare bairros pelos trajetos e pelo que importa na rotina. É um roteiro
          sem IA. Nenhuma resposta fica salva.
        </p>
        <p>Os preços vêm de vendas informadas à Prefeitura. Poucos bares não garantem silêncio.</p>
        <p>
          Ao abrir um portal, você leva o bairro, o tipo de negócio e o preço escolhido. Confira os filtros ao
          chegar.
        </p>
        <div className="row">
          <button
            type="button"
            onClick={() => {
              menu.current?.close()
              document.getElementById('sources')?.scrollIntoView({ behavior: 'smooth' })
            }}
          >
            Fontes
          </button>
          <button type="button" className="blue" onClick={() => menu.current?.close()}>
            Fechar
          </button>
        </div>
      </dialog>
    </header>
  )
}
