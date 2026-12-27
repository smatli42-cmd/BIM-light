// Tvary hran v kresbě (návrh podhledů P4): půdorys, řez a 3D z týchž těles; ostrůvek podle náčrtu uživatele.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { drawSection } from '../section/draw.ts';
import { sectionShapes } from '../section/pick.ts';
import type { Section } from '../section/types.ts';
import { ceilingSolids3d, shownCeilingBodies } from '../solids-3d/ceiling-solids.ts';
import type { View } from '../view/types.ts';
import { drawCeilings } from './draw-view.ts';
import { boxOf } from './level-box.ts';
import { box, flat } from './testing.ts';

const P = 'navrh-podhledy P4';

function island(edge = 'led') {
  const t = flat();
  const ceilingId = t.add({ clearHeight: 2700 });
  const [id] = t.f.run('ceiling.addLevel', {
    ...{ ceilingId, kind: 'island', points: box(3000, 1900, 4200, 3100), radius: 250, clearHeight: 2400 },
  }) as [Id];
  t.f.run('ceiling.setEdge', { ceilingId, a: id, b: 'base', edge });
  const [sid = ''] = t.f.run('section.create', { start: vec(3600, -800), end: vec(3600, 5800), scale: 20 });
  t.f.run('section.update', { sectionId: sid, styleId: t.f.style('Projekt') });
  const cut = () =>
    sectionShapes(t.f.model, t.f.model.sections[sid] as Section)
      .filter((x) => x.id === ceilingId && x.depth === -1)
      .flatMap((x) => x.shapes.map((q) => boxOf(q.outer)));
  const view = Object.values(t.f.model.views)[0] as View;
  return { ...t, ceilingId, id, sid, cut, view };
}

const round = (b: ReturnType<typeof boxOf>) => [b.x0, b.y0, b.x1, b.y1].map((v) => Math.round(v * 10) / 10);

describe(`${P}: kresba`, () => {
  it(`${P}: půdorys má obrys, krček a LED pásek jako tři souběžné uzavřené čáry`, () => {
    const t = island();
    const lines = drawCeilings(t.f.model, t.view).flatMap((p) => (p.kind === 'line' ? [p] : []));
    const sizes = Object.fromEntries(
      lines.map((l) => {
        const b = boxOf(l.points);
        return [l.source?.role, [l.closed, Math.round(b.x1 - b.x0)]];
      }),
    );
    expect(sizes).toEqual({
      'okraj podhledu': [true, 1200],
      'rub kaslíku podhledu': [true, 1000],
      'LED pásek podhledu': [true, 1200 - 2 * (12.5 + 8.5)],
    });
    expect(lines).toHaveLength(3);
    const led = lines.find((l) => l.source?.role === 'LED pásek podhledu');
    expect(led?.stroke.lineType).not.toBe('solid');
    expect(led?.stroke.color).not.toBe(lines[0]?.stroke.color);
  });

  it(`${P}: řez má širší spodní desku, lem na obou koncích a užší krček až k podhledu`, () => {
    const boxes = island().cut().map(round);
    // Osa řezu běží od y = −800, ostrůvek je mezi y 1 900 a 3 100.
    expect(boxes).toContainEqual([2700, 2400, 3900, 2412.5]);
    const upright = boxes.filter((b) => (b[2] as number) - (b[0] as number) < 13);
    expect(upright.filter((b) => b[3] === 2430)).toHaveLength(2);
    const neck = upright.filter((b) => b[3] === 2712.5).map((b) => b[0]);
    expect(neck).toEqual([2800, 3787.5]);
  });

  it(`${P}: LED pásek je v řezu plný průřez, záclonový kaslík ukáže kolejnice`, () => {
    const t = island();
    t.f.run('ceiling.setWallEdge', { ceilingId: t.ceilingId, edge: 'curtain' });
    const roles = drawSection(t.f.model, t.sid).primitives.map((p) => `${p.kind} ${p.source?.role}`);
    expect(roles.filter((r) => r === 'fill LED pásek')).toHaveLength(2);
    expect(roles.filter((r) => r === 'line profil hrany podhledu').length).toBeGreaterThanOrEqual(4);
  });

  it(`${P}: šikmé čelo je v řezu šikmé, ve 3D síť`, () => {
    const t = island('sloped');
    const slope = t.cut().filter((b) => b.y1 - b.y0 > 200);
    expect(slope).toHaveLength(2);
    for (const b of slope) expect(b.x1 - b.x0).toBeGreaterThan(280);
    const bodies = shownCeilingBodies(t.f.model, t.view).flatMap((x) => ceilingSolids3d(t.f.model, x));
    expect(bodies.some((x) => x.mesh?.length)).toBe(true);
    expect(bodies.every((x) => x.mesh?.every(Number.isFinite) ?? true)).toBe(true);
  });
});
