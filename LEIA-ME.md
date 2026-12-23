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

## Hospedagem (Render + Neon)

O sistema roda em um serviço web do **Render** e guarda os dados em um banco PostgreSQL do **Neon**. O arquivo `render.yaml` já descreve o serviço.

### 1. Criar o banco no Neon

1. Entre em https://neon.tech e crie um projeto (por exemplo `amor-criativo`). Escolha a região **AWS US East 1 (N. Virginia)**, a mesma do Render.
2. Na tela do projeto, clique em **Connect**. **Desmarque "Connection pooling"** e copie a string que começa com `postgres://`. Ela termina com `?sslmode=require`.
3. Guarde essa string: é a senha do seu banco. Não envie por mensagem nem coloque no GitHub.

### 2. Criar o serviço no Render

1. Entre em https://render.com e conecte sua conta do GitHub.
2. **New > Blueprint**, escolha o repositório `Edialei/amorcriativo` e confirme.
3. O Render pede dois valores:
   - `DATABASE_URL`: a string do Neon.
   - `ADMIN_PIN`: o PIN do usuário `admin` (4 a 6 números; prefira 6). Só é usado na primeira partida.
4. Clique em **Apply**. O primeiro deploy leva alguns minutos. As tabelas são criadas sozinhas na primeira partida.
5. Abra o endereço `https://amor-criativo.onrender.com` (ou o que o Render mostrar), entre com `admin` e o PIN, e crie os usuários da equipe em **Configurações**.

Depois disso, cada `git push` na `main` publica uma versão nova automaticamente.

### Planos gratuitos

- **Render gratuito:** o serviço "dorme" após 15 minutos sem uso e a primeira visita seguinte demora cerca de um minuto. Para uso diário da equipe, troque para o plano **Starter** (em `plan:` no `render.yaml` ou no painel).
- **Neon gratuito:** suspende o banco quando ocioso (acorda em poucos segundos) e tem 0,5 GB. As fotos dos produtos ficam no banco e são reduzidas no celular antes de enviar.
- **Cópia de segurança:** o plano gratuito do Neon guarda só um histórico curto. Faça uma exportação periódica (`pg_dump` com a string do Neon).

## Observações

- Os preços dos produtos iniciais são exemplos. Ajuste em **Produtos**.
- As fotos dos produtos ficam na tabela `fotos` do banco (não em disco), por isso sobrevivem aos deploys.
- Esta pasta fica em uma unidade de rede (N:), que não aceita links simbólicos. Por isso o projeto usa três instalações separadas (raiz, `server` e `web`) em vez de workspaces do npm.
- Quem sai com o pedido (entregador) vê só as entregas dele ou as que ainda não têm entregador. Produção e entregador não veem valores.
