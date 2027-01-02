// Pracovní verze (docs/postup-ci-prepinace.md 8): kořen a …/prace/ na jedné doméně jako na GitHub Pages. Druhé
// sestavení si test udělá sám; obě podává malý server, aby měla společné úložiště prohlížeče.
import { createReadStream, existsSync, rmSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { expect, test, type Page } from './base.ts';

const T = 'postup-ci-prepinace 8 / pracovní verze';
const WEB = fileURLToPath(new URL('../', import.meta.url));
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
};

let server: Server;
let origin = '';
let workDir = '';

/** Soubor pro adresu: /BIM-light/prace/… z druhého sestavení, zbytek z běžného. */
function fileFor(url: string): string | null {
  const path = decodeURIComponent(new URL(url, 'http://x').pathname);
  const [base, dir] = path.startsWith('/BIM-light/prace/')
    ? ['/BIM-light/prace/', workDir]
    : ['/BIM-light/', join(WEB, 'dist')];
  if (!path.startsWith(base) || path.includes('..')) return null;
  const file = join(dir, path.slice(base.length) || 'index.html');
  return existsSync(file) && statSync(file).isFile() ? file : null;
}

test.beforeAll(async () => {
  test.setTimeout(120_000);
  workDir = join(WEB, 'test-results', `prace-${test.info().workerIndex}`);
  const before = process.env['BIM_BASE'];
  process.env['BIM_BASE'] = '/BIM-light/prace/';
  try {
    await build({ root: WEB, logLevel: 'error', build: { outDir: workDir, emptyOutDir: true } });
  } finally {
    if (before === undefined) delete process.env['BIM_BASE'];
    else process.env['BIM_BASE'] = before;
  }
  server = createServer((req, res) => {
    const file = fileFor(req.url ?? '/');
    res.writeHead(file ? 200 : 404, { 'content-type': TYPES[extname(file ?? '')] ?? 'text/plain' });
    if (file) createReadStream(file).pipe(res);
    else res.end();
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}/BIM-light/`;
});

test.afterAll(async () => {
  await new Promise((done) => server.close(done));
  rmSync(workDir, { recursive: true, force: true });
});

async function open(page: Page, path: string) {
  await page.goto(origin + path);
  await page.waitForFunction(() => !!window.__bim);
}

const recent = async (page: Page) => {
  await page.getByTestId('project-menu').click();
  await expect(page.getByText('Načítám…')).toHaveCount(0);
  const n = await page.getByTestId('recent-item').count();
  await page.keyboard.press('Escape');
  return n;
};

/** Změna projektu a její uložení do prohlížeče; vrátí id projektu. */
async function work(page: Page) {
  const id = await page.evaluate(() => {
    window.__bim!.run('storey.create', { name: 'Zkouška', elevation: 90000, height: 3000 });
    return window.__bim!.model().project.id;
  });
  await expect(page.getByTestId('project-title')).toHaveAttribute('title', /v prohlížeči uloženo/);
  return id;
}

const shared = (page: Page) =>
  page.evaluate(async () => ({
    databases: (await indexedDB.databases()).map((d) => d.name).sort(),
    locks: ((await navigator.locks.query()).held ?? []).map((l) => l.name),
    keys: Object.keys(localStorage),
  }));

test(`${T}: kořen a prace na jedné doméně si nevidí projekty ani nastavení a pracovní verze je označená`, async ({
  page,
  context,
}) => {
  await open(page, '');
  await expect(page.getByTestId('release-mark')).toHaveCount(0);
  const rootId = await work(page);
  await page.evaluate(() => localStorage.setItem('bim-light.ui', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await page.waitForFunction(() => !!window.__bim);
  await expect(page.getByTestId('recovery-banner')).toBeVisible();

  // Kořen má nastavení a záznam kroků své otevřené stránky (STAV-odolnost); starý záznam po obnovení uklidí.
  const root = async (p: Page) =>
    (await shared(p)).keys.filter((k) => !k.startsWith('bim-light-prace')).sort();
  const own = ['bim-light.ui', expect.stringMatching(/^bim-light\.zaznam\./)];
  await expect.poll(() => root(page)).toEqual(own);
  const before = await root(page);

  const other = await context.newPage();
  await open(other, 'prace/');
  await expect(other.getByTestId('release-mark')).toHaveText(/^Pracovní verze/);
  await expect(other.getByTestId('recovery-banner')).toHaveCount(0);
  expect(await recent(other)).toBe(0);
  const theme = (p: Page) => p.evaluate(() => document.documentElement.dataset['theme'] ?? 'light');
  expect(await theme(page)).toBe('dark');
  expect(await theme(other)).not.toBe('dark');
  const workId = await work(other);
  expect(workId).not.toBe(rootId);
  expect(await recent(page)).toBe(1);

  const all = await shared(other);
  expect(all.databases).toEqual(expect.arrayContaining(['bim-light-prace-projekty', 'bim-light-projekty']));
  expect(all.locks).toContain(`bim-light-prace-projekt:${workId}`);
  expect(all.locks).not.toContain(`bim-light-projekt:${workId}`);
  // Vše, co pracovní verze zapsala (i její záznam kroků), má její jméno: v kořeni nic nepřibylo ani nezmizelo.
  expect(await root(other)).toEqual(before);
  expect(all.keys.filter((k) => k.startsWith('bim-light-prace.zaznam.'))).toHaveLength(1);
});

test(`${T}: bezpečný start, Obnovit rozhraní a poškozené nastavení fungují i na …/prace/`, async ({
  page,
}) => {
  const put = (key: string, value: string) =>
    page.evaluate(([k, v]) => localStorage.setItem(k!, v!), [key, value]);
  const get = (key: string) => page.evaluate((k) => localStorage.getItem(k), key);
  const theme = () => page.evaluate(() => document.documentElement.dataset['theme']);
  const dark = JSON.stringify({ v: 1, data: { theme: 'dark', paper: 'dark', size: 'large' } });
  const banner = page.getByTestId('safe-banner');

  // Dvakrát nedokončený start pracovní verze → bezpečný režim, ukázka se neotevře.
  await open(page, 'prace/');
  await put('bim-light-prace.start', '2');
  await put('bim-light-prace.ui', dark);
  await put('bim-light.ui', dark);
  await page.goto(`${origin}prace/?ukazka=dum`);
  await expect(banner).toHaveAttribute('data-reason', 'pady');
  await expect(page.getByTestId('appbar')).not.toContainText('Rodinný dům');
  expect(await theme()).toBe('light');
  await expect.poll(() => get('bim-light-prace.start')).toBeNull();

  // Obnovit výchozí rozhraní smaže jen nastavení pracovní verze, vývojové nechá.
  await page.getByTestId('safe-reset').click();
  await expect(banner).toHaveCount(0);
  expect(JSON.parse((await get('bim-light-prace.ui'))!).data.theme).toBe('light');
  expect(await get('bim-light.ui')).toBe(dark);

  await put('bim-light-prace.ui', '{{{nesmysl');
  await open(page, 'prace/');
  await expect(page.getByTestId('appbar')).toBeVisible();
  await expect(banner).toHaveCount(0);
  expect(await get('bim-light-prace.ui')).toBeNull();
});
