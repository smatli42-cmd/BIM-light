import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { projectSchema, SCHEMA_VERSION } from '@bim-light/core';
import { Bridge } from './bridge.ts';

const T = 'postup-ci-prepinace 8 / most a pracovní verze';
const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Soubor uložený programem s formátem `schema`, otevřený mostem. */
function opened(schema: number) {
  const dir = mkdtempSync(join(tmpdir(), 'bim-mcp-'));
  dirs.push(dir);
  const path = join(dir, 'dum.bim').replace(/\\/g, '/');
  const b = new Bridge();
  b.callTool('project_open', { path, create: true });
  const text = readFileSync(path, 'utf8').replace(/"schemaVersion":\d+/, `"schemaVersion":${schema}`);
  writeFileSync(path, text);
  const r = b.callTool('project_open', { path });
  return { b, dir, path, text, r };
}
const say = (r: ReturnType<Bridge['callTool']>) => JSON.stringify(r.content);

describe(T, () => {
  it(`${T}: soubor staršího formátu most bez overwrite nepřevede; s ním nechá původní vedle`, () => {
    const { b, dir, path, text } = opened(SCHEMA_VERSION - 1);
    const no = b.callTool('project_save', {});
    expect(no.isError).toBe(true);
    expect(say(no)).toContain('pracovní verze');
    expect(readFileSync(path, 'utf8')).toBe(text);
    const yes = b.callTool('project_save', { overwrite: true });
    expect(yes.isError).toBeFalsy();
    const copy = `dum – před převodem (formát ${SCHEMA_VERSION - 1}).bim`;
    expect(say(yes)).toContain(copy);
    expect(readFileSync(join(dir, copy), 'utf8')).toBe(text);
    expect(projectSchema(readFileSync(path, 'utf8'))).toBe(SCHEMA_VERSION);
    // Převedený soubor se dál ukládá bez ptaní a bez dalších záloh.
    expect(b.callTool('project_save', {}).isError).toBeFalsy();
    expect(readdirSync(dir)).toHaveLength(2);
  });

  it(`${T}: soubor novějšího formátu most neotevře ani nepřepíše`, () => {
    const { b, path, text, r } = opened(SCHEMA_VERSION + 1);
    expect(r.isError).toBe(true);
    expect(say(r)).toContain('novější verze programu');
    expect(b.callTool('project_save', { overwrite: true }).isError).toBe(true);
    expect(readFileSync(path, 'utf8')).toBe(text);
  });
});
