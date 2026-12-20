// Dados pequenos e plausíveis, no formato do CONTRATO.md, para os testes e para o `npm run dev`
// funcionar enquanto site/public/dados/ não existe. Números aproximados, não são os reais.
import type { Bairro, BairrosJson, Categoria, IndiceTempos, Lugar, Modo, Regional } from './lib/tipos.ts'

const CATS: Categoria[] = [
  'mercado',
  'padaria',
  'farmacia',
  'restaurante',
  'escola',
  'hospital',
  'upa',
  'parque',
  'metro',
  'move',
  'feira',
]

/** Hexágono irregular em volta do centro, no sistema 1000 × 1444. */
const forma = (x: number, y: number, r: number) =>
  'M' +
  [0, 1, 2, 3, 4, 5]
    .map((k) => {
      const a = (k * Math.PI) / 3 + 0.3
      const rr = r * (k % 2 ? 0.85 : 1.1)
      return `${Math.round(x + rr * Math.cos(a))},${Math.round(y + rr * Math.sin(a))}`
    })
    .join(' L') +
  'Z'

type Base = {
  nome: string
  regional: Regional
  c: [number, number]
  pop: number
  m2: number | null // mediana de venda; null = poucas vendas
  cob: number // cobertura típica de comércio
  bar: number
  furtos: number
  extra?: Partial<Bairro>
}

const BASES: Base[] = [
  { nome: 'Floresta', regional: 'LE', c: [610, 700], pop: 15200, m2: 5500, cob: 95, bar: 30, furtos: 900 },
  { nome: 'Savassi', regional: 'CS', c: [600, 790], pop: 11800, m2: 9800, cob: 100, bar: 48, furtos: 2400 },
  { nome: 'Sion', regional: 'CS', c: [590, 880], pop: 16400, m2: 8200, cob: 70, bar: 9, furtos: 420 },
  {
    nome: 'Santa Tereza',
    regional: 'LE',
    c: [690, 690],
    pop: 13100,
    m2: 6100,
    cob: 85,
    bar: 35,
    furtos: 380,
  },
  { nome: 'Prado', regional: 'OE', c: [520, 760], pop: 9800, m2: 6300, cob: 80, bar: 14, furtos: 350 },
  { nome: 'Buritis', regional: 'OE', c: [450, 940], pop: 38200, m2: 7100, cob: 65, bar: 6, furtos: 610 },
  {
    nome: 'Barreiro',
    regional: 'BA',
    c: [250, 1060],
    pop: 21000,
    m2: 3500,
    cob: 90,
    bar: 12,
    furtos: 700,
    extra: { alagamento: [{ onde: 'Av. Tereza Cristina', ano: 2019 }] },
  },
  {
    nome: 'Venda Nova',
    regional: 'VN',
    c: [500, 220],
    pop: 17500,
    m2: null,
    cob: 55,
    bar: 4,
    furtos: 520,
    extra: { silencio: { rotaDeAviao: true, ferroviaPerto: false } },
  },
]

const cada = (v: (c: Categoria) => number) =>
  Object.fromEntries(CATS.map((c) => [c, v(c)])) as Record<Categoria, number>

export const bairrosFixture: BairrosJson = {
  geradoEm: '2026-12-19T00:00:00Z',
  periodos: {
    vendas: 'dez/2025 a nov/2026',
    seguranca: 'nov/2025 a out/2026',
    cadastros: 'dez/2026',
    aluguel: 'dez/2026',
  },
  cidade: { m2Meio: 6400, aluguelK: 0.00455, roubosEFurtos12mPorKm2: 180, densidade: 7200 },
  bairros: BASES.map((x, id): Bairro => {
    const area = 1.2 + (id % 3) * 0.6
    const vendas = x.m2 ? 40 + id * 25 : 8
    return {
      id,
      nome: x.nome,
      regional: x.regional,
      areaKm2: area,
      svg: forma(x.c[0], x.c[1], 34 + (id % 3) * 6),
      centro: x.c,
      populacao: x.pop,
      densidade: Math.round(x.pop / area),
      preco: {
        vendas,
        apartamentos: Math.round(vendas * 0.8),
        casas: vendas - Math.round(vendas * 0.8),
        m2Baixo: Math.round((x.m2 ?? 3000) * 0.78),
        m2Meio: x.m2 ?? 3000,
        m2Alto: Math.round((x.m2 ?? 3000) * 1.25),
        m2ApartamentoMeio: x.m2 ? Math.round(x.m2 * 1.04) : null,
        m2CasaMeio: x.m2 ? Math.round(x.m2 * 0.86) : null,
        confiavel: !!x.m2,
      },
      aluguel: x.m2 ? { m2: x.m2 * 0.00455, m2Baixo: x.m2 * 0.0036, m2Alto: x.m2 * 0.0058 } : null,
      seguranca: {
        roubos12m: Math.round(x.furtos * 0.3),
        furtos12m: x.furtos,
        roubosAno: Math.round(x.furtos * 0.35),
        furtosAno: x.furtos + (id % 2 ? 40 : -30),
        porPeriodo: [0.1, 0.25, 0.35, 0.3].map((p) => Math.round(x.furtos * 1.3 * p)) as [
          number,
          number,
          number,
          number,
        ],
        porKm2: Math.round((x.furtos * 1.3) / area),
      },
      perto: {
        cob: cada((c) =>
          ['metro', 'move', 'hospital', 'upa', 'feira'].includes(c)
            ? (id * 23) % 70
            : Math.min(100, x.cob - (c.length % 3) * 5),
        ),
        med: cada((c) => 200 + ((c.length * 137 + id * 311) % 3200)),
        nomes: {
          hospital: 'Hospital Felício Rocho',
          upa: 'UPA Centro-Sul',
          parque: 'Parque Municipal',
          metro: 'Estação Central',
          move: 'Estação São Gabriel',
        },
        moveTipo: id % 2 ? 'MOVE' : 'ônibus',
        bar2quadras: x.bar,
        escolasNoBairro: {
          particulares: id % 4,
          publicas: (id + 1) % 3,
          infantis: id % 2,
          nomes: id % 4 ? ['Colégio Santo Antônio', 'Escola Estadual Pedro II'].slice(0, (id % 2) + 1) : [],
        },
        feira:
          id % 3 ? { nome: 'Feira da Avenida Bernardo Monteiro', quando: 'Domingo de 07:00 às 13:00' } : null,
        centroDeSaude: 'Centro de Saúde ' + x.nome,
        linhasOnibus: ['4108', '9250', '5106', '8001', '2104', '9411'].slice(0, 3 + (id % 4)),
        ciclovia: id % 2 ? 'Av. dos Andradas' : null,
      },
      silencio: { rotaDeAviao: false, ferroviaPerto: id === 3 },
      alagamento: null,
      ...x.extra,
    }
  }),
}

const PONTOS: [string, Lugar['tipo'], number, number][] = [
  ['Praça Sete', 'Referência', 590, 740],
  ['UFMG · Campus Pampulha', 'Universidade', 470, 430],
  ['Estação Vilarinho (metrô)', 'Metrô', 520, 190],
  ['Estação Eldorado (metrô)', 'Metrô', 300, 760],
  ['Estação Barreiro', 'Estação de ônibus', 260, 1040],
  ['Shopping Del Rey', 'Shopping', 420, 560],
  ['BH Shopping', 'Shopping', 640, 1010],
  ['Aeroporto da Pampulha', 'Aeroporto', 600, 470],
  ['Hospital das Clínicas', 'Hospital', 620, 770],
  ['Mineirão', 'Ponto conhecido', 450, 460],
  ['PUC Minas · Coração Eucarístico', 'Universidade', 410, 690],
  ['Mercado Central', 'Ponto conhecido', 570, 745],
]

export const lugaresFixture: Lugar[] = [
  ...bairrosFixture.bairros.map((b) => ({
    id: b.id,
    nome: b.nome,
    tipo: 'Bairro' as const,
    x: b.centro[0],
    y: b.centro[1],
    e: 600000 + b.centro[0] * 20,
    n: 7810000 - b.centro[1] * 20,
    bairro: b.id,
  })),
  ...PONTOS.map(([nome, tipo, x, y], k) => ({
    id: bairrosFixture.bairros.length + k,
    nome,
    tipo,
    x,
    y,
    e: 600000 + x * 20,
    n: 7810000 - y * 20,
    bairro: null,
  })),
]

const VELOCIDADE: Record<Modo, [number, number]> = {
  // km/h e minutos fixos (caminhada até o ponto e espera)
  onibus: [16, 12],
  metro: [30, 18],
  onibus_metro: [20, 10],
  pe: [4.5, 0],
  bicicleta: [13, 0],
  carro: [22, 3],
}

export const indiceFixture: IndiceTempos = {
  geradoEm: '2026-12-19T00:00:00Z',
  origens: bairrosFixture.bairros.length,
  destinos: lugaresFixture.length,
  modos: Object.fromEntries(
    (Object.keys(VELOCIDADE) as Modo[]).map((m) => [
      m,
      {
        ida: `${m}-ida.bin`,
        volta: `${m}-volta.bin`,
        fonte:
          m.startsWith('onibus') || m === 'metro'
            ? 'Exemplo: horários de ônibus e metrô no pico.'
            : 'Exemplo: rotas pelas ruas de BH.',
      },
    ]),
  ) as IndiceTempos['modos'],
  semRota: 65535,
}

/** Matriz Uint16 little-endian de um modo, como os arquivos .bin. 1 unidade do mapa ≈ 20 m. */
export function matrizFixture(modo: Modo, volta = false): ArrayBuffer {
  const { origens, destinos } = indiceFixture
  const v = new DataView(new ArrayBuffer(origens * destinos * 2))
  const [kmh, fixo] = VELOCIDADE[modo]
  for (let o = 0; o < origens; o++)
    for (let d = 0; d < destinos; d++) {
      const [x, y] = bairrosFixture.bairros[o]!.centro
      const l = lugaresFixture[d]!
      const km = (Math.hypot(x - l.x, y - l.y) * 20 * 1.3) / 1000
      const sem = modo === 'metro' && km > 14
      const t = sem ? 65535 : Math.max(2, Math.round((km / kmh) * 60 + fixo + (volta ? 4 : 0)))
      v.setUint16((o * destinos + d) * 2, t, true)
    }
  return v.buffer
}
