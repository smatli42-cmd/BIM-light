// Překlad nad otvorem (formulář okna-dveře q.preklad, STAV-rezy Rozhodl Code okna v řezu).
import { describe, expect, it } from 'vitest';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { sectionContent } from '../section/content.ts';
import { wallCut } from '../section/cut.ts';
import { sectionFrame } from '../section/frame.ts';
import { wallSection } from '../wall/queries.ts';
import { lintelBlocks } from './lintel.ts';

function setup(f: Fixture) {
  const wall = f.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
  const [opening, typeId] = f.run('window.place', {
    wallId: wall,
    template: 'okno-1k',
    center: { x: 3000, y: 0 },
  });
  const [id] = f.run('section.create', { start: { x: 3000, y: -2000 }, end: { x: 3000, y: 2000 } });
  return { wall, opening: opening as string, typeId: typeId as string, id: id as string };
}

const rc = (f: Fixture) => Object.values(f.model.materials).find((m) => m.name === 'Železobeton')?.id;

function lintelPiece(f: Fixture, id: string, wall: string, materialId: string | undefined) {
  const s = f.model.sections[id];
  if (!s) throw new Error('řez chybí');
  const row = sectionContent(f.model, s).cut.find((c) => c.elementId === wall);
  return row?.pieces.find((p) => p.materialId === materialId);
}

describe('formulář okna-dveře q.preklad: překlad jako data typu', () => {
  it('q.preklad: nový typ ze šablony má překlad 250 mm, v řezu kus Železobetonu nad nadpražím', () => {
    const f = fixture();
    const { wall, opening, typeId, id } = setup(f);
    expect(f.model.windowTypes[typeId]?.lintel).toMatchObject({ on: true, height: 250, bearing: 150 });
    const o = f.model.openings[opening];
    const head = (o?.sill ?? 0) + (o?.height ?? 0);
    const piece = lintelPiece(f, id, wall, rc(f));
    expect(piece?.bottom).toBe(Math.round(head));
    expect(piece?.top).toBe(Math.round(head + 250));
  });

  it('q.preklad: windowType.update vypne / změní překlad; vypnutý = jen zdivo', () => {
    const f = fixture();
    const { wall, typeId, id } = setup(f);
    f.run('windowType.update', { typeId, lintel: { height: 300 } });
    const p300 = lintelPiece(f, id, wall, rc(f));
    expect((p300?.top ?? 0) - (p300?.bottom ?? 0)).toBe(300);
    f.run('windowType.update', { typeId, lintel: { on: false } });
    expect(lintelPiece(f, id, wall, rc(f))).toBeUndefined();
  });

  it('q.preklad: materiál překladu jde změnit, neexistující se odmítne, kontrola celistvosti ho zná', () => {
    const f = fixture();
    const { wall, typeId, id } = setup(f);
    const other = Object.values(f.model.materials).find((m) => m.name === 'Beton prostý')?.id ?? '';
    f.run('windowType.update', { typeId, lintel: { materialId: other } });
    expect(lintelPiece(f, id, wall, other)).toBeDefined();
    expect(() => f.run('windowType.update', { typeId, lintel: { materialId: 'nic' } })).toThrow();
    const t = f.model.windowTypes[typeId];
    if (!t?.lintel) throw new Error('typ chybí');
    const broken = {
      ...f.model,
      windowTypes: { ...f.model.windowTypes, [typeId]: { ...t, lintel: { ...t.lintel, materialId: 'nic' } } },
    };
    expect(checkIntegrity(broken).some((x) => x.field === 'lintel.materialId')).toBe(true);
  });

  it('q.preklad: typ bez údaje o překladu (starší projekt) překlad nemá', () => {
    const f = fixture();
    const { wall, typeId, id } = setup(f);
    const { lintel: _l, ...rest } = f.model.windowTypes[typeId] ?? ({} as never);
    const old = { ...f.model, windowTypes: { ...f.model.windowTypes, [typeId]: rest } };
    const s = old.sections[id];
    if (!s) throw new Error('řez chybí');
    const row = sectionContent(old, s).cut.find((c) => c.elementId === wall);
    expect(row?.materialIds).not.toContain(rc(f));
  });

  it('q.preklad + Rozhodl Code 37: zalomené ostění nahoře vyřízne ozub i z překladu (řez), překlad nad ním zůstane', () => {
    const f = fixture();
    const { wall, typeId } = setup(f);
    const frame = sectionFrame({
      points: [
        { x: 3000, y: -3000 },
        { x: 3000, y: 3000 },
      ],
      direction: 'left',
      depth: null,
    });
    const a2 = (r: readonly { x: number; y: number }[]) =>
      Math.abs(
        r.reduce((acc, q, i) => acc + q.x * r[(i + 1) % r.length]!.y - r[(i + 1) % r.length]!.x * q.y, 0),
      ) / 2;
    const area = () =>
      wallCut(f.model, f.wall(wall), frame, null)
        .filter((x) => x.materialId === rc(f))
        .flatMap((x) => x.shapes)
        .reduce((acc, sh) => acc + a2(sh.outer) - sh.holes.reduce((h, x) => h + a2(x), 0), 0);
    const a0 = area();
    f.run('windowType.update', { typeId, reveals: { interior: { kind: 'rebate', width: 50 } } });
    const a1 = area();
    expect(a0).toBeGreaterThan(0);
    expect(a1).toBeGreaterThan(0);
    expect(a1).toBeLessThan(a0 - 1000);
  });

  it('q.preklad (revize 30. 12. 2026): délka = otvor + uložení na obě strany, tloušťka = nosné jádro stěny', () => {
    const f = fixture();
    const typeId = f.type('Obvodová zateplená 465');
    const wall = f.line({ x: 2000, y: 1000 }, { x: 8000, y: 1000 }, { typeId });
    const [opening = '', windowType = ''] = f.run('window.place', {
      ...{ wallId: wall, template: 'okno-1k', center: { x: 5000, y: 1000 } },
    });
    f.run('windowType.update', { typeId: windowType, lintel: { bearing: 200 } });
    const { width } = f.model.openings[opening]!;
    const [block, ...rest] = lintelBlocks(f.model, f.wall(wall));
    expect(rest).toEqual([]);
    const span = (k: 'x' | 'y') => {
      const v = block!.footprint.map((p) => p[k]);
      return [Math.min(...v), Math.max(...v)];
    };
    expect(span('x')).toEqual([5000 - width / 2 - 200, 5000 + width / 2 + 200]);
    const core = wallSection(f.model, f.wall(wall)).layers.filter((l) => l.layer.function === 'core');
    const ys = core.flatMap((l) => [1000 + l.from, 1000 + l.to]);
    expect(core.length).toBeGreaterThan(0);
    expect(span('y')).toEqual([Math.min(...ys), Math.max(...ys)]);
  });
});
