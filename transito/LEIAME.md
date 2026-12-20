# Trânsito medido pelos ônibus

O tempo de carro do site usa uma velocidade por tipo de via. Esta pasta mede a lentidão real no pico com o feed de posição dos ônibus da PBH, e a análise transforma isso em fatores por região da cidade (`dados/transito/fatores.json`).

Duas partes:

1. **Gravador** (`transito/`): um Cloudflare Worker com cron. Nos dias úteis da primeira semana de cada mês, das 6h às 20h, ele baixa o feed a cada minuto e guarda no R2. Ele não lê o CSV: no plano gratuito, cada execução tem ~10 ms de CPU.
2. **Análise** (`dados/src/transito/`): copia as gravações do R2 para `dados/brutos/transito/` (fora do git), limpa, mede as velocidades e escreve `dados/transito/fatores.json`.

## Gravador

- **Fonte:** `https://temporeal.pbh.gov.br/?param=C` (PBH/SUMOB, CC-BY). É um CSV separado por `;` com o cabeçalho `EV; HR; LT; LG; NV; VL; NL; DG; SV; DT`. O firewall bloqueia pedidos sem user-agent de navegador, então o Worker manda um. Os detalhes do feed estão em `cade-o-busao/docs/fase-0.md`.
- **Quando grava:** o cron `* 9-22 1-7 * *` (UTC) roda a cada minuto dos dias 1 a 7, das 6h às 19h59 de Brasília. O código descarta sábado, domingo e feriado (nacionais, Carnaval, Quarta de Cinzas, Sexta Santa, Corpus Christi e os de BH: 15/8 e 8/12) sem buscar nada. Os dias 1 a 7 têm cada dia da semana uma vez, então cada mês grava 3 a 5 dias úteis.
- **O que grava:** o CSV como veio, na chave `AAAA/MM/DD/hh/mm.csv` (hora de Brasília). Com `COMPRIMIR = "sim"`, comprime em gzip pelo `CompressionStream` nativo e grava em `….csv.gz`, mas gasta CPU demais (ver abaixo). Se o feed não responde um CSV (403 do firewall, página de erro), tenta de novo depois de 5 s e de 15 s; se ainda falhar, não grava nada e a execução aparece como falha no painel. Em 20/12/2026, o firewall recusou 3 de 15 minutos vindos da Cloudflare, ao acaso.
- **Teste local**, sem a Cloudflare:
  - `npm run dev -w transito` sobe o Worker com um R2 local (em `.wrangler/`). `curl "http://localhost:8787/__scheduled?cron=*+9-22+1-7+*+*"` dispara uma gravação.
  - `npm run gravar -w transito -- 3` roda o mesmo código por 3 horas, gravando em `transito/brutos/` (fora do git), em qualquer dia e horário.

### Custo no plano gratuito

Medido em 20/12/2026 (domingo, ~2.430 ônibus no feed). Num dia útil passam de 2.600, então as contas usam ~50 KB por gravação.

|                                       | por mês                                                             | limite gratuito     |
| ------------------------------------- | ------------------------------------------------------------------- | ------------------- |
| Execuções do cron                     | 7 dias × 14 h × 60 = **5.880** (só as dos dias úteis buscam o feed) | 100 mil **por dia** |
| Escritas no R2 (classe A)             | 5 dias × 14 h × 60 = **4.200**                                      | 1 milhão            |
| Tamanho de uma gravação               | ~150 KB de CSV → **~46 KB** em gzip                                 | —                   |
| Espaço novo no R2                     | 4.200 × ~165 KB ≈ **690 MB** (com gzip: ~210 MB)                    | 10 GB no total      |
| Leituras no R2 (classe B), na análise | ~4.200 GET + ~5 listagens                                           | 10 milhões          |
| Saída de dados do R2                  | grátis                                                              | —                   |

Com a regra de expiração de 180 dias (passo 4 abaixo), o bucket fica em ~4 GB.

**CPU (medido na Cloudflare em 20/12/2026):** com gzip, 10–14 ms por execução, no limite dos 10 ms do plano gratuito; sem gzip, 1–2 ms. Por isso o padrão é `COMPRIMIR = "nao"`. O Worker também pede o feed sem compressão na rede (`Accept-Encoding: identity`) e não lê o CSV. A análise lê os dois formatos.

### Passos do autor (uma vez)

1. Ative o R2 na conta Cloudflare (painel → R2 → _Purchase R2 / Enable_). O plano gratuito pede um cartão cadastrado, mas não cobra dentro dos limites acima.
2. Entre na conta pelo terminal: `npx wrangler login`. Num ambiente sem navegador, use `CLOUDFLARE_API_TOKEN` com um token que tenha _Workers Scripts: Edit_ e _Workers R2 Storage: Edit_.
3. Crie o bucket: `npx wrangler r2 bucket create morar-onde-uai-transito`
4. Crie a regra de expiração: `npx wrangler r2 bucket lifecycle add morar-onde-uai-transito expira-180-dias --expire-days 180`
5. Publique: `npm run deploy -w transito`
6. Para conferir sem esperar o dia 1, publique com cron a cada minuto e gravação sempre ligada. Acompanhe por 2 ou 3 minutos com `npx wrangler tail` e veja se as chaves aparecem com `npx wrangler r2 object list morar-onde-uai-transito`. Depois volte ao normal com `npm run deploy -w transito`. A publicação de teste é:
   `npx wrangler deploy --var GRAVAR_SEMPRE:sim --triggers "* * * * *"`
   (o comando roda dentro de `transito/`).
7. Crie o token de leitura da análise: painel → R2 → _Manage R2 API Tokens_ → _Create API token_, com permissão _Object Read only_ e acesso só a este bucket. Guarde o _Access Key ID_, o _Secret Access Key_ e o _Account ID_ (aparece na mesma página) no seu `.env` local, que já fica fora do git:
   ```
   R2_CONTA=<Account ID>
   R2_CHAVE=<Access Key ID>
   R2_SEGREDO=<Secret Access Key>
   ```

## Análise

```
node --env-file=.env dados/src/transito/gerar.ts            # copia do R2 o que falta e gera
node dados/src/transito/gerar.ts transito/brutos            # só uma pasta local
node dados/src/transito/gerar.ts --todos-os-dias --minimo=10 # testes com gravação de fim de semana
```

`R2_PREFIXO=2027/` limita a cópia a um ano (ou `2027/03/` a um mês). As pastas lidas, quando nenhuma é passada, são `dados/brutos/transito` (a cópia do R2) e `transito/brutos` (o gravador local). A análise também lê o formato do gravador antigo de teste (`imovel-bh/privado/dados-teste/feed`).

Como mede:

1. Junta as leituras por veículo (`NV`) em ordem de `HR`. Uma leitura com o mesmo `HR` de uma já vista é repetida e sai. Isso acontece com ônibus sem sinal novo, que reaparecem igual no minuto seguinte.
2. Cada par de leituras seguidas forma um **trecho**. A velocidade dele é ΔDT ÷ ΔHR (`DT` são os metros desde o início da viagem). O trecho é descartado quando:
   - o ônibus está fora de viagem (`SV` diferente de 1 e 2) ou mudou de linha ou de sentido;
   - o intervalo fica fora de 20–150 s;
   - o `DT` diminuiu (nova viagem);
   - o ônibus andou menos de 30 m: ficou parado o intervalo todo, no ponto, no terminal ou no semáforo. É o que tira as paradas longas nos pontos;
   - andou mais de 3 km;
   - a reta entre as posições não combina com o ΔDT (salto de GPS);
   - a velocidade fica fora de 1,5–80 km/h;
   - a posição está fora de BH.
3. O trecho conta nas células de **250 m** (UTM SIRGAS 2000 / 23S, EPSG:31983) que a reta entre as duas posições cruza. O peso de cada célula é o tempo que o ônibus passou nela.
4. As faixas horárias usam o meio do trecho, em dias úteis fora de feriado: **manhã** 7h–8h30, **tarde** 17h–18h30, **livre** 10h–15h (e 0h–5h, se um dia houver gravação nesse horário).
5. Por célula e faixa, a **velocidade andando** é o percentil 75 das velocidades, ponderado pelo tempo. Usar o p75, e não a média, deixa de fora a maior parte do tempo parado nos pontos. Esse tempo cresce no pico, porque sobe mais gente, e inflaria o fator com algo que o carro não sofre.
6. **Fator** = velocidade andando no horário livre ÷ velocidade andando no pico. Fica entre 1 e 4: acima de 4 é ruído, e o arquivo conta em `acimaDoTeto` quantas células bateram no teto. Uma célula só entra se tiver pelo menos 30 trechos no horário livre e 30 em um dos picos. Um pico com menos de 30 trechos fica `null`.

### Limitações conhecidas

- **Faixas exclusivas.** Na Antônio Carlos, na Cristiano Machado (MOVE), na Amazonas, na Afonso Pena e em outras, o ônibus anda em faixa própria. Ali ele sofre menos que o carro, então o fator tende a **subestimar** a lentidão do carro nesses corredores. Não dá para separar isso sem saber quais trechos têm faixa exclusiva.
- **Só onde passa ônibus.** Ruas sem linha não têm medida, e o cálculo de carro usa o padrão por tipo de via nelas.
- **Primeira semana de janeiro e de julho:** são férias escolares, com trânsito mais leve. Com vários meses gravados, a média dilui esse efeito.

### Formato de `dados/transito/fatores.json`

```ts
{
  geradoEm: string                     // ISO 8601
  dias: string[]                       // "AAAA-MM-DD" com trechos medidos
  trechos: number                      // trechos de ônibus usados
  grade: { epsg: 31983, lado: 250 }    // células quadradas em UTM 23S, metros
  faixas: { manha: string[]; tarde: string[]; livre: string[] }  // ex.: ["07:00-08:30"]
  minimoAmostras: number               // trechos por faixa para valer (30)
  percentil: number                    // 0.75
  fatorMaximo: number                  // 4
  acimaDoTeto: number                  // células cujo fator passou do teto (e foi cortado)
  celulas: Record<string, {            // chave "E_N": canto sudoeste da célula, múltiplos de 250
    manha: number | null               // tempo no pico da manhã = tempo livre × manha (≥ 1); null = poucas amostras
    tarde: number | null               // idem, pico da tarde
    n: [number, number, number]        // trechos que cruzaram a célula: [livre, manhã, tarde]
    v: [number, number | null, number | null]  // velocidade andando dos ônibus, km/h: [livre, manhã, tarde]
  }>
}
```

Para achar a célula de um ponto (e, n) em UTM: `` `${Math.floor(e / 250) * 250}_${Math.floor(n / 250) * 250}` ``. Uma célula que não está no arquivo não tem medida. Cada célula fica numa linha, para o diff mostrar só o que mudou.
