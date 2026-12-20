import { describe, expect, it } from 'vitest'
import { assinar, codificar, configDoAmbiente } from './r2.ts'

describe('assinatura AWS SigV4', () => {
  it('confere com o exemplo da documentação da AWS (IAM ListUsers)', () => {
    // https://docs.aws.amazon.com/IAM/latest/UserGuide/create-signed-request.html (exemplo clássico)
    const url = new URL('https://iam.amazonaws.com/?Action=ListUsers&Version=2010-05-08')
    const cab = assinar(
      'GET',
      url,
      { host: 'iam.amazonaws.com', 'content-type': 'application/x-www-form-urlencoded; charset=utf-8' },
      {
        chave: 'AKIDEXAMPLE',
        segredo: 'wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY',
        regiao: 'us-east-1',
        servico: 'iam',
      },
      new Date('2015-08-30T12:36:00Z'),
    )
    expect(cab['x-amz-date']).toBe('20150830T123600Z')
    expect(cab.authorization).toBe(
      'AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20150830/us-east-1/iam/aws4_request, ' +
        'SignedHeaders=content-type;host;x-amz-date, ' +
        'Signature=5d672d79c15b13162d9279b0855cfba6789a8edb4c82c400e06b5924a6f2b5d7',
    )
  })

  it('codifica como a RFC 3986', () => {
    expect(codificar("a b/c!*'()~")).toBe('a%20b%2Fc%21%2A%27%28%29~')
  })

  it('só liga o R2 com as três credenciais', () => {
    expect(configDoAmbiente({ R2_CONTA: 'x', R2_CHAVE: 'y' })).toBeNull()
    expect(configDoAmbiente({ R2_CONTA: 'x', R2_CHAVE: 'y', R2_SEGREDO: 'z' })?.bucket).toBe(
      'morar-onde-uai-transito',
    )
  })
})
