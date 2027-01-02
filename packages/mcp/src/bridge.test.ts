import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { parseProject } from '@bim-light/core';
import { Bridge } from './bridge.ts';
import { isPng } from './png.ts';

const P = 'navrh-schodiste-2 / K0 (most k AI)';
const dirs: string[] = [];
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'bim-mcp-'));
  dirs.push(d);
  return d.replace(/\\/g, '/');
};
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

const json = (r: ReturnType<Bridge['callTool']>) => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : 'null') as Record<string, unknown>;
};

const STRAIGHT = [
  {
    kind: 'flight',
    left: [
      { x: 0, y: 300 },
      { x: 0, y: 4900 },
    ],
    right: [
      { x: 1000, y: 300 },
      { x: 1000, y: 4900 },
    ],
  },
];

function hall() {
  const b = new Bridge();
  const path = `${tmp()}/hala.bim`;
  const o = json(b.callTool('project_open', { path, create: true, sample: 'schodiste-ai-hala' }));
  const storeyId = (o['summary'] as { storeys: { id: string }[] }).storeys[0]?.id ?? '';
  return { b, path, storeyId };
}

describe(`${P}: seznam nástrojů`, () => {
  const tools = new Bridge().listTools();

  it(`${P}: jména pro klienty MCP (písmena, číslice, _), schéma je objekt, popis s příklady`, () => {
    expect(tools.length).toBeGreaterThanOrEqual(15);
    // 26: stair_createPreset pro točité a vřetenové (K4b, Rozhodl Code 138); 28: výběr do souboru
    // a ze souboru (kopie mezi projekty); 31: app_list, app_use, app_state (most naživo, M1); 34: app_capture, app_view, app_selection (M2);
    // 37: template_list, template_saveAs, project_newFromTemplate (šablony projektu, SP3);
    // 40: project_applyStandards, project_templateStatus, template_update (převzít nastavení, SP4).
    // 42: command_find, command_run (celý registr, 2026-12-09).
    // 43: app_editor (přepnutí editorů typu okna, připomínka uživatele 2026-12-10).
    // 44: app_osnap (nastavení úchopů F3, standard ručního kreslení 2.19).
    // 47: pdf_open, pdf_query, pdf_render (čtení výkresu PDF, navrh-pdf-podklad PM1).
    // 48: pdf_dims (kóty a měřítko výkresu PDF, navrh-pdf-podklad PM2).
    // 50: pdf_outlines, pdf_facts (obrysy a fakta výkresu PDF, navrh-pdf-podklad PM3).
    // 51: pdf_compare (porovnání model × výkres, navrh-pdf-podklad PM4).
    // 52: pdf_overlay (překryv výřezu PDF s díly modelu, fronta-nalezu-2 PK2-1).
    // 53: dxf_importFile (značky ze souboru DXF, navrh-znacky-2d Z4).
    // 55: site_fetchBackdrops (podklady situace z ČÚZK, navrh-situace S1).
    // 56: site_networkInfo (správce sítě v bodě, navrh-situace S3).
    // 57: terrain_importFile (zaměření geodeta ze souboru, navrh-teren kap. 7, T1c).
    // 58: site_fetchLimits (ochrany a omezení v místě, navrh-situace S4).
    // 59: query_run (čtení registru bez potvrzování, fronta MV1209-5).
    // 60: app_log (záznam posledních kroků po pádu programu, STAV-odolnost).
    expect(tools.length).toBeLessThanOrEqual(60);
    for (const t of tools) {
      expect(t.name).toMatch(/^[a-zA-Z0-9_-]{1,64}$/);
      expect(t.inputSchema['type']).toBe('object');
      expect(t.description).toMatch(/Příklady:\n/);
    }
    const names = tools.map((t) => t.name);
    for (const n of [
      'project_open',
      'project_save',
      'project_summary',
      'stair_context',
      'stair_get',
      'stair_check',
    ])
      expect(names).toContain(n);
    for (const n of ['stair_create', 'stair_setFootprint', 'stair_setDivision', 'stair_setStep'])
      expect(names).toContain(n);
    for (const n of ['railing_createOnStair', 'drawing_render', 'ai_batch', 'history_undo'])
      expect(names).toContain(n);
  });

  it(`${P}: dotazy jsou jen pro čtení, zápisy ne`, () => {
    const ro = (n: string) => tools.find((t) => t.name === n)?.annotations.readOnlyHint;
    expect([ro('stair_get'), ro('drawing_render'), ro('stair_create'), ro('ai_batch')]).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });
});

describe(`${P}: soubor projektu`, () => {
  it(`${P}: bez otevřeného projektu nástroj radí project_open`, () => {
    const r = new Bridge().callTool('stair_get', { stairId: 'x' });
    expect(r.isError).toBe(true);
    expect(json(r)['error']).toMatchObject({ code: 'no-project' });
  });

  it(`${P}: otevře jen úplnou cestu k .bim / .json, neexistující soubor bez create odmítne`, () => {
    const b = new Bridge();
    const d = tmp();
    for (const path of ['hala.bim', `${d}/hala.txt`, `${d}/neni.bim`]) {
      const r = b.callTool('project_open', { path });
      expect(r.isError, path).toBe(true);
      expect(json(r)['error']).toMatchObject({ code: 'file' });
    }
    writeFileSync(`${d}/jiny.bim`, 'x');
    expect(b.callTool('project_open', { path: `${d}/jiny.bim`, create: true }).isError).toBe(true);
    expect(readFileSync(`${d}/jiny.bim`, 'utf8')).toBe('x');
  });

  it(`${P}: uložený soubor je formát webu (parseProject), znovu otevřený má schodiště`, () => {
    const { b, path, storeyId } = hall();
    b.callTool('stair_create', { storeyId, footprint: STRAIGHT });
    expect(b.callTool('project_save').isError).toBeFalsy();
    const r = parseProject(readFileSync(path, 'utf8'));
    expect(r.ok && Object.keys(r.model.stairs)).toHaveLength(1);
    const again = new Bridge();
    const o = json(again.callTool('project_open', { path }));
    expect((o['summary'] as { stairs: unknown[] }).stairs).toHaveLength(1);
  });

  it(`${P}: uložit s otevřenou dávkou nejde; Uložit jako cizí soubor jen s overwrite`, () => {
    const { b, path } = hall();
    b.callTool('ai_batch', { action: 'begin' });
    expect(json(b.callTool('project_save'))['error']).toMatchObject({ code: 'batch-open' });
    b.callTool('ai_batch', { action: 'commit' });
    const other = path.replace('hala.bim', 'jiny.bim');
    writeFileSync(other, 'x');
    expect(b.callTool('project_save', { path: other }).isError).toBe(true);
    // Soubor, který není projekt (např. package.json), se nepřepíše ani s overwrite.
    expect(json(b.callTool('project_save', { path: other, overwrite: true }))['error']).toMatchObject({
      code: 'file',
    });
    expect(readFileSync(other, 'utf8')).toBe('x');
    writeFileSync(other, readFileSync(path, 'utf8'));
    expect(b.callTool('project_save', { path: other, overwrite: true }).isError).toBeFalsy();
    expect(b.openPath).toBe(other);
  });

  it(`${P}: otevření jiného souboru nezahodí neuloženou práci ani otevřenou dávku`, () => {
    const { b, path, storeyId } = hall();
    const other = path.replace('hala.bim', 'druha.bim');
    b.callTool('stair_create', { storeyId, footprint: STRAIGHT });
    const r = b.callTool('project_open', { path: other, create: true });
    expect(json(r)['error']).toMatchObject({ code: 'unsaved' });
    b.callTool('ai_batch', { action: 'begin' });
    const r2 = b.callTool('project_open', { path: other, create: true, discard: true });
    expect(json(r2)['error']).toMatchObject({ code: 'batch-open' });
    b.callTool('ai_batch', { action: 'rollback' });
    expect(b.callTool('project_open', { path: other, create: true, discard: true }).isError).toBeFalsy();
    expect(b.openPath).toBe(other);
    // Po uložení jde otevřít další soubor bez discard.
    b.callTool('project_save');
    expect(b.callTool('project_open', { path }).isError).toBeFalsy();
  });
});

describe(`${P}: odpovědi nástrojů`, () => {
  it(`${P}: drawing_render vrátí obrázek PNG a popis`, () => {
    const { b, storeyId } = hall();
    const id = (
      json(b.callTool('stair_create', { storeyId, footprint: STRAIGHT }))['created'] as string[]
    )[0];
    const r = b.callTool('drawing_render', { stairId: id, kind: 'section', width: 600 });
    const img = r.content.find((c) => c.type === 'image');
    expect(img && img.type === 'image' && img.mimeType).toBe('image/png');
    expect(img && img.type === 'image' && isPng(Buffer.from(img.data, 'base64'))).toBe(true);
    expect(json(r)).toMatchObject({ kind: 'section', width: 600 });
  });

  it(`${P}: opravy v nálezech nesou jméno nástroje MCP (tool) a jdou zavolat beze změny`, () => {
    const { b, storeyId } = hall();
    const st = [
      {
        ...STRAIGHT[0],
        left: [
          { x: 0, y: 200 },
          { x: 0, y: 5000 },
        ],
        right: [
          { x: 1000, y: 200 },
          { x: 1000, y: 5000 },
        ],
      },
    ];
    const id = (json(b.callTool('stair_create', { storeyId, footprint: st }))['created'] as string[])[0];
    const check = JSON.parse(
      (b.callTool('stair_check', { stairId: id }).content[0] as { text: string }).text,
    ) as { findings: { fixes?: { tool: string; command: string; args: Record<string, unknown> }[] }[] }[];
    const fix = check[0]?.findings
      .flatMap((f) => f.fixes ?? [])
      .find((f) => f.command === 'stair.setDivision');
    expect(fix?.tool).toBe('stair_setDivision');
    expect(b.callTool(fix?.tool ?? '', fix?.args ?? {}).isError).toBeFalsy();
  });

  it(`${P}: neznámý nástroj a chybné parametry jsou čitelná chyba`, () => {
    const { b } = hall();
    expect(json(b.callTool('wall_delete', {}))['error']).toMatchObject({ code: 'unknown-tool' });
    const r = b.callTool('stair_create', { storeyId: 1 });
    expect(json(r)['error']).toMatchObject({ code: 'invalid-params' });
  });
});
