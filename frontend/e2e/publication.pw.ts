import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const runId = randomUUID().slice(0, 8);
const email = `admin-${runId}@example.com`;
const password = 'E2e-Password-123!';
const sector = `Setor E2E ${runId}`;
const sectorId = randomUUID();
const otherSector = `Outro setor E2E ${runId}`;
const otherSectorId = randomUUID();
const startDate = '2032-01-01';
const endDate = '2032-12-31';
const api = 'http://localhost:3000/api';
const pdf = readFileSync(
  new URL('../public/reports/relatorio-turismo-demonstracao.pdf', import.meta.url),
);
const comparisons = [
  { name: `Outro período ${runId}`, sectorId, period: { startDate: '2033-01-01', endDate: '2033-12-31' } },
  { name: `Outro setor ${runId}`, sectorId: otherSectorId, period: { startDate, endDate } },
];

test.beforeAll(() => {
  // Seed only prerequisites; the actual data is entered through the admin UI.
  execFileSync(process.execPath, ['--input-type=module', '-e', `
    import { randomUUID } from 'node:crypto';
    import bcrypt from 'bcrypt';
    import pg from 'pg';

    const [email, password, sectorId, sector, otherSectorId, otherSector] = process.argv.slice(1);
    const db = new pg.Client({ connectionString: process.env.E2E_DATABASE_URL });
    await db.connect();
    try {
      await db.query(
        'INSERT INTO "User" ("id", "name", "email", "passwordHash", "role", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW())',
        [randomUUID(), 'Admin E2E', email, await bcrypt.hash(password, 10), 'ADMIN'],
      );
      await db.query(
        'INSERT INTO "Sector" ("id", "name", "updatedAt") VALUES ($1, $2, NOW()), ($3, $4, NOW())',
        [sectorId, sector, otherSectorId, otherSector],
      );
    } finally {
      await db.end();
    }
  `, email, password, sectorId, sector, otherSectorId, otherSector], {
    cwd: fileURLToPath(new URL('../../backend/', import.meta.url)),
  });
});

test.beforeEach(async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
});

async function openPublicPage(page: Page, path: string, apiPath: string) {
  const [response] = await Promise.all([
    page.waitForResponse((response) => new URL(response.url()).pathname === apiPath),
    page.goto(path),
  ]);
  expect(response.ok(), `${apiPath}: HTTP ${response.status()}`).toBe(true);
  return response;
}

async function adminHeaders(page: Page) {
  const token = await page.evaluate(() => sessionStorage.getItem('authToken'));
  expect(token).toBeTruthy();
  return { Authorization: `Bearer ${token}` };
}

test('cadastrar, publicar, editar, despublicar e excluir um indicador', async ({ page, browser }) => {
  const name = `Visitantes E2E ${runId}`;
  await page.goto('/admin/indicadores');
  await page.getByRole('button', { name: '+ Novo indicador' }).click();
  await page.getByLabel('Nome', { exact: true }).fill(name);
  await page.getByLabel('Valor', { exact: true }).fill('1234');
  await page.getByLabel('Unidade').fill('visitantes');
  await page.getByLabel('Setor', { exact: true }).selectOption({ label: sector });
  await page.locator('#indicator-start-date').fill(startDate);
  await page.locator('#indicator-end-date').fill(endDate);
  const [created] = await Promise.all([
    page.waitForResponse((response) =>
      response.request().method() === 'POST' && response.url() === `${api}/indicators`),
    page.getByRole('button', { name: 'Salvar indicador' }).click(),
  ]);
  expect(created.status()).toBe(201);
  const { id, period } = await created.json();

  const row = page.getByRole('row').filter({ hasText: name });
  const publish = row.getByRole('button', { name: 'Publicar', exact: true });
  await page.reload();
  await expect(publish).toBeVisible();

  const headers = await adminHeaders(page);
  for (const comparison of comparisons) {
    const response = await page.request.post(`${api}/indicators`, {
      headers,
      data: { ...comparison, value: 50, published: true },
    });
    await expect(response).toBeOK();
  }

  const visitor = await browser.newContext();
  try {
    const publicPage = await visitor.newPage();
    const visit = async () => {
      const response = await openPublicPage(publicPage, '/indicadores', '/api/indicators/public');
      return response.json();
    };
    const indicatorCard = (title: string) => publicPage.getByRole('article')
      .filter({ has: publicPage.getByText(title, { exact: true }) });
    const card = indicatorCard(name);
    expect(await visit()).not.toContainEqual(expect.objectContaining({ id }));
    await expect(publicPage.getByRole('button', { name: 'Aplicar filtros' })).toBeVisible();
    await expect(card).toHaveCount(0);

    page.once('dialog', (dialog) => dialog.accept());
    await publish.click();
    const unpublish = row.getByRole('button', { name: 'Remover publicação' });
    await expect(unpublish).toBeVisible();
    await visit();
    await expect(card).toContainText('1234 visitantes');
    await expect(indicatorCard(comparisons[0].name)).toBeVisible();
    await expect(indicatorCard(comparisons[1].name)).toBeVisible();

    await publicPage.getByLabel('Período', { exact: true }).selectOption({ label: period.name });
    await publicPage.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(indicatorCard(comparisons[0].name)).toHaveCount(0);
    await expect(indicatorCard(comparisons[1].name)).toBeVisible();
    await publicPage.getByLabel('Setor', { exact: true }).selectOption({ label: sector });
    await publicPage.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(indicatorCard(comparisons[1].name)).toHaveCount(0);
    await expect(card).toContainText('1234 visitantes');
    await expect(publicPage.getByRole('application')).toBeVisible();

    await row.getByRole('button', { name: `Editar ${name}` }).click();
    await page.getByLabel('Valor', { exact: true }).fill('4321');
    await page.getByRole('button', { name: 'Salvar indicador' }).click();
    await expect(page.getByRole('status')).toHaveText('Indicador salvo.');
    await page.reload();
    await expect(unpublish).toBeVisible();
    expect(await visit()).toContainEqual(expect.objectContaining({ id, value: 4321 }));
    await expect(card).toContainText('4321 visitantes');

    page.once('dialog', (dialog) => dialog.accept());
    await unpublish.click();
    await expect(publish).toBeVisible();
    expect(await visit()).not.toContainEqual(expect.objectContaining({ id }));
    await expect(publicPage.getByRole('button', { name: 'Aplicar filtros' })).toBeVisible();
    await expect(card).toHaveCount(0);

    page.once('dialog', (dialog) => dialog.accept());
    await row.getByRole('button', { name: 'Excluir' }).click();
    await expect(row).toHaveCount(0);
    const deleted = await page.request.get(`${api}/indicators/${id}`, { headers });
    expect(deleted.status()).toBe(404);
  } finally {
    await visitor.close();
  }
});

test('cadastrar e editar um relatório, publicar, abrir e baixar o PDF e despublicar', async ({ page, browser }) => {
  const name = `Relatório E2E ${runId}`;
  const description = 'Dados turísticos cadastrados pela administração.';
  await page.goto('/admin/relatorios');
  await page.getByRole('button', { name: '+ Novo relatório' }).click();
  await page.getByLabel('Nome do relatório').fill(name);
  await page.getByLabel('Data inicial').fill(startDate);
  await page.getByLabel('Data final').fill(endDate);
  await page.getByLabel('Setor', { exact: true }).selectOption({ label: sector });
  await page.getByLabel('Descrição').fill(description);
  await page.locator('#report-pdf').setInputFiles({
    name: 'relatorio.pdf',
    mimeType: 'application/pdf',
    buffer: pdf,
  });
  const [created] = await Promise.all([
    page.waitForResponse((response) =>
      response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/reports'),
    page.getByRole('button', { name: 'Salvar', exact: true }).click(),
  ]);
  expect(created.status()).toBe(201);
  const { id, period } = await created.json();

  const row = page.getByRole('row').filter({ hasText: name });
  const publish = row.getByRole('button', { name: 'Publicar', exact: true });
  await page.reload();
  await expect(publish).toBeVisible();

  const headers = await adminHeaders(page);
  for (const comparison of comparisons) {
    const response = await page.request.post(`${api}/reports`, {
      headers,
      multipart: {
        title: comparison.name,
        sectorId: comparison.sectorId,
        period: JSON.stringify(comparison.period),
        published: 'true',
        file: { name: 'controle.pdf', mimeType: 'application/pdf', buffer: pdf },
      },
    });
    await expect(response).toBeOK();
  }

  const visitor = await browser.newContext();
  try {
    const publicPage = await visitor.newPage();
    const visit = async () => {
      const response = await openPublicPage(publicPage, '/relatorios', '/api/reports');
      await expect(publicPage.getByText('Carregando relatórios...')).toHaveCount(0);
      await expect(publicPage.getByRole('alert')).toHaveCount(0);
      return response.json();
    };
    const reportCard = (title: string) => publicPage.getByRole('article')
      .filter({ has: publicPage.getByRole('heading', { name: title, exact: true }) });
    const card = reportCard(name);
    const reportUrl = `${api}/reports/${id}`;
    const pdfUrl = `${reportUrl}/pdf`;
    expect(await visit()).not.toContainEqual(expect.objectContaining({ id }));
    await expect(card).toHaveCount(0);
    expect((await visitor.request.get(reportUrl)).status()).toBe(404);
    expect((await visitor.request.get(pdfUrl)).status()).toBe(404);

    page.once('dialog', (dialog) => dialog.accept());
    await publish.click();
    const unpublish = row.getByRole('button', { name: 'Remover publicação' });
    await expect(unpublish).toBeVisible();
    await visit();
    await expect(reportCard(comparisons[0].name)).toBeVisible();
    await expect(reportCard(comparisons[1].name)).toBeVisible();
    await publicPage.getByLabel('Período', { exact: true }).selectOption({ label: period.name });
    await expect(reportCard(comparisons[0].name)).toHaveCount(0);
    await expect(reportCard(comparisons[1].name)).toBeVisible();
    await publicPage.getByLabel('Setor', { exact: true }).selectOption({ label: sector });
    await expect(reportCard(comparisons[1].name)).toHaveCount(0);
    await expect(card).toContainText(description);
    await expect(card).toContainText(sector);
    await expect(card).toContainText(period.name);

    const newName = `Dados revisados ${runId}`;
    const newDescription = 'Relatório atualizado após a publicação.';
    await row.getByRole('button', { name: 'Editar' }).click();
    await page.getByLabel('Nome do relatório').fill(newName);
    await page.getByLabel('Descrição').fill(newDescription);
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    const updatedRow = page.getByRole('row').filter({ hasText: newName });
    const unpublishUpdated = updatedRow.getByRole('button', { name: 'Remover publicação' });
    await expect(unpublishUpdated).toBeVisible();
    await page.reload();
    await expect(unpublishUpdated).toBeVisible();
    expect(await visit()).toContainEqual(expect.objectContaining({
      id, title: newName, description: newDescription, published: true,
    }));
    await expect(card).toHaveCount(0);
    const updatedCard = reportCard(newName);
    await expect(updatedCard).toContainText(newDescription);

    const [popup, preview] = await Promise.all([
      publicPage.waitForEvent('popup'),
      publicPage.waitForResponse(pdfUrl),
      updatedCard.getByRole('button', { name: 'Ver relatório' }).click(),
    ]);
    expect(preview.status()).toBe(200);
    expect(preview.headers()['content-type']).toContain('application/pdf');
    await expect(popup).toHaveURL(/^blob:/);
    await popup.close();

    const [download] = await Promise.all([
      publicPage.waitForEvent('download'),
      updatedCard.getByRole('button', { name: 'Baixar PDF' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(`${newName}.pdf`);
    expect(await readFile(await download.path())).toEqual(pdf);

    page.once('dialog', (dialog) => dialog.accept());
    await unpublishUpdated.click();
    await expect(updatedRow.getByRole('button', { name: 'Publicar', exact: true })).toBeVisible();
    expect(await visit()).not.toContainEqual(expect.objectContaining({ id }));
    await expect(updatedCard).toHaveCount(0);
    expect((await visitor.request.get(reportUrl)).status()).toBe(404);
    expect((await visitor.request.get(pdfUrl)).status()).toBe(404);
  } finally {
    await visitor.close();
  }
});
