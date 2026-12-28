// Společný vlak (docs/postup-ci-prepinace.md 9) nad skutečným dočasným repozitářem; běhy CI jsou náhrada.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { changedRiders, gitIn, members, run } from './vlak.mjs';

const T = 'postup-ci-prepinace 9 / vlak';
let dir;
let remote;
let author;
let io;
let runs;
let started;
let guardFails;

const identity = (git) => {
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.invalid');
  git('config', 'core.autocrlf', 'false');
};

const commit = (file, text, message = file) => {
  writeFileSync(join(dir, 'author', file), `${text}\n`);
  author('add', '-A');
  author('commit', '-q', '-m', message);
};

/** Větev auto/<name> z daného základu s jedním souborem; vrátí její vrchol. */
function branch(name, file, text = name, from = 'origin/main') {
  author('fetch', '-q', 'origin');
  author('checkout', '-q', '-B', 'work', from);
  commit(file, text, `${name}: ${file}`);
  author('push', '-q', '-f', 'origin', `HEAD:refs/heads/auto/${name}`);
  return author('rev-parse', 'HEAD');
}

const heads = () =>
  remote('for-each-ref', '--format=%(refname:strip=2)', 'refs/heads').split('\n').filter(Boolean).sort();
const sha = (ref) => remote('rev-parse', ref);
const train = () => heads().find((h) => h.startsWith('auto/vlak-'));
const log = (ref) => remote('log', '--format=%s', `main..${ref}`);
/** Běh CI na vrcholu větve (jako po dispatch). */
const ran = (ref, status = 'completed') => {
  runs.push({ id: runs.length + 1, status, branch: ref, sha: sha(ref) });
  return runs.length;
};
const merge = (ref) => remote('update-ref', 'refs/heads/main', sha(ref));

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'vlak-test-'));
  const at = (name) => gitIn(join(dir, name));
  gitIn(dir)('init', '-q', '--bare', '-b', 'main', 'remote');
  remote = at('remote');
  gitIn(dir)('clone', '-q', 'remote', 'author');
  author = at('author');
  identity(author);
  commit('zaklad.txt', 'základ');
  author('push', '-q', 'origin', 'HEAD:refs/heads/main');
  gitIn(dir)('clone', '-q', 'remote', 'ci');
  const git = at('ci');
  identity(git);
  git('worktree', 'add', '-q', '--detach', join(dir, 'work'));
  runs = [];
  started = [];
  guardFails = new Set();
  io = {
    git,
    work: at('work'),
    caller: 0,
    enabled: true,
    id: '1',
    log: () => {},
    runs: async (s) => runs.filter((r) => r.sha === s),
    autoRuns: async () => runs,
    dispatch: async (name) => {
      started.push(name);
      ran(name, 'queued');
    },
    guard: (_base, tip) => !guardFails.has(tip),
  };
}, 180_000);
afterEach(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }));

const finishAll = () => runs.forEach((r) => (r.status = 'completed'));

// Desítky volání gitu na test; na Windows pod zátěží i přes minutu.
describe(`${T}: skládání`, { timeout: 180_000 }, () => {
  it(`${T} 1: dvě čekající větve jedou spolu; po sloučení se smažou i s vlakem`, async () => {
    const a = branch('a', 'a.txt');
    const b = branch('b', 'b.txt');
    await run(io);
    expect(started).toEqual(['auto/vlak-1']);
    expect(log('auto/vlak-1').split('\n').sort()).toEqual(['Vlak: 2 větví', 'a: a.txt', 'b: b.txt']);
    expect(members(remote('log', '-1', '--format=%B', 'auto/vlak-1'))).toEqual([
      { name: 'auto/a', tip: a },
      { name: 'auto/b', tip: b },
    ]);
    finishAll();
    merge('auto/vlak-1');
    await run(io);
    expect(heads()).toEqual(['main']);
    expect(started).toHaveLength(1);
  });

  it(`${T} 2: jedna větev přímo nad main jede sama bez vlaku`, async () => {
    branch('a', 'a.txt');
    await run(io);
    expect(started).toEqual(['auto/a']);
    expect(train()).toBeUndefined();
  });

  it(`${T} 3: za běžícím vlakem další větev čeká a běh se neruší`, async () => {
    branch('a', 'a.txt');
    branch('b', 'b.txt');
    await run(io);
    branch('c', 'c.txt');
    await run(io);
    expect(started).toEqual(['auto/vlak-1']);
    finishAll();
    merge('auto/vlak-1');
    io.id = '2';
    await run(io);
    // c vyšla z main před vlakem: pojede přeskládaná, ne svým starým commitem.
    expect(started).toEqual(['auto/vlak-1', 'auto/vlak-2']);
    expect(log('auto/vlak-2')).toContain('c: c.txt');
  });

  it(`${T} 4: konflikt mezi větvemi – druhá se vynechá a pojede příště`, async () => {
    branch('a', 'spolecny.txt', 'od a');
    branch('b', 'spolecny.txt', 'od b');
    branch('c', 'c.txt');
    await run(io);
    const riders = members(remote('log', '-1', '--format=%B', 'auto/vlak-1')).map((m) => m.name);
    expect(riders).toEqual(['auto/a', 'auto/c']);
    expect(heads()).toContain('auto/b');
  });

  it(`${T} 5: větev neprošlá hlídačem jede sama, ostatní počkají na další vlak`, async () => {
    const bad = branch('a', 'a.txt');
    branch('b', 'b.txt');
    guardFails.add(bad);
    await run(io);
    expect(started).toEqual(['auto/a']);
    finishAll();
    await run(io);
    expect(started).toEqual(['auto/a', 'auto/b']);
  });

  it(`${T} 11: formát dat smí ve vlaku měnit jen jedna větev`, async () => {
    const schema = 'packages/core/src/model/types.ts';
    author('checkout', '-q', '-B', 'work', 'origin/main');
    mkdirSync(join(dir, 'author', 'packages/core/src/model'), { recursive: true });
    commit(schema, 'export const SCHEMA_VERSION = 1;');
    author('push', '-q', 'origin', 'HEAD:refs/heads/main');
    branch('a', schema, 'export const SCHEMA_VERSION = 2;');
    branch('b', schema, 'export const SCHEMA_VERSION = 2; // jinak');
    branch('c', 'c.txt');
    await run(io);
    const riders = members(remote('log', '-1', '--format=%B', 'auto/vlak-1')).map((m) => m.name);
    expect(riders).toEqual(['auto/a', 'auto/c']);
  });

  it(`${T} 12: běh stejného commitu pod jiným jménem (náhled) větev nepovažuje za vyřízenou`, async () => {
    const a = branch('a', 'a.txt');
    runs.push({ id: 1, status: 'completed', branch: 'nahledy/a', sha: a });
    await run(io);
    expect(started).toEqual(['auto/a']);
  });

  it(`${T} 13: větev, jejíž změna už v main je pod jiným commitem, se smaže a nevisí`, async () => {
    const base = sha('main');
    branch('b', 'stejny.txt', 'stejně', base);
    merge('auto/b');
    branch('a', 'stejny.txt', 'stejně', base);
    await run(io);
    expect(heads()).toEqual(['main']);
  });

  it(`${T} 14: přepsaný nebo smazaný cestující vlak zneplatní, commit navíc ne`, async () => {
    const a = branch('a', 'a.txt');
    branch('b', 'b.txt');
    await run(io);
    const check = () => {
      io.git('fetch', '-q', '--prune', 'origin');
      return changedRiders(io.git, sha('auto/vlak-1')).map((m) => m.name);
    };
    author('checkout', '-q', '-B', 'work', a);
    commit('a2.txt', 'další', 'a: další');
    author('push', '-q', '-f', 'origin', 'HEAD:refs/heads/auto/a');
    expect(check()).toEqual([]);
    branch('a', 'a.txt', 'opraveno');
    remote('update-ref', '-d', 'refs/heads/auto/b');
    expect(check().sort()).toEqual(['auto/a', 'auto/b']);
    finishAll();
    io.id = '2';
    io.caller = 1;
    await run(io);
    expect(started).toEqual(['auto/vlak-1', 'auto/a']);
    expect(heads()).not.toContain('auto/vlak-1');
  });

  it(`${T} 15: větev měnící workflow nečeká na běžící vlak`, async () => {
    branch('a', 'a.txt');
    branch('b', 'b.txt');
    await run(io);
    author('checkout', '-q', '-B', 'work', 'origin/main');
    mkdirSync(join(dir, 'author', '.github/workflows'), { recursive: true });
    commit('.github/workflows/x.yml', 'name: x');
    author('push', '-q', 'origin', 'HEAD:refs/heads/auto/w');
    await run(io);
    expect(started).toEqual(['auto/vlak-1', 'auto/w']);
  });

  it(`${T} 6: neúspěšný vlak se rozpojí a větve jedou jednotlivě`, async () => {
    branch('a', 'a.txt');
    branch('b', 'b.txt');
    await run(io);
    finishAll();
    io.caller = 1;
    await run(io);
    expect(started).toEqual(['auto/vlak-1', 'auto/a', 'auto/b']);
    expect(train()).toBeUndefined();
  });

  it(`${T} 7: větev s neúspěšným během se sama znovu nespouští ani po svém vlastním konci`, async () => {
    branch('a', 'a.txt');
    await run(io);
    finishAll();
    io.caller = 1;
    await run(io);
    expect(started).toEqual(['auto/a']);
  });

  it(`${T} 8: vypnutý vlak spustí každou větev zvlášť jako dřív`, async () => {
    branch('a', 'a.txt');
    branch('b', 'b.txt');
    io.enabled = false;
    await run(io);
    expect(started.sort()).toEqual(['auto/a', 'auto/b']);
    expect(train()).toBeUndefined();
  });

  it(`${T} 9: větev s dalším commitem po odjetí vlaku jede znovu jen s tím novým`, async () => {
    const a = branch('a', 'a.txt');
    branch('b', 'b.txt');
    await run(io);
    author('checkout', '-q', '-B', 'work', a);
    commit('a2.txt', 'další', 'a: další');
    author('push', '-q', '-f', 'origin', 'HEAD:refs/heads/auto/a');
    finishAll();
    merge('auto/vlak-1');
    await run(io);
    expect(heads()).toContain('auto/a');
    const last = started.at(-1);
    expect(log(last)).toContain('a: další');
    expect(log(last)).not.toContain('a: a.txt');
  });

  it(`${T} 10: konflikt s main – větev se pustí sama, ať skončí červeně s hláškou`, async () => {
    const base = sha('main');
    branch('b', 'spolecny.txt', 'main', base);
    merge('auto/b');
    branch('a', 'spolecny.txt', 'od a', base);
    await run(io);
    expect(started).toEqual(['auto/a']);
  });
});
