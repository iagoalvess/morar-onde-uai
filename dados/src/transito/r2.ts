// Cópia das gravações do R2 para uma pasta local, pela API compatível com S3. Assinatura AWS
// Signature V4 feita aqui mesmo (só node:crypto e fetch), para não trazer o SDK da AWS.
// Credenciais (token de API do R2 com leitura no bucket), em variáveis de ambiente:
//   R2_CONTA (id da conta Cloudflare), R2_CHAVE (Access Key ID), R2_SEGREDO (Secret Access Key),
//   R2_BUCKET (padrão "morar-onde-uai-transito").
import { createHash, createHmac } from 'node:crypto'
import { mkdir, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

export interface Credenciais {
  chave: string
  segredo: string
  regiao: string
  servico: string
}

const sha256 = (dado: string | Uint8Array) => createHash('sha256').update(dado).digest('hex')
const hmac = (chave: string | Buffer, dado: string) => createHmac('sha256', chave).update(dado).digest()

/** Codificação da RFC 3986 que a assinatura exige (encodeURIComponent deixa passar !'()*). */
export const codificar = (s: string) =>
  encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)

/**
 * Cabeçalhos assinados (Authorization e x-amz-date) para uma requisição sem corpo.
 * `cabecalhos` deve trazer o host; nomes em minúsculas.
 */
export function assinar(
  metodo: string,
  url: URL,
  cabecalhos: Record<string, string>,
  cred: Credenciais,
  quando: Date,
  hashCorpo = sha256(''),
): Record<string, string> {
  const amzData = quando
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
  const dia = amzData.slice(0, 8)
  const todos: Record<string, string> = { ...cabecalhos, 'x-amz-date': amzData }
  const nomes = Object.keys(todos)
    .map((n) => n.toLowerCase())
    .toSorted()
  const canonicos = nomes.map((n) => `${n}:${String(todos[n]).trim().replace(/\s+/g, ' ')}\n`).join('')
  const assinados = nomes.join(';')
  const caminho = url.pathname
    .split('/')
    .map((s) => codificar(decodeURIComponent(s)))
    .join('/')
  const consulta = [...url.searchParams.entries()]
    .map(([k, v]) => [codificar(k), codificar(v)] as const)
    .toSorted(([a, x], [b, y]) => (a === b ? (x < y ? -1 : 1) : a < b ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`)
    .join('&')
  const pedido = [metodo, caminho || '/', consulta, canonicos, assinados, hashCorpo].join('\n')
  const escopo = `${dia}/${cred.regiao}/${cred.servico}/aws4_request`
  const texto = ['AWS4-HMAC-SHA256', amzData, escopo, sha256(pedido)].join('\n')
  const chaveAssinatura = hmac(
    hmac(hmac(hmac(`AWS4${cred.segredo}`, dia), cred.regiao), cred.servico),
    'aws4_request',
  )
  const assinatura = createHmac('sha256', chaveAssinatura).update(texto).digest('hex')
  return {
    ...todos,
    authorization: `AWS4-HMAC-SHA256 Credential=${cred.chave}/${escopo}, SignedHeaders=${assinados}, Signature=${assinatura}`,
  }
}

export interface ConfigR2 {
  conta: string
  bucket: string
  cred: Credenciais
}

export function configDoAmbiente(env: NodeJS.ProcessEnv = process.env): ConfigR2 | null {
  const { R2_CONTA, R2_CHAVE, R2_SEGREDO } = env
  if (!R2_CONTA || !R2_CHAVE || !R2_SEGREDO) return null
  return {
    conta: R2_CONTA,
    bucket: env.R2_BUCKET || 'morar-onde-uai-transito',
    cred: { chave: R2_CHAVE, segredo: R2_SEGREDO, regiao: 'auto', servico: 's3' },
  }
}

async function pedir(cfg: ConfigR2, caminho: string, consulta: Record<string, string> = {}) {
  const url = new URL(`https://${cfg.conta}.r2.cloudflarestorage.com/${cfg.bucket}${caminho}`)
  for (const [k, v] of Object.entries(consulta)) url.searchParams.set(k, v)
  const hash = sha256('')
  const cab = assinar(
    'GET',
    url,
    { host: url.host, 'x-amz-content-sha256': hash },
    cfg.cred,
    new Date(),
    hash,
  )
  const resposta = await fetch(url, { headers: cab, signal: AbortSignal.timeout(60_000) })
  if (!resposta.ok) throw new Error(`R2 ${url.pathname}: HTTP ${resposta.status} ${await resposta.text()}`)
  return resposta
}

const xml = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')

/** Lista as chaves (com tamanho) sob um prefixo. */
export async function listar(cfg: ConfigR2, prefixo = ''): Promise<{ chave: string; bytes: number }[]> {
  const saida: { chave: string; bytes: number }[] = []
  let continuacao: string | undefined
  do {
    const consulta: Record<string, string> = { 'list-type': '2', 'max-keys': '1000', prefix: prefixo }
    if (continuacao) consulta['continuation-token'] = continuacao
    const corpo = await (await pedir(cfg, '', consulta)).text()
    for (const [, item] of corpo.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
      const chave = item?.match(/<Key>([\s\S]*?)<\/Key>/)?.[1]
      const bytes = Number(item?.match(/<Size>(\d+)<\/Size>/)?.[1] ?? 0)
      if (chave) saida.push({ chave: xml(chave), bytes })
    }
    continuacao = /<IsTruncated>true<\/IsTruncated>/.test(corpo)
      ? xml(corpo.match(/<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/)?.[1] ?? '')
      : undefined
  } while (continuacao)
  return saida
}

/** Baixa para `pasta` o que ainda não está lá (mesmo caminho da chave). Devolve quantos baixou. */
export async function sincronizar(cfg: ConfigR2, pasta: string, prefixo = '', paralelos = 16) {
  const chaves = await listar(cfg, prefixo)
  const faltam: { chave: string; bytes: number }[] = []
  for (const item of chaves) {
    const existe = await stat(join(pasta, item.chave)).then(
      (s) => s.size === item.bytes,
      () => false,
    )
    if (!existe) faltam.push(item)
  }
  let i = 0
  const trabalhar = async () => {
    while (i < faltam.length) {
      const { chave } = faltam[i++]!
      const bytes = new Uint8Array(
        await (await pedir(cfg, `/${chave.split('/').map(codificar).join('/')}`)).arrayBuffer(),
      )
      const destino = join(pasta, chave)
      await mkdir(dirname(destino), { recursive: true })
      await writeFile(destino, bytes)
    }
  }
  await Promise.all(Array.from({ length: paralelos }, trabalhar))
  return { noBucket: chaves.length, baixados: faltam.length }
}
