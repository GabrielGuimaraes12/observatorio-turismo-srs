import { DocumentBuilder } from '@nestjs/swagger';

export function buildSwaggerConfig() {
  return new DocumentBuilder()
    .setTitle('Observatório do Turismo SRS API')
    .setDescription(
      [
        'API da plataforma do Observatório do Turismo de Santa Rita do Sapucaí.',
        '',
        '## Roles',
        'Access depends on the roles listed on each endpoint.',
        '',
        '- **USER** — public visitor, self-registers via `POST /auth/register`.',
        '- **BUSINESS** — invited by an `ADMIN`. Can create and view their own report drafts.',
        '- **ADMIN** — manages indicators, reports, sectors, periods, and `BUSINESS` and `USER` accounts.',
        '- **HR** — manages user accounts and can invite `ADMIN` and `HR` accounts.',
        '',
        '## Authentication',
        'Guarded routes require `Authorization: Bearer <jwt>`.',
        'On guarded routes, `401` indicates missing or invalid authentication or an inactive account.',
        '',
        '## Errors',
        '| Status | Meaning |',
        '|---|---|',
        '| 400 | Invalid input. `message` can be a string or an array of validation messages. |',
        '| 401 | Auth failure. Redirect to login. |',
        '| 403 | Authenticated but insufficient role. |',
        '| 404 | Resource not found. |',
        '| 409 | Conflict (duplicate, already-active/deactivated, last-HR). |',
        '',
        '## Not implemented',
        '- No pagination on any list endpoint.',
        '- No `PATCH /users/:id/role`. Role changes require a new invitation.',
      ].join('\n'),
    )
    .setVersion('1.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', in: 'header' },
      'JWT-auth',
    )
    .addTag('Auth', 'Registration and login')
    .addTag('Invitations', 'Create, list, and revoke invitations')
    .addTag('Users', 'List, deactivate, reactivate users (HR and ADMIN only)')
    .addTag('Reports', 'Published reports are public. Draft access depends on role and authorship.')
    .addTag('Sectors', 'Public read, ADMIN-managed writes')
    .addTag('Periods', 'Public read, ADMIN-managed writes')
    .addTag('Indicators', 'Public listing of published indicators. All other routes require ADMIN.')
    .addTag('Health', 'Health check')
    .build();
}
