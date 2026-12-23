// Úvodní informace mostu: verze v pdf_open (fronta PM5-1), „3D vyžaduje program“ v project_open (PK3-4),
// příklad zaoblení v pokynech pro čtení výkresu (PK3-1).
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { Bridge, type McpResult } from './bridge.ts';
import { GUIDES } from './guides.ts';
import { makePdf, titleShapes } from './pdf/test-pdf.ts';
import { BRIDGE_VERSION } from './version.ts';

const dir = mkdtempSync(join(tmpdir(), 'bim-mcp-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const json = (r: McpResult) => {
  const c = r.content[0];
  return JSON.parse(c?.type === 'text' ? c.text : '{}') as Record<string, unknown>;
};

describe('fronta-nalezu-2: úvodní informace mostu', () => {
  it('fronta PM5-1: most ví, z jaké složky a commitu běží', () => {
    expect(BRIDGE_VERSION.folder).toBeTruthy();
    expect(BRIDGE_VERSION.commit).toMatch(/^[0-9a-f]{7,} \d{4}-\d{2}-\d{2}$/);
  });

  it('fronta PM5-1: pdf_open verzi mostu hlásí', async () => {
    const path = join(dir, 'v.pdf');
    writeFileSync(path, await makePdf(titleShapes(), { layers: true }));
    const r = await new Bridge().pdfTool('pdf.open', { path });
    expect(json(r)['bridge']).toEqual(BRIDGE_VERSION);
  });

  it('fronta PK3-4: project_open řekne, že 3D vyžaduje připojený program', () => {
    const r = new Bridge().callTool('project_open', { path: join(dir, 'a.bim'), create: true });
    expect(json(r)['view3d']).toMatch(/3D okna vyžaduje připojený program.*view3d\.list/);
  });

  it('fronta PK3-1: pokyny mají příklad zaoblení jen na koncích = samostatné díly', () => {
    expect(GUIDES.pdf.text).toMatch(/zaoblení jen na koncích\) je soubor samostatných dílů/);
  });
});
