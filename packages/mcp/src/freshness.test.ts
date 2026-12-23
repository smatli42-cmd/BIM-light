// Zastaralý most (kontrola mostu 2026-12-23): složka mostu byla 116 změn za programem a nikdo se to nedozvěděl.
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SCHEMA_VERSION } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Bridge, type McpResult } from './bridge.ts';
import { BEHIND_LIMIT, folderNotice, Freshness, pageNotice, readRepo, type RepoState } from './freshness.ts';
import { LivePages, type PageSocket } from './live-pages.ts';
import { Router } from './router.ts';

const P = 'STAV-ai / kontrola mostu 2026-12-23, 2';
const state = (o: Partial<RepoState>): RepoState => ({
  started: 'a',
  head: 'a',
  schema: 151,
  folderSchema: 151,
  mainSchema: 151,
  behind: 0,
  ...o,
});
const json = (r: McpResult) => JSON.parse((r.content[0] as { text: string }).text) as Record<string, unknown>;

describe(P, () => {
  it(`${P}: starší formát nebo mnoho změn = aktualizovat složku; pár změn a neznámý stav mlčí`, () => {
    const old = folderNotice(state({ schema: 148, folderSchema: 148, behind: 116 }), 'D:/most/');
    expect(old?.problem).toMatch(/formát dat 148, aktuální je 151 \(novějších změn: 116\)/);
    expect(old?.tellUser).toMatch(/D:\/most\/ spusť git pull --ff-only a npm install.*znovu/);
    expect(folderNotice(state({ behind: BEHIND_LIMIT + 1 }), 'x')).not.toBeNull();
    expect(folderNotice(state({ behind: BEHIND_LIMIT }), 'x')).toBeNull();
    expect(folderNotice(state({ folderSchema: null, mainSchema: null, behind: null }), 'x')).toBeNull();
  });

  it(`${P}: složka je aktuální, ale okno běží se starým mostem = stačí restart`, () => {
    const n = folderNotice(state({ schema: 148 }), 'x');
    expect(n?.tellUser).toMatch(/Stačí restart/);
    expect(n?.tellUser).not.toMatch(/git pull/);
  });

  it(`${P}: stránka novější nebo starší než most`, () => {
    expect(pageNotice(SCHEMA_VERSION)).toBeNull();
    expect(pageNotice(152, 151)?.tellUser).toMatch(/Aktualizuj složku mostu/);
    expect(pageNotice(150, 151)?.tellUser).toMatch(/obnov stránku/);
  });

  it(`${P}: stav se čte z gitu složky a jednou za minutu`, async () => {
    expect(await readRepo()).toMatchObject({ schema: SCHEMA_VERSION, folderSchema: SCHEMA_VERSION });
    expect((await readRepo('D:/neni/tu')).head).toBeNull();
    let reads = 0;
    const f = new Freshness('x', () => Promise.resolve((reads++, state({ schema: 148 }))));
    await Promise.all([f.notice(), f.notice()]);
    expect(await f.notice()).not.toBeNull();
    expect(reads).toBe(1);
  });

  it(`${P}: app_list, app_use a chyba project_open zprávu nesou, ostatní nástroje ne`, async () => {
    const pages = new LivePages({ client: () => 'x', port: () => 17321 });
    const updates = { notice: () => Promise.resolve(folderNotice(state({ mainSchema: 152 }), 'D:/most/')) };
    const router = new Router(new Bridge(), pages, undefined, updates);
    expect(json(await router.callTool('app_list'))['update']).toMatchObject({ problem: expect.any(String) });
    const bad = json(await router.callTool('project_open', { path: join(tmpdir(), 'neni-tu', 'dum.bim') }))[
      'error'
    ];
    expect(bad).toMatchObject({
      code: 'file',
      message: expect.stringMatching(/neexistuje.*Upozornění: Most k AI/),
    });
    expect(json(await router.callTool('command_find', {}))).not.toHaveProperty('update');
  });

  it(`${P}: aktuální most, ale novější stránka – zpráva v app_use`, async () => {
    const pages = new LivePages({ client: () => 'x', port: () => 17321 });
    const router = new Router(new Bridge(), pages, undefined, { notice: () => Promise.resolve(null) });
    let toBridge: (t: string) => void = () => {};
    const socket: PageSocket = {
      send: () => {},
      close: () => {},
      onMessage: (f) => (toBridge = f),
      onClose: () => {},
    };
    pages.attach(socket);
    const hello = { type: 'hello', protocol: 1, appVersion: 't', projectName: 'Dům', url: 'x', busy: false };
    toBridge(JSON.stringify({ ...hello, schemaVersion: SCHEMA_VERSION + 1 }));
    expect(json(await router.callTool('app_use'))['update']).toMatchObject({
      problem: expect.stringMatching(new RegExp(`program ${SCHEMA_VERSION + 1}`)),
    });
  });
});
