// Překlad nad otvorem (formulář okna-dveře q.preklad, STAV-rezy Rozhodl Code okna v řezu).
import { describe, expect, it } from 'vitest';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { sectionContent } from '../section/content.ts';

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
});
