# Amor Criativo PE — sistema de gestão de vendas

Sistema web para a proprietária controlar vendas, clientes, produtos, produção, entregas e financeiro. Stack: React (Vite) + Node/Express 5 + PostgreSQL. JavaScript puro (ESM), sem TypeScript.

## Idioma e estilo

- Toda a interface, mensagens de erro da API, nomes de menu e textos de WhatsApp são em **português do Brasil**. Nunca usar menus ou botões em inglês.
- Nomes de domínio em português no código e no banco (`pedidos`, `clientes`, `itens_pedido`, `entregador_id`, `situacao_pagamento`). Siga esse padrão em código novo.
- Marca: rosa `#E6007E` e turquesa `#18BCC9`. Tokens em `:root` de `web/src/styles.css`. Layout mobile-first, botões grandes (mín. 46px), campos com fonte de 16px.
- Visual "delicado e artesanal": títulos em **Baloo 2** e corpo em **Nunito**, auto-hospedadas via `@fontsource` (importadas em `web/src/main.jsx`; nada de CDN). Cartões brancos de 20px com sombra rosada (sem borda fina), botões em pílula com gradiente rosa, pastéis (`--rosa-pastel`, `--turquesa-pastel`, `--lilas-pastel`, `--ambar-pastel`, `--verde-pastel`) para agrupar. Corações só como detalhe discreto.
- Logos em `web/public/`: `logo.png` (marca colorida, topo/menu/login), `logo-branca.png`, `monograma.png` (AC) e os ícones do app (`icone-192/512`, `icone-maskable-512`, `apple-touch-icon`, `favicon`). Todos com fundo transparente, exceto os dois ícones que precisam de fundo branco.
- Ícones de interface: SVG de linha em `web/src/icones.jsx` (`<Icone nome="..." />`). Não usar emoji na interface (só dentro de textos que o cliente recebe, como as mensagens de WhatsApp).
- Componentes de visual em `web/src/ui.jsx`: `Avatar` (iniciais com cor estável pelo nome), `Carregando` (esqueleto pulsante), `AvisosProvider`/`useAviso()` (aviso rápido que some sozinho; use no lugar de `texto-ok` fixo), `PedidoCartao`. Menu do celular: barra flutuante com botão central "Nova venda" (`.barra-nova`). Respeite `prefers-reduced-motion` (já tratado no fim de `styles.css`).
- Status do pedido (valores no banco): `recebido`, `em_producao`, `pronto`, `saiu_entrega`, `entregue`, `cancelado`. Rótulos e cores em `web/src/menu.js` (`STATUS_INFO`). A cor nunca vem sozinha: sempre com texto.

## Comandos (rodar na raiz)

- `npm run instalar`: instala raiz, `server` e `web`.
- `npm run migrate`: cria o banco `amor_criativo` se faltar, aplica `server/src/sql/*.sql` e cria o usuário `admin`.
- `npm run dev`: API em :3000 e tela em :5173 (o Vite faz proxy de `/api` e `/uploads`).
- `npm run build` e `npm start`: o Node serve `web/dist` na porta 3000.
- `npm test`: roda `server/test/api.test.js` em um banco separado `<nome>_test`, recriado a cada execução. Não toca nos dados reais.

## Armadilhas deste ambiente

- A pasta está na unidade de rede **N:**, que não aceita symlinks. Por isso **não há npm workspaces**: raiz, `server` e `web` têm `node_modules` próprios. Não reintroduzir `workspaces`.
- Pelo mesmo motivo, `web/vite.config.js` usa `resolve.preserveSymlinks: true` (sem isso o Vite resolve N: para um caminho UNC e falha). Não remover.
- O `.env` fica fora do git e guarda `DATABASE_URL`, `JWT_SECRET` e `ADMIN_PIN`. Nunca imprimir a senha nem colocar o `.env` em commit. Há duas instâncias de PostgreSQL na máquina (portas 5432 e 5433), ambas com senha.
- Fuso: o pool do `pg` envia `America/Recife` na conexão (exceto pelo pooler do Neon, que recusa; nele vale o `alter database` da migração 003). "Hoje" no servidor é sempre `current_date` do banco, nunca a data do Node. No navegador use `hoje()` de `web/src/fmt.js`.
- `pg` devolve `date` como texto `AAAA-MM-DD` e `numeric` como número (parsers em `server/src/db.js`). Não converter datas com `new Date()` sem cuidado de fuso.

- O `npm run build` do Vite **não acusa import esquecido** (vira `ReferenceError` só no navegador). Ao criar componente ou hook novo, confira o `import` em cada arquivo que o usa e abra a tela para testar. Para ver as telas sem o banco da máquina: subir PostgreSQL temporário, `npm start` com `DATABASE_URL` e `PORT=3100` e tirar capturas com o Chrome em modo headless.

## Regras de negócio que não são óbvias

- **Pagamento é derivado**, não gravado: `pago` = soma de `pagamentos`, `falta` = `total − pago`, `situacao_pagamento` calculada em `server/src/pedidos-consulta.js` (`mapearPedido`). Não criar coluna de situação.
- Faturamento, painel e relatórios contam pedidos **não cancelados**, pela **data da venda** (`data_venda`). Entregas e produção usam `data_entrega`.
- Itens do pedido guardam `nome` e `preco_unitario` da hora da venda; mudar o preço do produto não altera pedidos antigos.
- O pedido tem endereço próprio (cópia no momento da venda) e `destinatario`, porque presente costuma ir para outra pessoa.
- WhatsApp do cliente é salvo só com dígitos, sem o 55 (`normalizarWhatsapp` em `routes/clientes.js`); o link `wa.me` adiciona o 55 (`linkWhatsapp` em `web/src/fmt.js`). Textos das mensagens ficam na tabela `configuracoes` com `{nome}` e `{numero}`.
- `entregue_em` é gravado pelo servidor ao mudar para `entregue` e limpo se sair desse status.

## Permissões (aplicadas no servidor; o menu do front é só conforto)

| Perfil | Pode |
|---|---|
| administrador | tudo, inclusive usuários, preços, financeiro, relatórios, configurações |
| vendedor | vendas, clientes, produtos (consulta), pagamentos, painel, calendário, busca |
| producao | ver pedidos e produtos, tela Produção, status `em_producao` e `pronto` |
| entregador | só entregas dele ou sem entregador, status `saiu_entrega` e `entregue` |

Produção e entregador **não recebem valores** nem o WhatsApp do cliente: a API remove esses campos em `mapearPedido`. Ao criar rota nova que devolva pedidos, use `listarPedidos`/`buscarPedido` em vez de consultar direto, para não vazar valores.

## Estrutura

- `server/src/app.js` monta o Express; `index.js` roda a migração e escuta; `auth.js` tem login por PIN (JWT em cookie httpOnly, bloqueio após 5 erros); `routes/` tem uma rota por tela; `consultas.js` tem as consultas de período usadas por Financeiro e Relatórios.
- `web/src/` tem `App.jsx` (rotas e layout), `ui.jsx` (componentes comuns, `AcoesStatus`, `PedidoCartao`), `hooks.js` (`useDados`), `fmt.js` (dinheiro, datas, CSV), `menu.js` (menu por perfil e status) e `pages/`.
- Fotos de produto ficam na tabela `fotos` (bytea) e saem por `GET /uploads/:nome`; o disco do Render é efêmero, então não gravar arquivos em disco. A tela reduz a foto para 1000px antes de enviar.

## Hospedagem

- Produção: Render (serviço web, `render.yaml`) + Neon (PostgreSQL). Passo a passo no `LEIA-ME.md`. Variáveis: `DATABASE_URL` (string direta do Neon, `sslmode=require`), `ADMIN_PIN`, `JWT_SECRET` (gerado), `COOKIE_SECURE=true`, `TRUST_PROXY=1`.
- O build no Render usa `npm --prefix web install --include=dev` porque o Vite é devDependency e o Render define `NODE_ENV=production`.
- `/api/saude` é o health check (sem login e sem tocar no banco). A migração roda sozinha a cada partida (`server/src/index.js`).
- Testes e banco descartável: dá para subir um PostgreSQL temporário com `initdb`/`pg_ctl` do PostgreSQL instalado e rodar `DATABASE_URL=... npm test` sem usar a instância com senha.

## Ao mexer

- Mudança de esquema: nova migração `server/src/sql/00N_*.sql`, nunca editar uma já aplicada. A tabela `_migracoes` controla o que rodou.
- Mudou regra de pedido, pagamento, permissão ou relatório: atualize `server/test/api.test.js` e rode `npm test`.
- Depois de mexer na tela, rode `npm run build` para pegar erros de compilação.
