# Contrato da API

A URL base local é `http://localhost:3000/api`. O Swagger fica em
`/api/docs` e o documento OpenAPI em `/api/docs-json`.

Envie `Authorization: Bearer <token>` nas rotas protegidas. A API retorna
`401` quando falta autenticação válida ou a conta está desativada e `403`
quando o papel não permite a operação. Nos erros de validação, `message`
pode ser um texto ou uma lista. Os parâmetros `:id` são UUIDs.

## Saúde

| Rota | Acesso | Resultado |
| --- | --- | --- |
| `GET /health` | Público | `200` com `{"status":"ok","database":"connected"}` quando a API consegue consultar o banco. |

## Autenticação

| Rota | Acesso | Resultado |
| --- | --- | --- |
| `POST /auth/register` | Público | `201` com token e usuário. |
| `POST /auth/login` | Público | `200` com token e usuário. |

O cadastro recebe JSON com `name` (2 a 60 caracteres), `email`, `password`
e, opcionalmente, `invitationToken`.

```json
{
  "name": "Alice",
  "email": "alice@example.com",
  "password": "Passw0rd!"
}
```

A senha precisa de pelo menos oito caracteres, uma letra maiúscula, um
número e um dos símbolos `!@#$%^&*`. Sem convite, ou com o campo em branco,
o cadastro cria uma conta `USER`. Um convite válido atribui seu próprio
papel. O corpo da requisição não aceita `role`. E-mail já cadastrado retorna
`409`. Convite inválido, vencido, usado ou de outro e-mail retorna `403`.

O login recebe `email` e `password`. Credenciais incorretas ou conta
desativada retornam `401`. Cadastro e login retornam `{ token, user }`, com
`id`, `name`, `email`, `role` e `createdAt` no usuário.

## Indicadores

| Rota | Acesso | Resultado |
| --- | --- | --- |
| `GET /indicators/public` | Público | Indicadores publicados. |
| `GET /indicators` | `ADMIN` | Todos os indicadores, incluindo rascunhos. |
| `GET /indicators/:id` | `ADMIN` | Um indicador, publicado ou não. |
| `POST /indicators` | `ADMIN` | `201` com o indicador criado. |
| `PATCH /indicators/:id` | `ADMIN` | Indicador atualizado. |
| `DELETE /indicators/:id` | `ADMIN` | `{ success, id }`. |

Para criar um indicador, envie `name`, `value` não negativo, `sectorId` de
um setor existente e `period` com as duas datas em ISO. A data inicial deve
vir antes da final. A API cria ou reutiliza o período pelas datas.

```json
{
  "name": "Leitos disponíveis",
  "value": 120,
  "sectorId": "11111111-1111-4111-8111-111111111111",
  "period": { "startDate": "2026-01-01", "endDate": "2026-12-31" },
  "unit": "leitos",
  "published": false
}
```

`description`, `unit` e `published` são opcionais. O padrão de
`published` é `false`. No PATCH, envie apenas os campos que quer alterar.
Use `{"published":true}` para publicar. O campo `periodId` vem na
resposta junto com `sector` e `period`.

## Setores e períodos

| Recurso | Leitura pública | Escrita por `ADMIN` |
| --- | --- | --- |
| Setores | `GET /sectors` e `GET /sectors/:id` | `POST /sectors`, `PATCH /sectors/:id`, `DELETE /sectors/:id` |
| Períodos | `GET /periods` e `GET /periods/:id` | `POST /periods`, `PATCH /periods/:id`, `DELETE /periods/:id` |

Crie um setor com `name` e `description` opcional. Crie um período com
`name`, `startDate` e `endDate` em ISO, em ordem crescente. Os PATCHs
aceitam atualizações parciais.

## Relatórios

| Rota | Acesso | Resultado |
| --- | --- | --- |
| `GET /reports` | Público, com token opcional | Lista de relatórios visíveis. |
| `GET /reports/:id` | Público, com token opcional | Metadados de um relatório visível. |
| `GET /reports/:id/pdf` | Público, com token opcional | Arquivo `application/pdf` de um relatório visível. |
| `POST /reports` | `ADMIN` e `BUSINESS` | `201` com o relatório criado. |
| `PATCH /reports/:id` | `ADMIN` | Relatório atualizado. |
| `DELETE /reports/:id` | `ADMIN` | `{ success, id }`. |

Visitantes, `USER` e `HR` veem apenas publicados. `ADMIN` vê todos.
`BUSINESS` vê os publicados e os rascunhos de sua autoria. Abrir um
rascunho sem acesso retorna `404`, inclusive na rota de PDF.

Use `multipart/form-data` no POST e no PATCH. No POST, envie `title` e
`file` com um PDF de até 10 MiB. Os campos opcionais são `description`,
`sectorId`, `published` (`"true"` ou `"false"`) e `period` (por exemplo,
a string JSON `{"startDate":"2026-01-01","endDate":"2026-12-31"}`).
`BUSINESS` só pode criar rascunhos. No PATCH, envie os campos que quer
alterar. O PDF atual é preservado se nenhum arquivo for enviado.

## Convites e contas

| Rota | Acesso e contrato |
| --- | --- |
| `POST /invitations` | `HR` convida `HR` ou `ADMIN`. `ADMIN` convida `BUSINESS`. Envie `email` e `role`. O token é devolvido na criação. |
| `GET /invitations` | `HR` e `ADMIN`. Lista os convites ativos criados por quem fez a requisição. |
| `DELETE /invitations/:id` | `HR` e `ADMIN`. Revoga convite não utilizado. Quando o convite tem autor, só ele pode revogá-lo. |
| `GET /users?role=USER` | `HR` e `ADMIN`. O filtro `role` é obrigatório. `HR` pode consultar todos os papéis e `ADMIN` só `BUSINESS` e `USER`. |
| `DELETE /users/:id` | Desativa a conta. `HR` pode gerenciar todos os papéis, e `ADMIN` só `BUSINESS` e `USER`. A API impede desativar a própria conta ou o último `HR` ativo. |
| `PATCH /users/:id/activate` | Reativa a conta, com os mesmos limites de papel. |
