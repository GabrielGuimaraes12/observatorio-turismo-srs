# Observatório do Turismo de Santa Rita do Sapucaí

Plataforma web desenvolvida para o Observatório do Turismo de Santa Rita do
Sapucaí no projeto HEIComp 2026.2 do Inatel. Usa React e Vite no frontend,
NestJS e Prisma no backend e PostgreSQL 17 como banco de dados.

## Instalação

Você precisa de Git, **Node.js 24** com npm (mesma versão principal usada no CI)
e Docker com o comando `docker compose`.

No Windows, use PowerShell. Nos exemplos abaixo, use `Copy-Item` no lugar
de `cp` e `npm.cmd` no lugar de `npm` se o PowerShell bloquear `npm.ps1`.
Abra o Docker Desktop antes de iniciar o banco.

```bash
git clone https://github.com/GabrielGuimaraes12/observatorio-turismo-srs.git
cd observatorio-turismo-srs

cp .env.example .env
cp backend/.env.example backend/.env
npm --prefix backend ci
npm --prefix frontend ci

docker compose up -d --wait postgres
cd backend
npm run generate:prisma
npm exec prisma migrate deploy -- --config prisma7.config.ts
cd ..
```

| Arquivo | Variáveis |
| --- | --- |
| `.env` | `POSTGRES_USER`, `POSTGRES_PASSWORD` e `POSTGRES_DB` inicializam o banco. `POSTGRES_PORT` é a porta no Mac ou PC, por padrão `5432`. |
| `backend/.env` | `DATABASE_URL` conecta a API e o Prisma ao banco. `PORT` define a porta da API. `JWT_SECRET` assina os tokens, `JWT_EXPIRES_IN` define a validade e `INVITATION_TTL_HOURS` é opcional (72 horas por padrão para convites comuns). |
| `frontend/.env.local` | `VITE_API_URL` é opcional. O padrão é `http://localhost:3000/api`. |

Se a porta `5432` estiver ocupada, ajuste `POSTGRES_PORT` em `.env` para
`5433` e use essa mesma porta na `DATABASE_URL` em `backend/.env` antes de
iniciar o Compose. Se estiver rodando duas cópias do repositório, use também
um `COMPOSE_PROJECT_NAME` diferente no `.env` de cada cópia para separar os
volumes. O usuário, a senha e o nome do banco também precisam
coincidir. As credenciais de exemplo são de desenvolvimento local. Mantenha
os arquivos `.env` e as chaves reais fora do Git. Variáveis `VITE_*` são
incluídas no frontend público e devem conter apenas valores públicos.

## Executar localmente

Na raiz do repositório, execute em terminais separados:

```bash
npm --prefix backend run start:dev
```

```bash
npm --prefix frontend run dev -- --strictPort
```

- Portal: <http://localhost:5173>.
- Swagger da API: <http://localhost:3000/api/docs>.
- Saúde da API e do banco: abra <http://localhost:3000/api/health> e confira
  `"status":"ok"` e `"database":"connected"`.
- [Contrato da API](docs/api-contract.md).

O frontend usa `http://localhost:3000/api` por padrão. Se alterar a porta
da API, defina `VITE_API_URL` em `frontend/.env.local` com a URL completa,
incluindo `/api`, e reinicie o Vite. O backend local permite requisições da
origem `http://localhost:5173`.

Para acessar a área administrativa em um banco novo, pegue o convite inicial
de RH no log do backend, cadastre a primeira conta em `/cadastro` e use o
painel de RH para gerar um convite de administrador. O convite inicial só é
emitido se ainda não houver conta de RH nem convite inicial válido.

Para encerrar, pare os dois processos e rode `docker compose stop postgres`
na raiz. Os dados locais ficam no volume do Compose.

## Testes e integração contínua

Na raiz do projeto, depois da instalação:

```bash
npm --prefix backend run lint
npm --prefix backend run build
npm --prefix backend test

npm --prefix frontend run lint
npm --prefix frontend run build
npm --prefix frontend test

docker compose --env-file .env.example config --quiet
```

Para rodar as suítes que usam PostgreSQL e navegador, siga o
[guia de testes ponta a ponta](docs/testes-e2e.md).

Os builds ficam em `backend/dist` e `frontend/dist`. O workflow
[CI](.github/workflows/ci.yml) roda em PRs e em pushes na `main`. No GitHub,
abra **Actions → CI → execução** para ver os logs. Os builds ficam
disponíveis em **Artifacts** por sete dias.

Antes de aprovar um PR:

- Confira os jobs **Backend**, **Frontend** e **Docker Compose** na aba **Checks**.
  O backend roda lint, build, testes unitários, migrations e E2E com
  PostgreSQL e Playwright. O frontend roda lint, build e os testes do Vitest.
  O job Docker Compose valida a configuração com o `.env.example`.
- Se houve mudança de configuração ou dependências, teste a instalação em
  uma cópia limpa com os arquivos de exemplo.
- Confira que o diff contém só valores de exemplo e referências a secrets.
  Peça a revisão de outro integrante antes do merge.

O CI de PR usa um PostgreSQL temporário e uma chave JWT de teste. Os secrets
`CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` e a variável
`CLOUDFLARE_PAGES_PROJECT` ficam nas configurações do GitHub Actions e são
usados pelo job de publicação na `main`.

## Deploy do frontend

O GitHub Actions publica o artefato `frontend-build` no Cloudflare Pages
quando os jobs de backend, frontend e Docker Compose passam em um push na
`main`. No primeiro push bem-sucedido na `main` após a configuração, abra o endereço  
`observatorio-turismo.pages.dev`. (Deploy do backend não foi feito)

O passo **Check published frontend** abre `/` e `/relatorios` no endereço
público e confere o JavaScript do build recém-publicado. Se o conteúdo ainda
estiver propagando, o CI tenta novamente. Se a checagem continuar falhando,
o job de deploy fica vermelho e indica o caminho que apresentou problema.
