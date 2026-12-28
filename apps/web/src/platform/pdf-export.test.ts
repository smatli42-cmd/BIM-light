// Vlákno exportu do PDF připravené předem (docs/navrh-situace.md S1 6: tisk i bez internetu). Vlákno je náhradní.
import { createEmptyProject, sequentialIds, type PdfExportPlan } from '@bim-light/core';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { PdfMessage } from './pdf-worker.ts';

class FakeWorker {
  static all: FakeWorker[] = [];
  onmessage: ((e: { data: PdfMessage }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  got: unknown[] = [];
  dead = false;
  constructor() {
    FakeWorker.all.push(this);
  }
  postMessage(m: unknown) {
    this.got.push(m);
  }
  terminate() {
    this.dead = true;
  }
  finish = () => this.onmessage?.({ data: { kind: 'done', files: [] } });
}

const plan = { title: 'x', files: [], colors: 'color', layers: false } as unknown as PdfExportPlan;
const alive = () => FakeWorker.all.filter((w) => !w.dead);
const settle = () => new Promise((r) => setTimeout(r, 5));

let warm: () => void;
let start: () => { result: Promise<unknown>; cancel(): void };
beforeEach(async () => {
  FakeWorker.all = [];
  vi.resetModules();
  vi.stubGlobal('Worker', FakeWorker);
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(new Uint8Array(4))));
  // Písma nainstalovaná v počítači test nečte.
  const { browserPlatform } = await import('./browser.ts');
  vi.spyOn(browserPlatform, 'readFont').mockResolvedValue([]);
  const m = await import('./pdf-export.ts');
  warm = m.warmPdfExport;
  start = () => m.runPdfExport(createEmptyProject(sequentialIds()), plan, () => undefined);
});
afterEach(() => vi.unstubAllGlobals());

it('navrh-situace S1 6: export použije připravené vlákno a nechá ho pro další', async () => {
  warm();
  warm();
  for (let i = 0; i < 2; i++) {
    const run = start();
    await settle();
    FakeWorker.all[0]!.finish();
    expect(await run.result).toEqual([]);
  }
  expect(FakeWorker.all).toHaveLength(1);
  expect(FakeWorker.all[0]!.dead).toBe(false);
});

it('navrh-situace S1 6: vlákno, které se nenačetlo, se zahodí a export v něm nečeká', async () => {
  warm();
  FakeWorker.all[0]!.onerror?.({ message: 'bez internetu' });
  expect(alive()).toHaveLength(0);
  const run = start();
  await settle();
  FakeWorker.all[1]!.onerror?.({ message: 'nejde spustit' });
  await expect(run.result).rejects.toThrow('nejde spustit');
  expect(alive()).toHaveLength(0);
});

it('nález ZN2812-1: nestažené vlákno i knihovna – po nové verzi export odkáže na lištu, bez sítě řekne proč', async () => {
  const parts = await import('./program-part.ts');
  const web = (verze: () => Promise<Response>) =>
    vi.stubGlobal('fetch', (url: string) =>
      url.includes('verze.txt') ? verze() : Promise.resolve(new Response(new Uint8Array(4))),
    );
  const fail = async (how: (w: FakeWorker) => void) => {
    const run = start();
    await settle();
    how(FakeWorker.all.at(-1)!);
    return run.result.then(String, (e: Error) => e.message);
  };
  // Nenalezený soubor vlákna hlásí prohlížeč bez textu.
  const noWorker = (w: FakeWorker) => w.onerror?.({ message: '' });
  web(() => Promise.reject(new TypeError('Failed to fetch')));
  expect(await fail(noWorker)).toMatch(/chybí připojení/);
  expect(parts.partBar()).toBeNull();
  web(() => Promise.resolve(new Response('b'.repeat(40))));
  expect(await fail(noWorker)).toMatch(/vyšla nová verze/);
  expect(parts.partBar()).toBe('version');
  expect(await fail((w) => w.onmessage?.({ data: { kind: 'error', message: 'x', missing: true } }))).toMatch(
    /vyšla nová verze/,
  );
  expect(await fail((w) => w.onmessage?.({ data: { kind: 'error', message: 'chyba výkresu' } }))).toBe(
    'chyba výkresu',
  );
});

it('navrh-situace S1 6: zrušený export vlákno ukončí a připraví nové; dva exporty najednou se nepletou', async () => {
  warm();
  const first = start();
  await settle();
  first.cancel();
  expect(await first.result).toBeNull();
  expect(FakeWorker.all[0]!.dead).toBe(true);
  expect(alive()).toHaveLength(1);

  const [a, b] = [start(), start()];
  await settle();
  const [x, y] = alive();
  expect([x!.got.length, y!.got.length]).toEqual([2, 1]);
  y!.finish();
  x!.finish();
  await Promise.all([a.result, b.result]);
  expect(alive()).toHaveLength(1);
});
