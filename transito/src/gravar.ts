// Baixa o feed e guarda como veio (comprimido, se COMPRIMIR não for "nao"). Nada de leitura do CSV aqui: no plano gratuito o
// Worker tem ~10 ms de CPU por execução. A limpeza fica na análise (dados/src/transito).
import { chaveDoMinuto } from './calendario.ts'

export const ENDERECO_FEED = 'https://temporeal.pbh.gov.br/?param=C'

/** Sem user-agent de navegador o firewall do feed responde 403 (cade-o-busao, docs/fase-0.md). */
const CABECALHOS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
  Accept: 'text/csv,text/plain,*/*',
  'Accept-Language': 'pt-BR,pt;q=0.9',
  // Sem compressão na rede: descomprimir br/gzip gastaria CPU do Worker (a espera da rede não conta).
  'Accept-Encoding': 'identity',
}
const TEMPO_LIMITE_MS = 25_000
/** Esperas antes de tentar de novo, se o firewall recusar; somadas, cabem folgadas no minuto. */
const ESPERAS_MS = [5_000, 15_000]

/** O que a gravação precisa de um bucket R2 (o binding do Worker serve; a pasta local também). */
export interface Destino {
  put(
    chave: string,
    corpo: ArrayBuffer,
    opcoes: { httpMetadata: { contentType: string }; customMetadata: Record<string, string> },
  ): Promise<unknown>
}

export interface Gravacao {
  chave: string
  /** bytes do CSV como veio */
  bytes: number
  /** bytes gravados (iguais a `bytes` sem compressão) */
  gravados: number
}

/**
 * Busca o feed e grava em `AAAA/MM/DD/hh/mm.csv.gz` (ou `.csv`, sem compressão). Lança erro se o feed
 * não respondeu um CSV.
 */
export async function gravarMinuto(
  destino: Destino,
  instante: Date | number,
  {
    comprimir = true,
    buscar = fetch,
    esperas = ESPERAS_MS,
  }: { comprimir?: boolean; buscar?: typeof fetch; esperas?: readonly number[] } = {},
): Promise<Gravacao> {
  // O firewall do feed recusa (403) alguns minutos ao acaso vindos da Cloudflare (medido em 20/12/2026:
  // 3 de 15). Tenta de novo depois de esperar; a espera não conta no limite de CPU.
  let resposta: Response
  let anexo: string
  for (let tentativa = 0; ; tentativa++) {
    resposta = await buscar(ENDERECO_FEED, {
      headers: CABECALHOS,
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    })
    // O servidor diz text/html mesmo quando manda CSV; o que distingue o CSV da página de bloqueio
    // (403 do firewall) é o anexo "tempo_real_convencional_csv_….csv".
    anexo = resposta.headers.get('content-disposition') ?? ''
    if (resposta.ok && resposta.body && anexo.includes('.csv')) break
    await resposta.body?.cancel()
    if (tentativa >= esperas.length)
      throw new Error(
        `Feed respondeu HTTP ${resposta.status} sem CSV em ${tentativa + 1} tentativas (content-disposition: "${anexo}")`,
      )
    await new Promise((r) => setTimeout(r, esperas[tentativa]))
  }

  // O R2 exige tamanho conhecido para gravar um fluxo: junta tudo num ArrayBuffer antes.
  let corpo: ArrayBuffer
  let bytes = 0
  if (comprimir) {
    // Conta os bytes no caminho, sem ler o CSV. A compressão é nativa (CompressionStream).
    const contar = new TransformStream<Uint8Array, Uint8Array>({
      transform(pedaco, saida) {
        bytes += pedaco.byteLength
        saida.enqueue(pedaco)
      },
    })
    corpo = await new Response(
      resposta.body.pipeThrough(contar).pipeThrough(new CompressionStream('gzip')),
    ).arrayBuffer()
  } else {
    corpo = await resposta.arrayBuffer()
    bytes = corpo.byteLength
  }

  const chave = chaveDoMinuto(instante, comprimir)
  await destino.put(chave, corpo, {
    // Sem contentEncoding de propósito: com "gzip" ali, quem baixa recebe o CSV já descomprimido.
    httpMetadata: { contentType: comprimir ? 'application/gzip' : 'text/csv' },
    customMetadata: { bytes: String(bytes), arquivo: anexo.match(/filename=([^;]+)/)?.[1] ?? '' },
  })
  return { chave, bytes, gravados: corpo.byteLength }
}
