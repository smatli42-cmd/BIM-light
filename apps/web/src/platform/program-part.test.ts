// Nestažená část programu (nález ZN2812-1): nová verze × výpadek připojení × jiná chyba. Síť je náhradní.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const T = 'nález ZN2812-1 / nestažená část programu';
const sha = (c: string) => c.repeat(40);
const web = (body: string, status = 200) =>
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(body, { status })));
const offline = () => vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));

let m: typeof import('./program-part.ts');
beforeEach(async () => {
  vi.resetModules();
  m = await import('./program-part.ts');
});
afterEach(() => vi.unstubAllGlobals());

it(`${T}: jiný commit na webu = nová verze, stejný nebo nečitelný = jen nestaženo, bez sítě = připojení`, async () => {
  web(`${sha('b')} main\n`);
  expect(await m.findProblem('aaaaaaa')).toBe('version');
  expect(await m.findProblem('bbbbbbb')).toBe('broken');
  web('<!doctype html>');
  expect(await m.findProblem('aaaaaaa')).toBe('broken');
  web('', 404);
  expect(await m.findProblem('aaaaaaa')).toBe('broken');
  offline();
  expect(await m.findProblem('aaaaaaa')).toBe('offline');
});

it(`${T}: bez připojení se lišta neukáže a hláška o každé části zazní jednou; nová verze lištu ukáže`, async () => {
  const said: string[] = [];
  const shown: unknown[] = [];
  m.onPartOffline((t) => said.push(t));
  m.watchPartBar(() => shown.push(m.partBar()));
  offline();
  await m.reportPart('3D na výkrese');
  await m.reportPart('3D na výkrese');
  expect(said).toEqual([expect.stringMatching(/^Chybí připojení k internetu: 3D na výkrese/)]);
  expect(m.partBar()).toBeNull();
  web(sha('b'));
  await m.reportPart('3D na výkrese');
  web('', 404);
  await m.reportPart('odečítání těles');
  // Jednou zjištěná nová verze platí dál.
  expect(shown).toEqual(['version']);
  expect(said).toHaveLength(1);
});

it(`${T}: nestažení se pozná od chyby v kódu části`, async () => {
  const fail = (e: Error) => m.loadPart(() => Promise.reject(e));
  await expect(fail(new TypeError('Failed to fetch dynamically imported module'))).rejects.toBeInstanceOf(
    m.PartMissing,
  );
  await expect(fail(new Error('chyba výpočtu'))).rejects.not.toBeInstanceOf(m.PartMissing);
  web('', 404);
  await expect(m.loadFile('/x.wasm')).rejects.toBeInstanceOf(m.PartMissing);
  expect([m.workerMissing({}), m.workerMissing({ message: 'x is not defined' })]).toEqual([true, false]);
});
