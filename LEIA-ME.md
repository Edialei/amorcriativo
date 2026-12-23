# Amor Criativo PE — sistema de gestão de vendas

React (tela) + Node/Express (servidor) + PostgreSQL (dados). Tudo em português do Brasil.

## Primeira vez

1. Instale as dependências: `npm run instalar`
2. Abra o arquivo `.env` e ajuste `DATABASE_URL` (usuário, senha e porta do seu PostgreSQL).
3. Crie o banco e as tabelas: `npm run migrate`
   O banco `amor_criativo` é criado se não existir. O primeiro usuário é `admin`, com o PIN de `ADMIN_PIN` no `.env`.
4. Entre em **Configurações** e crie os usuários da equipe (vendedor, produção, entregador).

## Uso diário

- Desenvolvimento: `npm run dev` (tela em http://localhost:5173, servidor em http://localhost:3000)
- Produção: `npm run build` e depois `npm start`. O Node entrega a tela pronta em http://localhost:3000
- Para abrir no celular, use o endereço do computador na rede local, por exemplo `http://192.168.0.10:3000`.

## Testes

`npm test` cria um banco separado (`amor_criativo_test`), roda os testes da API e não mexe nos dados reais.

## Observações

- Os preços dos produtos iniciais são exemplos. Ajuste em **Produtos**.
- Esta pasta fica em uma unidade de rede (N:), que não aceita links simbólicos. Por isso o projeto usa três instalações separadas (raiz, `server` e `web`) em vez de workspaces do npm.
- Quem sai com o pedido (entregador) vê só as entregas dele ou as que ainda não têm entregador. Produção e entregador não veem valores.
