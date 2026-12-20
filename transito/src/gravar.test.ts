import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { ENDERECO_FEED, gravarMinuto, type Destino } from './gravar.ts'
import worker from './worker.ts'

const CSV =
  'EV;HR;LT;LG;NV;VL;NL;DG;SV;DT\n' +
  '105;20270201071500;-19,9;-43,9;40505;12;5559;217;1;9016\n' +
  '105;20270201071502;-19,8;-43,95;31282;0;33;178;0;32397\n'

function destinoFalso() {
  const gravados = new Map<string, { corpo: ArrayBuffer; meta: Record<string, string> }>()
  const destino: Destino = {
    async put(chave, corpo, opcoes) {
      gravados.set(chave, { corpo, meta: opcoes.customMetadata })
    },
  }
  return { destino, gravados }
}

const feedFalso =
  (status = 200, corpo = CSV, anexo = 'attachment; filename=tempo_real_convencional_csv_010227071500.csv') =>
  async (url: string | URL | Request, init?: RequestInit) => {
    expect(String(url)).toBe(ENDERECO_FEED)
    expect(new Headers(init?.headers).get('user-agent')).toMatch(/Chrome/)
    return new Response(corpo, { status, headers: anexo ? { 'content-disposition': anexo } : {} })
  }

const instante = Date.UTC(2027, 1, 1, 10, 15) // 1/2/2027 7h15 em Brasília, segunda

describe('gravação', () => {
  it('grava o CSV como veio, em gzip, na chave do minuto', async () => {
    const { destino, gravados } = destinoFalso()
    const g = await gravarMinuto(destino, instante, { buscar: feedFalso() as typeof fetch })
    expect(g.chave).toBe('2027/02/01/07/15.csv.gz')
    expect(g.bytes).toBe(new TextEncoder().encode(CSV).byteLength)
    const item = gravados.get(g.chave)!
    expect(gunzipSync(new Uint8Array(item.corpo)).toString()).toBe(CSV)
    expect(item.meta.arquivo).toBe('tempo_real_convencional_csv_010227071500.csv')
  })

  it('sem compressão, grava o CSV puro em .csv', async () => {
    const { destino, gravados } = destinoFalso()
    const g = await gravarMinuto(destino, instante, { comprimir: false, buscar: feedFalso() as typeof fetch })
    expect(g.chave).toBe('2027/02/01/07/15.csv')
    expect(g.gravados).toBe(g.bytes)
    expect(new TextDecoder().decode(gravados.get(g.chave)!.corpo)).toBe(CSV)
  })

  it('não grava a página de bloqueio do firewall', async () => {
    const { destino, gravados } = destinoFalso()
    await expect(
      gravarMinuto(destino, instante, {
        buscar: feedFalso(403, '<html>Acesso Bloqueado', '') as typeof fetch,
        esperas: [0, 0],
      }),
    ).rejects.toThrow(/HTTP 403 sem CSV em 3 tentativas/)
    // 200 sem o anexo .csv também não é o feed
    await expect(
      gravarMinuto(destino, instante, { buscar: feedFalso(200, '<html>', '') as typeof fetch, esperas: [] }),
    ).rejects.toThrow(/sem CSV/)
    expect(gravados.size).toBe(0)
  })

  it('tenta de novo quando o firewall recusa um minuto', async () => {
    const { destino, gravados } = destinoFalso()
    let chamadas = 0
    const buscar = (async (...args: Parameters<typeof fetch>) =>
      ++chamadas === 1
        ? feedFalso(403, '<html>Acesso Bloqueado', '')(...args)
        : feedFalso()(...args)) as typeof fetch
    await gravarMinuto(destino, instante, { buscar, esperas: [0, 0] })
    expect(chamadas).toBe(2)
    expect(gravados.size).toBe(1)
  })

  it('o Worker não busca nada fora da janela', async () => {
    const { destino, gravados } = destinoFalso()
    const original = globalThis.fetch
    let chamadas = 0
    globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {
      chamadas++
      return feedFalso()(...args)
    }) as typeof fetch
    try {
      const env = { FEED: destino as unknown as R2Bucket, GRAVAR_SEMPRE: 'nao' }
      const sabado = Date.UTC(2027, 1, 6, 13, 0)
      await worker.scheduled({ scheduledTime: sabado, cron: '', noRetry() {} }, env)
      expect(chamadas).toBe(0)
      await worker.scheduled({ scheduledTime: instante, cron: '', noRetry() {} }, env)
      expect(chamadas).toBe(1)
      expect([...gravados.keys()]).toEqual(['2027/02/01/07/15.csv.gz'])
    } finally {
      globalThis.fetch = original
    }
  })
})
