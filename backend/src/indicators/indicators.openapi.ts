import { applyDecorators } from '@nestjs/common';
import {
  ApiOperation,
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiParam,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

const INDICATOR_INPUT_PROPERTIES = {
  name: { type: 'string', minLength: 1, maxLength: 255 },
  description: { type: 'string', maxLength: 500, nullable: true },
  value: { type: 'number', minimum: 0 },
  unit: { type: 'string', maxLength: 20, nullable: true },
  published: { type: 'boolean' },
  sectorId: { type: 'string', format: 'uuid' },
  period: {
    type: 'object',
    required: ['startDate', 'endDate'],
    properties: {
      startDate: { type: 'string', format: 'date', example: '2026-01-01' },
      endDate: { type: 'string', format: 'date', example: '2026-12-31' },
    },
  },
};

const INDICATOR_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    name: { type: 'string', example: 'Número de visitantes' },
    description: {
      type: 'string',
      nullable: true,
      example: 'Total de visitantes no período',
    },
    value: { type: 'number', example: 12500 },
    unit: { type: 'string', nullable: true, example: 'pessoas' },
    published: { type: 'boolean', example: false },
    sectorId: { type: 'string', format: 'uuid' },
    periodId: { type: 'string', format: 'uuid' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
    sector: { type: 'object', nullable: true },
    period: { type: 'object', nullable: true },
  },
};

// ── GET /indicators ───────────────────────────────────────────────────────
export const ApiListIndicators = () =>
  applyDecorators(
    ApiOperation({
      summary: 'List all indicators',
      description:
        '`ADMIN` only. Returns published and unpublished indicators, most recent first, with their sector and period.',
    }),
    ApiOkResponse({
      description: 'Array of indicators',
      schema: { type: 'array', items: INDICATOR_SCHEMA },
    }),
    ApiUnauthorizedResponse({ description: 'Missing or invalid bearer token, or inactive account' }),
    ApiForbiddenResponse({ description: 'Caller is not ADMIN' }),
  );

export const ApiListPublishedIndicators = () =>
  applyDecorators(
    ApiOperation({
      summary: 'List published indicators',
      description: 'Public endpoint. Returns only published indicators, most recent first, with their sector and period.',
    }),
    ApiOkResponse({
      description: 'Array of published indicators',
      schema: { type: 'array', items: INDICATOR_SCHEMA },
    }),
  );

// ── GET /indicators/:id ───────────────────────────────────────────────────
export const ApiFindIndicator = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Find one indicator by id',
      description:
        '`ADMIN` only. Includes the related sector and period for any indicator, including drafts.',
    }),
    ApiParam({ name: 'id', format: 'uuid', description: 'Indicator id' }),
    ApiOkResponse({
      description: 'The indicator',
      schema: INDICATOR_SCHEMA,
    }),
    ApiNotFoundResponse({ description: 'Indicator not found' }),
    ApiBadRequestResponse({ description: 'id is not a UUID' }),
    ApiUnauthorizedResponse({ description: 'Missing or invalid bearer token, or inactive account' }),
    ApiForbiddenResponse({ description: 'Caller is not ADMIN' }),
  );

// ── POST /indicators ──────────────────────────────────────────────────────
export const ApiCreateIndicator = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Create an indicator',
      description: `
**Who can call:** \`ADMIN\` only.

\`sectorId\` must identify an existing sector. Send \`period.startDate\` and
\`period.endDate\` in ISO format, with the start date before the end date.
The API creates or reuses the period by its dates.

\`value\` must be \`>= 0\`. \`published\` defaults to \`false\`.
      `,
    }),
    ApiBody({
      schema: {
        type: 'object',
        required: ['name', 'value', 'sectorId', 'period'],
        properties: INDICATOR_INPUT_PROPERTIES,
      },
      examples: {
        full: {
          summary: 'Indicator with description and unit',
          value: {
            name: 'Número de visitantes',
            description: 'Total de visitantes no período',
            value: 12500,
            unit: 'pessoas',
            published: true,
            sectorId: '11111111-1111-4111-8111-111111111111',
            period: { startDate: '2026-01-01', endDate: '2026-12-31' },
          },
        },
        minimal: {
          summary: 'Minimal indicator (name, value, sector, period)',
          value: {
            name: 'Taxa de ocupação',
            value: 78.5,
            sectorId: '11111111-1111-4111-8111-111111111111',
            period: { startDate: '2026-01-01', endDate: '2026-12-31' },
          },
        },
      },
    }),
    ApiCreatedResponse({
      description: 'Indicator created',
      schema: INDICATOR_SCHEMA,
    }),
    ApiUnauthorizedResponse({ description: 'Missing or invalid bearer token' }),
    ApiForbiddenResponse({ description: 'Caller is not ADMIN' }),
    ApiBadRequestResponse({ description: 'DTO validation failed' }),
  );

// ── PATCH /indicators/:id ─────────────────────────────────────────────────
export const ApiUpdateIndicator = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Update an indicator',
      description:
        '`ADMIN` only. Send only the fields to change. If sending `period`, include both dates. `published` controls visibility in the public list.',
    }),
    ApiParam({ name: 'id', format: 'uuid', description: 'Indicator id' }),
    ApiBody({
      schema: { type: 'object', properties: INDICATOR_INPUT_PROPERTIES },
      examples: {
        valueOnly: {
          summary: 'Update value only',
          value: { value: 14000 },
        },
        publish: {
          summary: 'Publish the indicator',
          value: { published: true },
        },
      },
    }),
    ApiOkResponse({
      description: 'Updated indicator',
      schema: INDICATOR_SCHEMA,
    }),
    ApiUnauthorizedResponse({ description: 'Missing or invalid bearer token' }),
    ApiForbiddenResponse({ description: 'Caller is not ADMIN' }),
    ApiNotFoundResponse({
      description: 'Indicator not found',
    }),
    ApiBadRequestResponse({
      description: 'Invalid UUID or DTO validation failed',
    }),
  );

// ── DELETE /indicators/:id ────────────────────────────────────────────────
export const ApiDeleteIndicator = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Delete an indicator',
      description: '**Who can call:** `ADMIN` only.',
    }),
    ApiParam({ name: 'id', format: 'uuid', description: 'Indicator id' }),
    ApiOkResponse({
      description: 'Indicator deleted',
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          id: { type: 'string', format: 'uuid' },
        },
      },
    }),
    ApiUnauthorizedResponse({ description: 'Missing or invalid bearer token' }),
    ApiForbiddenResponse({ description: 'Caller is not ADMIN' }),
    ApiNotFoundResponse({ description: 'Indicator not found' }),
    ApiBadRequestResponse({ description: 'id is not a UUID' }),
  );
