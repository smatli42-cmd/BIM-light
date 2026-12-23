// Souhra funkcí zapnutých 23. 12. 2026: čalouněný nábytek na 3D pohledu na výkrese a v PDF; typ trámu změněný
// příkazem Editoru typů se projeví v řezu na výkrese i v PDF. Každá větev zkoušela jen svou část.
import {
  composeSheet,
  createCoreRegistry,
  createGlobalId,
  Editor,
  type Id,
  type Model,
  type RawPath,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { readLayers, readPage } from '../pdf/read.ts';
import { exported, sampleModel } from './read-back.ts';

function open(key: string) {
  const ed = new Editor(sampleModel(key), { registry: createCoreRegistry(), newId: createGlobalId });
  const run = (name: string, params: object): Id => {
    const r = ed.execute(name, params);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created[0] ?? '';
  };
  return { ed, run };
}

const contentOf = (m: Model, sheetId: Id) => composeSheet(m, sheetId)!.drawings[0]!.content!.primitives;

async function pathsOf(m: Model, sheetId: Id) {
  const { doc, result } = await exported(m, { sheetIds: [sheetId] });
  return { result, paths: (await readPage(doc, 1, await readLayers(doc))).paths };
}

/** Šířka a výška cesty v mm papíru. */
function sizeOf(p: RawPath) {
  const pts = p.subpaths.flat().flatMap((s) => [s.a, s.b]);
  const span = (v: number[]) => Math.max(...v) - Math.min(...v);
  return { w: span(pts.map((q) => q.x)), h: span(pts.map((q) => q.y)) };
}

describe('souhra 3D na výkrese, export PDF a čalounění', () => {
  it('STAV-calouneni 5 + 3D pohled na výkrese + export PDF: prošití a potah jsou v kresbě i v PDF, vrstva Nábytek', async () => {
    const { ed, run } = open('calouneni');
    const camera = { direction: 'south-east', projection: 'axonometric' };
    const view = run('view3d.create', { name: 'Čalounění', camera });
    const sheetId = run('sheet.create', { name: '3D čalounění', format: { key: 'A2', landscape: true } });
    run('sheet.place', { sheetId, source: { kind: 'view3d', id: view }, at: { x: 290, y: 210 } });
    const chair = Object.values(ed.model.cabinets).find((c) => c.mark === 'L1')!;
    const own = (m: Model) =>
      contentOf(m, sheetId).filter((p) => p.kind === 'line' && p.source.elementId === chair.id).length;
    const furniture = (paths: readonly RawPath[]) =>
      paths.filter((p) => p.paint === 'stroke' && p.layer === 'Nábytek').length;
    const soft = { lines: own(ed.model), ...(await pathsOf(ed.model, sheetId)) };
    expect(soft.result.notes).toEqual([]);
    run('cabinet.removeFitting', {
      cabinetId: chair.id,
      fittingIds: (chair.fittings ?? []).map((f) => f.id),
    });
    const bare = { lines: own(ed.model), ...(await pathsOf(ed.model, sheetId)) };
    // Bez čalounění zbudou jen desky; o kolik čar je méně v kresbě, o tolik je méně i v PDF.
    expect(soft.lines).toBeGreaterThan(5 * bare.lines);
    expect(furniture(soft.paths) - furniture(bare.paths)).toBe(soft.lines - bare.lines);
  });
});

describe('souhra Editoru typů trámů, řezu a exportu PDF', () => {
  it('editor-typu-tramy + export PDF: výška průřezu změněná v typu je v řezu na výkrese i v PDF', async () => {
    const { ed, run } = open('editor-typu-tramy');
    const t8 = Object.values(ed.model.beamTypes).find((t) => t.mark === 'T8')!;
    const cut = { start: { x: 12000, y: 2000 }, end: { x: 16700, y: 2000 }, direction: 'left', scale: 25 };
    const sectionId = run('section.create', cut);
    const sheetId = run('sheet.create', { name: 'Řez trámy', format: { key: 'A2', landscape: true } });
    run('sheet.place', { sheetId, source: { kind: 'section', id: sectionId }, at: { x: 290, y: 210 } });
    /** Řezů trámem s výškou `h` v PDF (obrys v mm papíru). */
    const cuts = async (h: number) =>
      (await pathsOf(ed.model, sheetId)).paths.filter((p) => {
        const s = sizeOf(p);
        return p.paint === 'stroke' && Math.abs(s.w - t8.width / 25) < 0.01 && Math.abs(s.h - h / 25) < 0.01;
      }).length;
    const [old, next] = [t8.height, t8.height + 80];
    expect(await cuts(old)).toBeGreaterThanOrEqual(5);
    expect(await cuts(next)).toBe(0);
    run('beamType.update', { typeId: t8.id, height: next });
    expect(await cuts(old)).toBe(0);
    expect(await cuts(next)).toBeGreaterThanOrEqual(5);
  });
});
