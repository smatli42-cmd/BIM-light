// pdf_outlines outer na PDF bez hladin (fronta-nalezu-2 PK-4): obálka skupin čar místo mnoha ploch desky,
// lamel a techniky. Vymyšlený výkres pultu PM4 (test-pdf-pm4.ts) bez hladin.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { Bridge, type McpResult } from '../bridge.ts';
import { LivePages } from '../live-pages.ts';
import { Router } from '../router.ts';
import { makePdf } from './test-pdf.ts';
import { pultPm4Shapes } from './test-pdf-pm4.ts';

const dir = mkdtempSync(join(tmpdir(), 'bim-pdf-pk-outer-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

type Obj = Record<string, unknown>;
const json = (r: McpResult): Obj => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : '{}') as Obj;
};

describe('fronta-nalezu-2 PK-4: pdf_outlines outer', () => {
  it('PK-4: PDF bez hladin – outer vrátí méně obrysů (obálky)', async () => {
    const path = join(dir, 'pult-bez-hladin.pdf');
    writeFileSync(path, await makePdf(pultPm4Shapes(), { layers: false }));
    const router = new Router(new Bridge(), new LivePages({ client: () => 'test', port: () => 0 }));
    const open = json(await router.callTool('pdf_open', { path }));
    const sheet = open['sheet'] as string;
    const plan = (open['regions'] as { id: string; kind: string }[]).find((r) => r.kind === 'plan');
    expect(plan).toBeDefined();
    const all = json(await router.callTool('pdf_outlines', { sheet, region: plan?.id }));
    const outer = json(await router.callTool('pdf_outlines', { sheet, region: plan?.id, outer: true }));
    expect(outer['ok']).toBe(true);
    expect(outer['total'] as number).toBeGreaterThan(0);
    expect(outer['total'] as number).toBeLessThan(all['total'] as number);
  });
});
