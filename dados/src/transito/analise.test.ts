import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { deUtm, paraUtm } from '../tempos/utm.ts'
import { Analise, percentil, type Fatores } from './analise.ts'
import { lerArquivo, lerCsv, lerHorario, listarGravacoes, type Leitura } from './ler.ts'

// ── leitura ───────────────────────────────────────────────────────────────────────────────

describe('leitura das gravações', () => {
  it('formato do Worker (CSV do feed, com cabeçalho)', () => {
    const csv =
      'EV; HR; LT; LG; NV; VL; NL; DG; SV; DT\n' +
      '105;20270201071500;-19,9;-43,9;40505;12;5559;217;1;9016\n' +
      '105;20270201071502;-19,8;-43,95;31282;0;33;178;;\n' + // sem DT: fora
      'lixo\n'
    expect(lerCsv(csv)).toEqual([
      {
        t: lerHorario('20270201071500'),
        veiculo: 40505,
        linha: 5559,
        sentido: 1,
        lat: -19.9,
        lon: -43.9,
        velocidade: 12,
        distancia: 9016,
      },
    ])
  })

  it('formato do gravador antigo (sem cabeçalho nem EV)', () => {
    const [l] = lerCsv('20261219154610;-19,975218;-43,995758;31282;7;33;178;1;32397\n')
    expect(l).toMatchObject({ veiculo: 31282, linha: 33, sentido: 1, distancia: 32397, velocidade: 7 })
  })

  it('horário', () => {
    expect(lerHorario('20270201071500') - lerHorario('20270201071430')).toBe(30)
    expect(lerHorario('2027020107')).toBeNaN()
  })
})

// ── dados sintéticos ──────────────────────────────────────────────────────────────────────

type Ponto = [lat: number, lon: number]
/** Trechos aproximados de corredores e de uma rua tranquila. */
const VIAS: Record<string, { de: Ponto; ate: Ponto; corredor: boolean }> = {
  antonioCarlos: { de: [-19.9055, -43.9465], ate: [-19.8705, -43.9615], corredor: true },
  cristianoMachado: { de: [-19.9035, -43.9305], ate: [-19.866, -43.9195], corredor: true },
  amazonas: { de: [-19.9235, -43.9445], ate: [-19.94, -43.977], corredor: true },
  contorno: { de: [-19.9335, -43.9185], ate: [-19.9455, -43.9375], corredor: true },
  bairro: { de: [-19.985, -44.02], ate: [-19.975, -44.0], corredor: false },
}

/** Ônibus indo de ponta a ponta de uma via a uma velocidade, uma leitura por minuto. */
function viagem(
  veiculo: number,
  via: keyof typeof VIAS,
  dia: string,
  horaInicio: number,
  kmh: number,
): Leitura[] {
  const { de, ate } = VIAS[via]!
  const [e0, n0] = paraUtm(...de)
  const [e1, n1] = paraUtm(...ate)
  const comprimento = Math.hypot(e1 - e0, n1 - n0)
  const base = lerHorario(`${dia.replaceAll('-', '')}000000`) + horaInicio * 3600
  const saida: Leitura[] = []
  // Paradas de 20 s a cada 3 min, como nos pontos.
  for (let k = 0, s = 0; s <= comprimento; k++) {
    const [lat, lon] = deUtm(e0 + ((e1 - e0) * s) / comprimento, n0 + ((n1 - n0) * s) / comprimento)
    saida.push({
      t: base + k * 60,
      veiculo,
      linha: 100,
      sentido: 1,
      lat,
      lon,
      velocidade: kmh,
      distancia: s * 1.05,
    })
    s += (kmh / 3.6) * (k % 3 === 2 ? 40 : 60)
  }
  return saida
}

/** Uma semana de ônibus: corredores lentos no pico, a rua do bairro igual o dia todo. */
function semana(): Leitura[][] {
  const minutos: Leitura[][] = []
  let veiculo = 1
  for (const dia of ['2027-02-01', '2027-02-02', '2027-02-03', '2027-02-04', '2027-02-05']) {
    for (const [hora, pico] of [
      [7.1, true],
      [7.6, true],
      [11, false],
      [13, false],
      [17.1, true],
      [17.5, true],
    ] as const) {
      for (const [via, { corredor }] of Object.entries(VIAS)) {
        for (let i = 0; i < 8; i++) {
          const kmh = (corredor && pico ? 9 : 24) + ((i * 7) % 5) - 2
          minutos.push(viagem(veiculo++, via as keyof typeof VIAS, dia, hora + i * 0.01, kmh))
        }
      }
    }
  }
  return minutos
}

const meio = (via: keyof typeof VIAS): Ponto => {
  const { de, ate } = VIAS[via]!
  return [(de[0] + ate[0]) / 2, (de[1] + ate[1]) / 2]
}

const fatorEm = (f: Fatores, [lat, lon]: Ponto) => {
  const [e, n] = paraUtm(lat, lon)
  const chave = `${Math.floor(e / 250) * 250}_${Math.floor(n / 250) * 250}`
  return f.celulas[chave]
}

describe('fatores com dados sintéticos', () => {
  const analise = new Analise({ minimoAmostras: 20 })
  for (const v of semana()) analise.adicionar(v)
  const f = analise.resultado()

  it('corredores ficam mais lentos no pico, o bairro não', () => {
    const corredores = (['antonioCarlos', 'cristianoMachado', 'amazonas', 'contorno'] as const).map(
      (via) => ({
        via,
        ...fatorEm(f, meio(via)),
      }),
    )
    // Lista os corredores que falharam (vazia = todos com fator > 2 nos dois picos).
    expect(corredores.filter((c) => !(c.manha! > 2 && c.tarde! > 2))).toEqual([])
    const bairro = fatorEm(f, meio('bairro'))!
    expect(bairro.manha!).toBeLessThan(1.15)
    expect(bairro.tarde!).toBeLessThan(1.15)
  })

  it('nenhum fator absurdo, e todos ≥ 1', () => {
    const todos = Object.values(f.celulas)
      .flatMap((c) => [c.manha, c.tarde])
      .filter((x) => x !== null)
    expect(todos.length).toBeGreaterThan(50)
    expect(Math.min(...todos)).toBeGreaterThanOrEqual(1)
    expect(Math.max(...todos)).toBeLessThanOrEqual(f.fatorMaximo)
  })

  it('descarta paradas e conta os dias úteis', () => {
    expect(analise.contagem.descartados.parado ?? 0).toBe(0) // nenhuma parada dura o minuto todo
    expect(f.dias).toEqual(['2027-02-01', '2027-02-02', '2027-02-03', '2027-02-04', '2027-02-05'])
    expect(f.trechos).toBe(analise.contagem.trechos)
  })
})

const base: Leitura = {
  t: lerHorario('20270201071500'),
  veiculo: 1,
  linha: 5,
  sentido: 1,
  lat: -19.92,
  lon: -43.94,
  velocidade: 0,
  distancia: 1000,
}
const mover = (l: Leitura, s: number, m: number, extra: Partial<Leitura> = {}): Leitura => {
  const [e, n] = paraUtm(l.lat, l.lon)
  const [lat, lon] = deUtm(e + m, n)
  return { ...l, t: l.t + s, lat, lon, distancia: l.distancia + m, ...extra }
}
const rodar = (leituras: Leitura[], p = {}) => {
  const a = new Analise({ minimoAmostras: 1, ...p })
  a.adicionar(leituras)
  return a.contagem
}

describe('filtros', () => {
  it('leitura repetida do mesmo ônibus não vira trecho', () => {
    const c = rodar([base, base, mover(base, 60, 200), mover(base, 60, 200)])
    expect(c.repetidas).toBe(2)
    expect(c.trechos).toBe(1)
  })

  it('outra fonte não emenda com a anterior', () => {
    const a = new Analise({ minimoAmostras: 1 })
    a.adicionar([mover(base, 600, 0), mover(base, 660, 300)])
    a.novaFonte()
    a.adicionar([base, mover(base, 60, 200)]) // mais antigas, de outra pasta
    expect(a.contagem.trechos).toBe(2)
    expect(a.contagem.descartados['fora de ordem']).toBeUndefined()
  })

  it('parado, velocidade absurda, DT que zera, troca de sentido, salto de GPS, fim de semana', () => {
    expect(rodar([base, mover(base, 60, 10)]).descartados.parado).toBe(1)
    expect(rodar([base, mover(base, 60, 2000)]).descartados.velocidade).toBe(1) // 120 km/h
    expect(
      rodar([base, mover(base, 60, 300, { distancia: 50 })]).descartados['DT voltou (nova viagem)'],
    ).toBe(1)
    expect(rodar([base, mover(base, 60, 300, { sentido: 2 })]).descartados['mudou linha ou sentido']).toBe(1)
    expect(rodar([base, mover(base, 60, 300, { sentido: 0 })]).descartados['fora de viagem (SV)']).toBe(1)
    expect(rodar([base, mover(base, 400, 300)]).descartados.intervalo).toBe(1)
    const salto = mover(base, 60, 1500)
    expect(rodar([base, { ...salto, distancia: base.distancia + 200 }]).descartados['DT × GPS']).toBe(1)
    const sabado = { ...base, t: lerHorario('20270206071500') }
    expect(rodar([sabado, mover(sabado, 60, 300)]).descartados['fora das faixas']).toBe(1)
    expect(rodar([sabado, mover(sabado, 60, 300)], { apenasDiasUteis: false }).trechos).toBe(1)
  })

  it('percentil ponderado do histograma', () => {
    const h = new Float64Array(161)
    h[20] = 1 // 10 km/h
    h[40] = 3 // 20 km/h
    expect(percentil(h, 0.75)).toBeCloseTo(19.75 + (2 / 3) * 0.5, 6) // classe 40 = [19,75; 20,25)
    expect(percentil(new Float64Array(161), 0.5)).toBeNull()
  })
})

// ── amostra real (fica fora do git; o teste pula se não houver) ───────────────────────────

const AMOSTRA =
  process.env.AMOSTRA_FEED ??
  join(import.meta.dirname, '..', '..', '..', '..', 'imovel-bh', 'privado', 'dados-teste', 'feed')
const LOCAL = join(import.meta.dirname, '..', '..', '..', 'transito', 'brutos')

describe.skipIf(!existsSync(AMOSTRA) && !existsSync(LOCAL))('amostra real do feed', async () => {
  const arquivos = [...(await listarGravacoes(AMOSTRA)), ...(await listarGravacoes(LOCAL))]
  const leituras = (await Promise.all(arquivos.map(lerArquivo))).flat()
  it('mesmas condições nas duas "faixas" → fatores perto de 1, nenhum absurdo, velocidades plausíveis', () => {
    // Prova nula: metade das leituras finge ser o pico, a outra metade o horário livre.
    // Intercala blocos de 4 min para as duas metades verem o mesmo trânsito.
    const a = new Analise({
      apenasDiasUteis: false,
      // A amostra tem poucos minutos: mínimo menor que o de produção.
      minimoAmostras: 10,
      faixas: {
        manha: Array.from({ length: 180 }, (_, i) => [i * 8, i * 8 + 4] as [number, number]),
        tarde: [],
        livre: Array.from({ length: 180 }, (_, i) => [i * 8 + 4, i * 8 + 8] as [number, number]),
      },
    })
    a.adicionar(leituras)
    const f = a.resultado()
    const fatores = Object.values(f.celulas)
      .map((c) => c.manha)
      .filter((x) => x !== null)
      .toSorted((x, y) => x - y)
    expect(fatores.length).toBeGreaterThan(20)
    expect(fatores[Math.floor(fatores.length / 2)]!).toBeLessThan(1.2)
    expect(fatores.at(-1)!).toBeLessThan(6)
    expect(f.acimaDoTeto).toBe(0)

    // Velocidade "andando" (p75 por tempo) por célula: ônibus urbano, sem absurdos.
    const v = Object.values(f.celulas)
      .map((c) => c.v[0])
      .toSorted((x, y) => x - y)
    expect(v[Math.floor(v.length / 2)]!).toBeGreaterThan(12)
    expect(v[Math.floor(v.length / 2)]!).toBeLessThan(40)
    expect(v.at(-1)!).toBeLessThanOrEqual(80)
    // Os corredores têm ônibus suficientes para medir (pontos sobre as avenidas).
    const corredores: Record<string, Ponto> = {
      antonioCarlos: [-19.8875, -43.9504],
      cristianoMachado: [-19.8851, -43.9289],
      amazonas: [-19.9305, -43.9597],
      contorno: [-19.9394, -43.9333],
    }
    for (const [via, [lat, lon]] of Object.entries(corredores)) {
      const vizinhas = [-0.002, 0, 0.002].flatMap((d) =>
        [-0.002, 0, 0.002].map((g) => fatorEm(f, [lat + d, lon + g])),
      )
      expect({ via, temDados: vizinhas.some(Boolean) }).toEqual({ via, temDados: true })
    }
  })
})
