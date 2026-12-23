// Označení okna Claude Code v nabídce Připojit AI (kontrola mostu 2026-12-23): dřív tam bylo „system32“.
import { homedir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { Bridge, type McpResult } from './bridge.ts';
import { LivePages } from './live-pages.ts';
import { Router } from './router.ts';
import { cleanLabel, windowFolder } from './window-name.ts';

const P = 'STAV-ai / kontrola mostu 2026-12-23, 4';
const json = (r: McpResult) => JSON.parse((r.content[0] as { text: string }).text) as Record<string, unknown>;

describe(P, () => {
  it(`${P}: složka projektu od Claude Code má přednost, systémová a domovská složka se neukáže`, () => {
    expect(windowFolder({ CLAUDE_PROJECT_DIR: '/data/BIM-light' }, '/x/system32')).toBe('BIM-light');
    expect(windowFolder({}, '/data/pult')).toBe('pult');
    expect(windowFolder({}, 'C:/Windows/system32')).toBeNull();
    expect(windowFolder({}, homedir())).toBeNull();
    expect(windowFolder({ CLAUDE_PROJECT_DIR: homedir() }, '/')).toBeNull();
  });

  it(`${P}: app_list › label se ukáže za složkou, bez složky sám`, async () => {
    const make = (o: { folder?: string }) => {
      const pages = new LivePages({ client: () => 'x', port: () => 17321, ...o });
      return new Router(new Bridge(), pages);
    };
    const folder = async (r: Router, args = {}) =>
      (json(await r.callTool('app_list', args))['bridge'] as { folder?: string }).folder;
    const r = make({ folder: 'BIM-light' });
    expect(await folder(r, { label: ' pult \n recepce ' })).toBe('BIM-light – pult recepce');
    expect(await folder(r)).toBe('BIM-light – pult recepce');
    expect(await folder(make({}), { label: 'kuchyň' })).toBe('kuchyň');
    expect(cleanLabel('x'.repeat(60))).toHaveLength(40);
  });
});
