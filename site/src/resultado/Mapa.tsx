import { memo } from 'react'
import { tom } from '../componentes/Forma.tsx'
import type { Linha } from '../lib/regras.ts'
import type { Bairro, Lugar } from '../lib/tipos.ts'

type Props = {
  bairros: Bairro[]
  mostrados: Linha[]
  lugares: Lugar[]
  atual: number
  irPara: (id: number) => void
}

/** Todos os bairros em tons da regional; os do resultado mais claros e clicáveis. Não muda ao passar o mouse. */
const Base = memo(function Base({
  bairros,
  ids,
  irPara,
}: {
  bairros: Bairro[]
  ids: Set<number>
  irPara: (id: number) => void
}) {
  return bairros.map((b) => {
    const clicavel = ids.has(b.id)
    return (
      <path
        key={b.id}
        d={b.svg}
        data-area={clicavel ? b.id : undefined}
        onClick={clicavel ? () => irPara(b.id) : undefined}
        stroke="#0b0b0b"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
        fill={tom(b, clicavel)}
      />
    )
  })
})

/** Mapa que aproxima nos bairros mostrados e nos lugares da pessoa; só o bairro em destaque ganha bolinha. */
export function Mapa({ bairros, mostrados, lugares, atual, irPara }: Props) {
  const pts = [...mostrados.map((r) => r.b.centro), ...lugares.map((l): [number, number] => [l.x, l.y])]
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const w = Math.max(x1 - x0, 340) * 1.35
  const h = Math.max(Math.max(y1 - y0, 340) * 1.35, w * 1.15)
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2]
  const k = w / 1000
  const ids = new Set(mostrados.map((r) => r.b.id))
  const n = mostrados.findIndex((r) => r.b.id === atual)
  const destaque = mostrados[n]?.b

  return (
    <>
      <svg
        className="map"
        viewBox={`${cx - w / 2} ${cy - h / 2} ${w} ${h}`}
        role="img"
        aria-label="Bairros do resultado e seus lugares"
      >
        <Base bairros={bairros} ids={ids} irPara={irPara} />
        {destaque && (
          <path
            d={destaque.svg}
            fill="#fff"
            stroke="#0b0b0b"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
            onClick={() => irPara(destaque.id)}
          />
        )}
        {lugares.map((l) => (
          <g key={l.id}>
            <circle cx={l.x} cy={l.y} r={30 * k} fill="#0b0b0b" stroke="#fff" strokeWidth={9 * k} />
            <circle cx={l.x} cy={l.y} r={11 * k} fill="#fff" />
            <text
              x={l.x}
              y={l.y - 46 * k}
              textAnchor="middle"
              fontSize={38 * k}
              paintOrder="stroke"
              stroke="#0b0b0b"
              strokeWidth={10 * k}
              fill="#fff"
            >
              {l.nome}
            </text>
          </g>
        ))}
        {destaque && (
          <g>
            <circle
              cx={destaque.centro[0]}
              cy={destaque.centro[1]}
              r={30 * k}
              fill="#0b0b0b"
              stroke="#fff"
              strokeWidth={4 * k}
            />
            <text
              x={destaque.centro[0]}
              y={destaque.centro[1] + 13 * k}
              textAnchor="middle"
              fontSize={36 * k}
              fontWeight="600"
              fill="#fff"
            >
              {n + 1}
            </text>
          </g>
        )}
      </svg>
      <p className="legenda">
        <span className="pin" />
        Seus lugares <span className="bol">1</span>Bairro em destaque
      </p>
    </>
  )
}
