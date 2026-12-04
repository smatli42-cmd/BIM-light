// Scény kola 8 oprav z revize: to, co má uživatel zkusit, funguje nad postavenou scénou.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { dimensionLine } from '../dimension/align.ts';
import { measureDimension } from '../dimension/measure.ts';
import { lostElectroNote } from '../electro/follow.ts';
import { vec } from '../geometry/index.ts';
import { lostAnnotationsNote } from '../group/follow-notes.ts';
import { leafMembers } from '../group/members.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import type { Model } from '../model/types.ts';
import { slabEdgePoints } from '../railing/path.ts';
import { allWalls } from '../wall/queries.ts';
import { buildSample } from './build.ts';
import { findSample } from './index.ts';

function open(key: string) {
  const newId = sequentialIds();
  const built = buildSample(findSample(key)!, newId);
  return new Editor(built, { registry: createCoreRegistry(), newId });
}
/** Kóty jako „hodnota@poloha čáry“ (y u vodorovné, x u svislé čáry), seřazené. */
const rows = (m: Model) =>
  Object.values(m.dimensions)
    .map((d) => {
      const l = dimensionLine(m, d);
      const at = l ? Math.round(Math.abs(l.dir.x) > 0.5 ? l.start.y : l.start.x) : 0;
      return `${Math.round(measureDimension(m, d))}@${at}`;
    })
    .sort();
const wallAt = (m: Model, x: number, y: number) =>
  allWalls(m).find((w) => {
    const [a, b] = [w.path.start, w.path.end];
    return a.y === y && b.y === y && Math.min(a.x, b.x) < x && Math.max(a.x, b.x) > x;
  });

describe('kolo 8 oprav z revize: scéna rozdeleni-steny', () => {
  it('revize 09-3: rozdělení dolní stěny – kóty měří totéž na stejném místě, značka a zásuvka jdou s pravou částí', () => {
    const e = open('rozdeleni-steny');
    const before = rows(e.model);
    const r = e.execute('wall.split', { wallId: wallAt(e.model, 4000, 0)?.id, point: vec(4000, 0) });
    expect(r).toMatchObject({ ok: true });
    expect(rows(e.model)).toEqual(before);
    const right = wallAt(e.model, 6000, 0);
    expect(Object.values(e.model.wallTags).map((t) => t.wallId)).toEqual([right?.id]);
    const hosts = Object.values(e.model.electroElements).map((el) =>
      el.host.kind === 'wall' ? el.host.wallId : '',
    );
    expect(hosts).toEqual([right?.id]);
    expect(checkIntegrity(e.model)).toEqual([]);
    // Smazání pravé části: zásuvka zanikne se stěnou a příkaz to řekne.
    const del = e.execute('selection.delete', { wallIds: [right?.id] });
    expect(del.ok && del.notes).toEqual([lostElectroNote(1)]);
    expect(checkIntegrity(e.model)).toEqual([]);
  });

  it('revize 09-3 a 08-2: rozdělení příčky ve skupině se přenese celé; smazaná značka se ohlásí', () => {
    const e = open('rozdeleni-steny');
    const [g1, g2] = Object.values(e.model.groups);
    const upper = wallAt(e.model, 2000, 7500);
    const lower = wallAt(e.model, 2000, 6000);
    const view = Object.keys(e.model.views)[0];
    e.execute('wallTag.create', { wallIds: [lower?.id], viewId: view });
    const r = e.execute('wall.split', { wallId: upper?.id, point: vec(1500, 7500) });
    expect(r.ok && r.notes).toEqual([lostAnnotationsNote(1)]);
    expect(leafMembers(e.model, g1!.id)).toHaveLength(2);
    expect(leafMembers(e.model, g2!.id)).toHaveLength(2);
    expect(allWalls(e.model)).toHaveLength(4 + 4);
    expect(checkIntegrity(e.model)).toEqual([]);
  });
});

describe('kolo 8 oprav z revize: scéna zabradli-hrana-desky', () => {
  const route = (m: Model) => {
    const s = Object.values(m.railings)[0]?.segments[0];
    const slab = s?.kind === 'slab-edge' ? m.elements[s.slabId] : undefined;
    if (s?.kind !== 'slab-edge' || slab?.category !== 'slab') return [];
    return slabEdgePoints(slab.outline, s.from, s.to).map((p) => `${Math.round(p.x)},${Math.round(p.y)}`);
  };

  it('revize 25-1: bod přidaný do hrany u domu zábradlí neposune', () => {
    const e = open('zabradli-hrana-desky');
    const free = ['0,-150', '0,-1500', '3000,-1500', '3000,-150'];
    expect(route(e.model)).toEqual(free);
    const slab = Object.values(e.model.elements).find((el) => el.category === 'slab');
    if (slab?.category !== 'slab') throw new Error('scéna nemá desku');
    // Hrana u domu vede z (3000, −150) do (0, −150): nový bod patří mezi poslední dva body obrysu.
    const outline = [...slab.outline.slice(0, -1), vec(1500, -150), ...slab.outline.slice(-1)];
    const r = e.execute('slab.setOutline', { slabId: slab.id, outline });
    expect(r).toMatchObject({ ok: true });
    expect(route(e.model)).toEqual(free);
    expect(checkIntegrity(e.model)).toEqual([]);
  });
});
