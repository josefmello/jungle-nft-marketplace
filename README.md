# Kurio — NFT Marketplace (desafio Frontend Jungle Gaming)

SPA em React que implementa o fluxo do Figma do desafio: catálogo com busca e filtros, detalhe do NFT,
carrinho, login/cadastro, checkout com cotação revalidada, acompanhamento do pedido em tempo real,
perfil e carteiras.

Não há backend real: a API REST e o WebSocket são simulados no navegador com **MSW**, com um banco em
`localStorage`. O frontend fala HTTP e Socket.IO de verdade; trocar o mock por um servidor é desligar
`VITE_MOCKS` e apontar a URL (ver [ARCHITECTURE.md](ARCHITECTURE.md)).

## Rodar

```bash
npm install
npm run dev            # http://localhost:5173
```

| comando | o que faz |
|---|---|
| `npm run check` | typecheck + lint + build + testes E2E (o "está tudo certo?") |
| `npm run typecheck` | TypeScript sem emitir |
| `npm run lint` | oxlint em `src` e `tests` |
| `npm test` | Playwright, desktop (1440) e mobile (Pixel 7) |
| `npm run test:ui` | Playwright em modo interativo |
| `npm run build` / `npm run preview` | build de produção e servidor local dele |
| `npm run lighthouse` | Lighthouse no build: 3 rodadas por perfil, mediana em `lighthouse/resumo.json` |

Na primeira vez: `npx playwright install chromium`.

## Contas de teste

| e-mail | senha |
|---|---|
| `ana@teste.dev` | `Senha@123` |
| `bruno@teste.dev` | `Senha@123` |

Cupons: `JUNGLE10` (10%), `BEMVINDO5` (5%), `EXPIRADO` (para ver o erro).
As senhas são guardadas como hash SHA-256 no banco simulado; nada disso é credencial real.

## Cenários de falha

O painel **Cenários da demonstração** (botão redondo no canto inferior direito, só com os mocks ligados) ou `?cenario=<nome>` na URL liga
condições ruins de rede e de negócio, para ver como a interface reage:

| cenário | o que acontece |
|---|---|
| `lento` / `latencia-variavel` | respostas de 1,5–2,5 s ou aleatórias |
| `offline` / `erro-servidor` | rede cai / 503 em tudo |
| `vazio` | catálogo sem resultados |
| `sessao-curta` / `sessao-5s` | o token expira em 45 s / 5 s e a interface pede login de novo sem perder o carrinho |
| `preco-muda` | o preço sobe 10% durante o checkout (chega por socket) |
| `esgota-no-checkout` | a edição esgota entre o carrinho e a confirmação |
| `timeout-pedido` | o servidor cria o pedido mas a resposta não volta a tempo |
| `pagamento-recusado` | o pedido termina como recusado |

"Restaurar dados iniciais", no mesmo painel, volta o banco ao estado inicial.

## Lighthouse

Build de produção, mediana de 3 rodadas, página inicial (relatórios em [`lighthouse/`](lighthouse/)):

| perfil | desempenho | acessibilidade | boas práticas | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|
| celular | 100 | 100 | 100 | 100 | 0,9 s | 0 | 80 ms |
| desktop | 100 | 100 | 100 | 100 | 0,7 s | 0,002 | 0 ms |

As páginas além da inicial são carregadas sob demanda (cada uma tem 5–9 KB).

## Stack

Vite · React 19 · TypeScript · TanStack Router · TanStack Query · Axios · socket.io-client ·
Tailwind 4 · shadcn/ui (Base UI) · Zod · MSW · Playwright.

As decisões e o porquê de cada uma estão em [ARCHITECTURE.md](ARCHITECTURE.md).

## O que ficou fora e por quê

- **Imagens:** as 4 artes do Figma do desafio mais 12 feitas no mesmo estilo (gerada com IA a partir
  das 4 como referência), recortadas e em WebP (~30 KB cada), em `public/nfts/`. São 16 personagens
  distribuídos entre os 64 NFTs.
- **"Criadores" e "Aprenda":** aparecem no menu como "em breve"; não fazem parte do fluxo de compra.
- **Newsletter:** valida o e-mail e avisa que ainda não está disponível, em vez de fingir um envio.
- **Carteira cripto real (MetaMask etc.):** a carteira é um endereço cadastrado no perfil; não há
  assinatura on-chain.

## Uso de IA

A Jungle liberou o uso de ferramentas de IA neste desafio. Este projeto foi construído com o Claude
(Anthropic) como par de programação: eu defini o escopo e as prioridades, revisei e testei cada parte,
e a IA escreveu boa parte do código sob essa direção. Os testes E2E e os cenários de falha existem
justamente para que o comportamento seja verificável por quem avalia, e não dependa de confiar em mim
ou na ferramenta.
