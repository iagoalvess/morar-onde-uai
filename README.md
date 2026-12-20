# Morar onde, uai?

Descubra em quais bairros de Belo Horizonte procurar imóvel a partir da sua rotina. A pessoa diz aonde vai todo dia, como vai e o que mais pesa (tempo de viagem, preço, comércio perto, silêncio, segurança), e o site mostra os bairros que atendem, com o porquê de cada um e links para buscar imóveis nos portais.

Não tem servidor, cadastro nem histórico: é uma página estática que faz toda a conta no navegador, com arquivos gerados a partir de dados abertos da Prefeitura, da BHTrans, da Sejusp-MG, do IBGE e do OpenStreetMap. As respostas não são salvas nem enviadas a lugar nenhum; só vão para o endereço da página se a pessoa copiar o link.

Publicado em https://morar-onde-uai.pages.dev.

## Estrutura do repositório

```
dados/    baixa as fontes e gera os arquivos do site (TypeScript, Node)
  src/tempos/  cálculo dos tempos de viagem de cada bairro até cada lugar
site/     a página (Vite, React, TypeScript, Tailwind)
  public/      dados/ (gerado; tempos/*.bin fora do git), fotos/, logos/, _headers
transito/ gravador do feed de ônibus (Cloudflare Worker + R2), para medir a lentidão no pico
marca/    ícone em SVG
CONTEXTO.md  estado do projeto, decisões e visão de futuro (comece por aqui)
```

O formato de cada arquivo que `dados/` gera e `site/` lê está em [CONTRATO.md](CONTRATO.md).

## Como rodar

Requer Node 22.18 ou mais novo.

```sh
npm install        # instala os dois pacotes (npm workspaces)
npm run dev        # a página em modo de desenvolvimento, com os dados já no repositório
npm run build      # site/dist

npm run lint       # oxlint
npm run format     # Prettier (format:check só confere)
npm run typecheck  # tsc --noEmit em cada pacote
npm run test       # Vitest
```

Os JSONs gerados (`bairros.json`, `lugares.json`, `tempos/indice.json`) ficam no git. As tabelas de tempo (`site/public/dados/tempos/*.bin`, cerca de 10 MB, refeitas todo mês) ficam fora, para não inchar o histórico. Para rodar o site com elas, baixe as da versão publicada:

```sh
node .github/baixar-tempos.mjs     # copia os .bin de morar-onde-uai.pages.dev
```

O script confere o tamanho de cada arquivo contra o `indice.json` local. Se você mudou bairros ou lugares, os publicados não servem mais e ele avisa: aí rode `npm run tempos` (precisa de `npm run baixar` antes).

## Atualização dos dados

```sh
npm run baixar     # baixa as fontes para dados/brutos/ (grande, fora do git)
npm run gerar      # refaz bairros.json e lugares.json em site/public/dados/
npm run tempos     # refaz site/public/dados/tempos/ (demorado; os .bin não vão para o git)
```

- Fontes, colunas usadas e regras de cada arquivo: [`dados/DADOS.md`](dados/DADOS.md).
- Como os tempos de viagem são calculados (ônibus, metrô, a pé, bicicleta, carro): [`dados/src/tempos/LEIAME.md`](dados/src/tempos/LEIAME.md).

No GitHub, o workflow **Dados** (`.github/workflows/dados.yml`) faz isso sozinho todo dia 20 e pode ser rodado à mão em **Actions → Dados → Run workflow**. Ele guarda os downloads no cache do Actions, testa o resultado e, se algo mudou, publica direto no Pages e depois faz o commit dos JSONs na `main` (os `.bin` vão só para o Pages). Os tempos só são recalculados quando o GTFS, o OSM, a lista de lugares ou o código em `dados/src/tempos/` mudaram desde a última vez (a impressão digital fica em `.github/tempos.sha256`); senão, os `.bin` vêm da versão publicada. Para forçar, marque **Recalcular os tempos** ao rodar à mão.

O workflow **Deploy** (push na `main`) também busca os `.bin` na versão publicada antes do build. Assim, a versão no ar é a fonte dos `.bin`: se ela sumir, rode o workflow **Dados** com **Recalcular os tempos**. Antes de publicar, os dois conferem os limites do Pages (25 MiB por arquivo, 20 mil arquivos).

Encontrou um dado errado? Abra uma issue com o formulário **Encontrou um dado errado no bairro?**.

## Publicação

O site fica no **Cloudflare Pages** (o Pages clássico, não Workers), em `morar-onde-uai.pages.dev`. A cada push na `main` que mexa em `site/`, o workflow **Deploy** testa, faz o build e publica. O **CI** confere lint, formatação, tipos, testes e build em todo push e pull request.

Para deixar tudo pronto, uma vez só:

1. **Criar o projeto no Pages.** Com o Wrangler logado (`npx wrangler login`):

   ```sh
   npx wrangler pages project create morar-onde-uai --production-branch=main
   ```

   O Wrangler mais novo às vezes oferece converter o projeto em Worker ou cria um Worker no lugar. Recuse e fique com o Pages: o comando certo é sempre `pages project create`, e a publicação é sempre `wrangler pages deploy`. Se o painel do Cloudflare (**Workers & Pages**) mostrar um **Worker** chamado `morar-onde-uai` em vez de um projeto **Pages**, apague o Worker (**Settings → Delete**) e rode o comando de novo. Para conferir: `npx wrangler pages project list` deve listar `morar-onde-uai` com o domínio `morar-onde-uai.pages.dev`.

2. **Primeira publicação, do seu computador:** `npm run baixar`, `npm run gerar`, `npm run tempos` e `npm run deploy`. Ainda não há versão publicada de onde baixar os `.bin`, então eles precisam ser gerados aqui. Abra https://morar-onde-uai.pages.dev e confira.

3. **Criar o repositório público no GitHub** (`morar-onde-uai`) e enviar a `main`.

4. **Criar o token do Cloudflare:** ícone de perfil → **My Profile** → **API Tokens** → **Create Token** → **Create Custom Token**, com a permissão **Account → Cloudflare Pages → Edit** só na sua conta. Copie o token.

5. **Copiar o Account ID:** em **Workers & Pages**, na coluna da direita.

6. **Cadastrar os dois segredos no GitHub:** no repositório, **Settings → Secrets and variables → Actions → New repository secret**:
   - `CLOUDFLARE_API_TOKEN`: o token do passo 4;
   - `CLOUDFLARE_ACCOUNT_ID`: o ID do passo 5.

7. **Permitir o commit do bot:** em **Settings → Actions → General → Workflow permissions**, marque **Read and write permissions** (o workflow Dados grava os dados novos na `main`). Se proteger a `main` com regras que bloqueiam push direto, libere o GitHub Actions nelas.

8. **Testar:** em **Actions → Deploy → Run workflow**. Depois, **Actions → Dados → Run workflow** para a primeira atualização completa (pode levar horas por causa dos tempos).

Sem os segredos, os workflows rodam o build e pulam a publicação.

## Licenças

- **Código:** [MIT](LICENSE).
- **Dados, fotos e marcas:** cada fonte com o autor e a licença em [CREDITOS.md](CREDITOS.md). Os tempos de viagem usam o OpenStreetMap: © colaboradores do OpenStreetMap, ODbL.

## Aviso

Projeto independente. Não é site oficial da Prefeitura de Belo Horizonte, da BHTrans, da Sejusp-MG nem de nenhum portal de imóveis. Os números são estimativas a partir de dados públicos: confira o imóvel e o trajeto antes de decidir.
