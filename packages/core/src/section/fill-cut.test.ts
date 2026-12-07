// Okna a dveře v řezu (katalog okna-dveře 20, formulář okna-dveře – sloupec řez, STAV-rezy Rozhodl Code).
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawSection } from './draw.ts';
import { sectionContent } from './content.ts';

/** Stěna Zdivo 300 po ose x, okno ze šablony se středem v x = 3000 a řez napříč stěnou v x = 3000. */
function windowCut(f: Fixture, template = 'okno-1k', style = 'Projekt', x = 3000) {
  const wall = f.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
  const [opening, typeId] = f.run('window.place', { wallId: wall, template, center: { x: 3000, y: 0 } });
  const [id] = f.run('section.create', {
    start: { x, y: -2000 },
    end: { x, y: 2000 },
    styleId: f.style(style),
  });
  return { wall, opening: opening as string, typeId: typeId as string, id: id as string };
}

const prims = (f: Fixture, id: string) => drawSection(f.model, id).primitives;
const role = (ps: readonly Primitive[], r: string, el?: string) =>
  ps.filter((p) => p.source.role === r && (!el || p.source.elementId === el));
const zs = (p: Primitive) => (p.kind === 'line' ? p.points.map((q) => q.y) : []);

describe('katalog okna-dveře 20: okno a dveře v řezu', () => {
  it('katalog okna-dveře 20: střední – průřez rámu dole i nahoře perem řezu, sklo čarou, křídlo perem pohledu', () => {
    const f = fixture();
    const { opening, id } = windowCut(f);
    const ps = prims(f, id);
    const frame = role(ps, 'rám v řezu', opening);
    expect(frame.length).toBe(2);
    const pen = (p: Primitive) => (p.kind === 'line' ? p.stroke.pen : 0);
    expect(new Set(frame.map(pen)).size).toBe(1);
    const o = f.model.openings[opening];
    const bottom = Math.min(...frame.flatMap(zs));
    const top = Math.max(...frame.flatMap(zs));
    expect(bottom).toBeCloseTo(o?.sill ?? 0, 3);
    expect(top).toBeCloseTo((o?.sill ?? 0) + (o?.height ?? 0), 3);
    const glass = role(ps, 'sklo v řezu', opening);
    expect(glass.length).toBeGreaterThan(0);
    expect(glass.every((p) => p.kind === 'line' && p.points.length === 2 && !p.closed)).toBe(true);
    const sash = role(ps, 'křídlo v řezu', opening);
    expect(sash.length).toBe(2);
    expect(sash.every((p) => pen(p) < pen(frame[0] as Primitive))).toBe(true);
  });

  it('katalog okna-dveře 20: parapety v řezu – vnitřní deska a vnější plech s okapničkou', () => {
    const f = fixture();
    const { opening, id } = windowCut(f);
    const ps = prims(f, id);
    expect(role(ps, 'vnitřní parapet v řezu', opening).length).toBe(1);
    expect(role(ps, 'vnější parapet v řezu', opening).length).toBe(1);
    const drip = role(ps, 'okapnička', opening);
    expect(drip.length).toBe(1);
    const z = zs(drip[0] as Primitive);
    expect(Math.max(...z) - Math.min(...z)).toBeCloseTo(30, 6);
  });

  it('základ 5: hrubá – obdélník hloubky rámu přes výšku otvoru a osa skla, bez průřezů dílů', () => {
    const f = fixture();
    const { opening, id } = windowCut(f, 'okno-1k', 'Studie');
    const ps = prims(f, id);
    expect(role(ps, 'okno v řezu', opening).length).toBe(1);
    expect(role(ps, 'sklo v řezu', opening).length).toBe(1);
    expect(role(ps, 'rám v řezu', opening).length).toBe(0);
  });

  it('základ 5: jemná – zasklení jako balík (obrys tloušťky skla)', () => {
    const f = fixture();
    const { opening, id } = windowCut(f);
    // Místní podrobnost řezu (jako přepínač podrobnosti v okně řezu).
    const s = f.model.sections[id];
    if (!s) throw new Error('řez chybí');
    const fine = {
      ...f.model,
      sections: { ...f.model.sections, [id]: { ...s, local: { detail: 'fine' as const } } },
    };
    const glass = role(drawSection(fine, id).primitives, 'sklo v řezu', opening);
    expect(glass.length).toBeGreaterThan(0);
    expect(glass.every((p) => p.kind === 'line' && p.closed)).toBe(true);
  });

  it('katalog okna-dveře 20: dveře – dveřní křídlo perem řezu, bez parapetu', () => {
    const f = fixture();
    const { opening, id } = windowCut(f, 'dvere-1k');
    const ps = prims(f, id);
    expect(role(ps, 'dveřní křídlo v řezu', opening).length).toBe(1);
    expect(role(ps, 'vnitřní parapet v řezu', opening).length).toBe(0);
  });

  it('katalog okna-dveře 20: díly za rovinou – vzdálený bok rámu jako pohledové hrany okna', () => {
    const f = fixture();
    const { opening, id } = windowCut(f);
    const far = role(prims(f, id), 'pohledová hrana', opening);
    expect(far.length).toBeGreaterThan(0);
  });

  it('katalog okna-dveře 20: řez mimo okno ani řez podél stěny okno neřeže', () => {
    const f = fixture();
    const { opening, id } = windowCut(f, 'okno-1k', 'Projekt', 5000);
    expect(role(prims(f, id), 'rám v řezu', opening).length).toBe(0);
    const [along] = f.run('section.create', { start: { x: -500, y: 0 }, end: { x: 6500, y: 0 } });
    expect(role(prims(f, along as string), 'rám v řezu', opening).length).toBe(0);
  });

  it('katalog okna-dveře 20: section.elements vrací okno v řezu s díly', () => {
    const f = fixture();
    const { opening, id } = windowCut(f);
    const s = f.model.sections[id];
    if (!s) throw new Error('řez chybí');
    const row = sectionContent(f.model, s).fills.find((x) => x.elementId === opening);
    expect(row?.parts).toEqual(expect.arrayContaining(['frame', 'sash', 'glass', 'innerSill', 'outerSill']));
  });
});
