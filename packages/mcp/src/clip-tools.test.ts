// Kopie mezi projekty přes most k AI (docs/STAV-kopie-mezi-projekty.md): schodiště ze zkušebního souboru .bim
// přes soubor .bimmod do jiného projektu – nová id, typ a materiály v cílovém souboru, jeden krok Zpět.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { parseProject } from '@bim-light/core';
import { Bridge } from './bridge.ts';

const P = 'kopie mezi projekty 4 (most k AI)';
const dirs: string[] = [];
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'bim-clip-'));
  dirs.push(d);
  return d.replace(/\\/g, '/');
};
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

const json = (r: ReturnType<Bridge['callTool']>) => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : 'null') as Record<string, unknown>;
};
const storeyOf = (o: Record<string, unknown>) =>
  (o['summary'] as { storeys: { id: string }[] }).storeys[0]?.id ?? '';

describe(P, () => {
  it(`${P}: schodiště ze zkušebního projektu přes soubor .bimmod do jiného projektu`, () => {
    const dir = tmp();
    const b = new Bridge();
    const test = json(b.callTool('project_open', { path: `${dir}/zkouska.bim`, create: true }));
    const created = json(
      b.callTool('stair_createPreset', {
        storeyId: storeyOf(test),
        shape: 'straight',
        origin: { x: 0, y: 0 },
        width: 1100,
      }),
    );
    const stairId = (created['created'] as string[])[0] ?? '';
    const clip = `${dir}/schodiste.bimmod`;
    const saved = json(b.callTool('clipboard_saveFile', { path: clip, ids: [stairId] }));
    expect(saved['saved']).toBe(clip);
    expect(existsSync(clip)).toBe(true);
    b.callTool('project_save', {});
    const target = json(b.callTool('project_open', { path: `${dir}/dum.bim`, create: true, sample: 'dum' }));
    const r = b.callTool('clipboard_pasteFile', {
      path: clip,
      storeyId: storeyOf(target),
      point: { x: -6000, y: 0 },
    });
    expect(r.isError).toBeUndefined();
    const out = json(r);
    expect((out['diff'] as { stairs?: { added: string[] } }).stairs?.added).toHaveLength(1);
    expect(Array.isArray(out['definitions'])).toBe(true);
    b.callTool('project_save', {});
    const loaded = parseProject(readFileSync(`${dir}/dum.bim`, 'utf8'));
    if (!loaded.ok) throw new Error(loaded.error);
    expect(Object.values(loaded.model.stairs).some((s) => s.id !== stairId)).toBe(true);
    expect(loaded.issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect(b.callTool('history_undo', {}).isError).toBeUndefined();
  });

  it(`${P}: cesta bez přípony .bimmod a chybějící soubor se odmítnou srozumitelně`, () => {
    const dir = tmp();
    const b = new Bridge();
    b.callTool('project_open', { path: `${dir}/a.bim`, create: true });
    const bad = json(b.callTool('clipboard_saveFile', { path: `${dir}/a.json`, ids: ['X'] }));
    expect(JSON.stringify(bad)).toMatch(/\.bimmod/);
    const none = json(b.callTool('clipboard_pasteFile', { path: `${dir}/nic.bimmod`, storeyId: 'S' }));
    expect(JSON.stringify(none)).toMatch(/neexistuje/);
  });
});
