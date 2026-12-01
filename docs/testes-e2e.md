# Testes ponta a ponta

O CI executa testes HTTP do backend com PostgreSQL e os seguintes fluxos
no Chromium, com a API e o banco reais:

- Indicadores: login administrativo, cadastro, publicação, edição de um
  indicador publicado, despublicação e exclusão. Os testes verificam o
  dashboard e os filtros públicos por período e setor.
- Relatórios: cadastro com upload de PDF, publicação, filtros públicos,
  edição de um relatório publicado, visualização e download do PDF original
  e retirada da publicação.

Os testes recarregam o painel administrativo para conferir a persistência.
Em outra sessão, sem login, verificam que as edições aparecem no portal e
que a API oculta rascunhos. Para relatórios, conferem também o bloqueio do
acesso direto aos metadados e ao PDF.

## Executar localmente

Siga a [instalação do projeto](../README.md#instalação). Rode os comandos
abaixo em um terminal na raiz do repositório. Eles usam as credenciais dos
arquivos de exemplo; se você as alterou, ajuste o usuário e a URL.

Crie um banco de testes separado no PostgreSQL do Compose. Execute o
`createdb` uma vez por banco; para repetir com dados limpos, use outro nome
no comando e na URL. Use apenas um banco descartável: ambas as suítes
escrevem dados, e o Playwright cria um usuário administrador de teste.
Se tiver configurado outra porta em `POSTGRES_PORT`, use a mesma porta na
URL de testes. Se um passo falhar, corrija o erro antes de seguir.

### macOS ou Linux

```bash
docker compose up -d --wait postgres
docker compose exec -T postgres createdb -U observatorio observatorio_e2e
export E2E_DATABASE_URL='postgresql://observatorio:observatorio@localhost:5432/observatorio_e2e?schema=public'

cd backend
DATABASE_URL="$E2E_DATABASE_URL" npm exec prisma migrate deploy -- --config prisma7.config.ts
DATABASE_URL="$E2E_DATABASE_URL" JWT_SECRET=local-e2e-only npm run test:e2e
npm run build
cd ../frontend

npx playwright install chromium
npm run test:e2e
```

### Windows (PowerShell)

Use uma janela dedicada para os testes, pois as variáveis abaixo ficam
ativas até fechar esse terminal. Comece na raiz do repositório.

```powershell
docker compose up -d --wait postgres
docker compose exec -T postgres createdb -U observatorio observatorio_e2e
$env:E2E_DATABASE_URL = 'postgresql://observatorio:observatorio@localhost:5432/observatorio_e2e?schema=public'

Set-Location backend
$env:DATABASE_URL = $env:E2E_DATABASE_URL
$env:JWT_SECRET = 'local-e2e-only'
npx.cmd prisma migrate deploy --config prisma7.config.ts
npm.cmd run test:e2e
npm.cmd run build
Set-Location ../frontend

npx.cmd playwright install chromium
npm.cmd run test:e2e
```

No Linux, use `npx playwright install --with-deps chromium` se as
bibliotecas do navegador ainda não estiverem instaladas. Deixe as portas
3000 e 5173 livres: o Playwright inicia a API e o Vite. Os rastros de falha
ficam em `frontend/test-results`.

O Playwright usa o Chromium completo em modo headless para exercitar o
visualizador de PDF. O modo headless shell abriu uma aba em branco durante
a validação da prévia. Se um cenário falhar no GitHub Actions, baixe
`playwright-failure-traces` em **Artifacts** e abra o arquivo com
`npx playwright show-trace caminho/trace.zip` dentro de `frontend`.

Depois dos testes, com os servidores de teste encerrados, o banco pode ser
removido com `docker compose exec -T postgres dropdb -U observatorio observatorio_e2e`
a partir da raiz. O banco local `observatorio` fica intacto.
