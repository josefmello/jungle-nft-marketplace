# Arquitetura

## Camadas

```
src/
  api/         contratos (tipos), cliente HTTP e endpoints. Única camada que conhece URL e formato.
  state/       TanStack Query (cache), sessão, tempo real. Componentes nunca chamam a API direto.
  pages/       uma por rota. Compõem hooks de state/ e componentes.
  components/  apresentação (ui/ = shadcn em Base UI; o resto, do domínio).
  lib/         funções puras: dinheiro (eth.ts), imagens do Figma (imagens.ts).
  mocks/       MSW: handlers REST, socket, banco em localStorage, cenários.
```

A regra é a direção: `pages → state → api`. Os mocks ficam de fora; dá para apagar `src/mocks` e
ligar um servidor real sem mexer em página nenhuma.

## Contratos

`src/api/contracts.ts` é a fonte dos tipos que cruzam a rede: `Nft`, `Edicao`, `Carrinho`, `Cotacao`,
`Pedido`, eventos de tempo real e `ErroApi`. Erros vêm sempre no mesmo formato
(`{ codigo, mensagem, campos? }`), e o cliente transforma em `ApiError`. A interface decide pelo
`codigo` (`VALIDACAO`, `CONFLITO`, `NAO_AUTORIZADO`, `FALHA_TRANSITORIA`…), nunca pelo texto.

## Dinheiro

Preço trafega como **string decimal em ETH** e toda conta é feita em **wei com `bigint`**
(`src/lib/eth.ts`). `0.1 + 0.2` em ponto flutuante dá `0.30000000000000004`; num carrinho com
desconto percentual e taxa isso vira centavo errado. Porcentagem entra em basis points.

## Estado e cache

- **Servidor é a fonte da verdade.** O TanStack Query guarda o que veio da API; o estado local é só o
  que é da tela (formulário, filtros digitados).
- **Filtros e busca moram na URL** (TanStack Router com `validateSearch`). Link compartilhado abre a
  mesma busca; voltar/avançar funciona. Listas usam chave repetida (`?categoria=a&categoria=b`).
- `staleTime` de 30 s; nova tentativa só em erro transitório (rede/5xx), nunca em 4xx.
- **Dados privados** ficam sob a chave `['privado', idDoUsuario, …]`. Ao sair, um único
  `removeQueries(['privado'])` limpa tudo do usuário, e trocar de conta não mostra dado da anterior.
- **Favoritos são otimistas:** o coração muda na hora, e se a requisição falha o estado volta e
  aparece um aviso.

## Sessão

Token em memória e `localStorage`, enviado no `Authorization`. Quando qualquer resposta vem `401` com
sessão expirada, o cliente dispara o evento `jng:sessao-expirada`; o provedor de sessão apaga o token,
limpa o cache privado e o que o checkout guardou na aba (rascunho, tentativa, cupom), desautentica o socket e avisa que é preciso entrar de novo. O carrinho continua.
Rota privada sem sessão manda para o login com `redirect`, e depois de entrar a pessoa volta para lá.

## Carrinho

O visitante tem carrinho próprio (`X-Cart-Id`). Ao entrar, o carrinho do visitante é **juntado** ao da
conta (`POST /cart/merge`), não descartado. O carrinho tem `versao`; a cotação é pedida com a versão
atual, e uma cotação velha nunca é usada para fechar a compra.

## Checkout

1. **Cotação revalidada** ao entrar na revisão: preço, estoque, cupom e taxa vêm do servidor. Se o preço
   mudou ou algo esgotou, a cotação volta com avisos (`preco_mudou`, `indisponivel`) e a pessoa precisa
   aceitar os novos valores (`POST /cart/sync`) antes de confirmar.
2. **Idempotência:** cada tentativa de compra gera uma `Idempotency-Key`, guardada em `sessionStorage`.
   Se a resposta não volta (timeout, rede), a nova tentativa usa **a mesma chave** e o servidor devolve
   o mesmo pedido em vez de criar outro. Mesma chave com corpo diferente = `409`.
3. **Clique repetido** não cria dois pedidos: o botão trava durante o envio, e a chave cobre o resto.
   E uma cotação fecha no máximo um pedido: chave nova com a mesma cotação recebe `409`.
4. **Refresh no meio:** se já existe pedido criado para a tentativa, a página retoma o pedido.

## Tempo real e reconciliação

Socket.IO só por WebSocket. Eventos: `nft.updated` (preço/estoque) e eventos do pedido do usuário.

- **Dedup e ordem:** cada evento tem `id` e `versao`; evento repetido ou mais velho que o que já está
  no cache é ignorado.
- Um `nft.updated` atualiza o NFT no cache e invalida carrinho e cotação, então a revisão do checkout
  reflete o preço novo sem refresh.
- **Ao reconectar**, o cliente não confia no que perdeu: refaz as consultas pela REST. O socket é
  aceleração; a REST é a verdade.
- O pedido também é consultado a cada 4 s enquanto está pendente, então funciona mesmo com o socket
  caído.

## Acessibilidade

Link "Pular para o conteúdo", foco visível, diálogos que prendem o foco e fecham no ESC, erros de campo
ligados por `aria-describedby` e `aria-invalid`, avisos de mudança em tempo real em região `aria-live`,
animações respeitando `prefers-reduced-motion`. Sem rolagem horizontal em 390, 768 e 1440 px (testado).

## Testes

Playwright de ponta a ponta contra o app com os mocks, em desktop e mobile. Cada teste começa com
navegador limpo. Cobrem: catálogo e filtros pela URL, detalhe, cadastro/login/rota privada, favoritos
com rollback, carrinho e cupons, compra completa, clique repetido, timeout com idempotência, perfil e
carteiras, preço mudando por socket, queda e volta da conexão, acessibilidade e estados de carregamento.

Os cenários de falha são os mesmos que o avaliador pode ligar no painel, então o que o teste prova dá
para ver com os próprios olhos.

## Avaliações

`GET /nfts/:id/reviews` devolve média, total e lista. São só leitura: escrever avaliação pede regra de
quem pode avaliar (só quem comprou?) que o desafio não define. No mock elas são geradas de forma
determinística a partir do id, então o mesmo NFT mostra sempre as mesmas.

## Limitações conhecidas

- O "servidor" roda no mesmo navegador: não há concorrência real entre usuários. Os eventos de outro
  comprador são simulados pelos cenários.
- O mock não reserva estoque enquanto o pedido está pendente (a baixa acontece na confirmação). Para o
  "mercado ao vivo" não vender acima do estoque nessa janela, ele não mexe em NFT com pedido pendente.
- Base da API (`/api`) e URL do socket estão fixas no código; num deploy real viriam de variável de
  ambiente.
- O bundle de demonstração inclui o MSW (os mocks ficam ligados no build para o avaliador navegar).
  Com `VITE_MOCKS=off` o app não carrega os mocks.
