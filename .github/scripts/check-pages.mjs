import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

const site = new URL(process.env.PAGES_SITE_URL);
const dist = new URL('../../frontend/dist/', import.meta.url);
const index = await readFile(new URL('index.html', dist), 'utf8');
const entry = index.match(/<script\b[^>]*\btype="module"[^>]*\bsrc="(\/assets\/[^"]+\.js)"/)?.[1];

if (!entry) {
  throw new Error('The frontend build does not contain a Vite entry script.');
}

const expectedBundle = await readFile(new URL(entry.slice(1), dist));
const routes = ['/', '/relatorios'];
const maxAttempts = 6;

async function get(path) {
  const response = await fetch(new URL(path, site), {
    redirect: 'manual',
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status !== 200) {
    throw new Error(`${path} returned HTTP ${response.status}, expected 200.`);
  }
  return response;
}

async function checkRoute(path) {
  const html = await (await get(path)).text();
  if (!html.includes('id="root"') || !html.includes(`src="${entry}"`)) {
    throw new Error(`${path} did not serve the expected app shell.`);
  }
}

async function checkBundle() {
  const bundle = Buffer.from(await (await get(entry)).arrayBuffer());
  if (!bundle.equals(expectedBundle)) {
    throw new Error(`${entry} did not serve the expected JavaScript bundle.`);
  }
}

for (let attempt = 1; attempt <= maxAttempts; attempt++) {
  try {
    await Promise.all([...routes.map(checkRoute), checkBundle()]);
    console.log(`Cloudflare Pages served ${routes.join(', ')} and ${entry} at ${site.origin}.`);
    break;
  } catch (error) {
    console.error(`Attempt ${attempt}/${maxAttempts} failed: ${error.message}`);
    if (attempt === maxAttempts) throw error;
    await delay(5_000);
  }
}
