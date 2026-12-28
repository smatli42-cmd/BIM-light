// Výška podhledu podle skutečné konstrukce nad místem (nález ze skutečného projektu 28. 12. 2026): podlaží má 3 000, ale
// pod pultovým vikýřem je střecha výš. Rozměry jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { roomSurfaces } from '../covering/surfaces.ts';
import { fixturePlace, fixtures } from '../ceiling-fixture/index.ts';
import { vec } from '../geometry/index.ts';
import { ceilingSolids3d, shownCeilingBodies } from '../solids-3d/index.ts';
import { sectionContent } from '../section/content.ts';
import { drawSection } from '../section/draw.ts';
import { roomGeometry } from '../room/geometry.ts';
import { ceilingIssues } from './check.ts';
import { ceilingEdges } from './edges.ts';
import { hangLevel } from './hang.ts';
import { box, flat } from './testing.ts';
import { underDormer } from './testing-dormer.ts';
import { roomHeights } from './zones.ts';

const P = 'navrh-podhledy P1 / výška podle konstrukce';

describe.each([
  ['vázaný vikýř', false],
  ['odpojený vikýř', true],
])(`${P}: %s`, (_name, detached) => {
  // Vnitřek vikýře: od líce čela, střecha je tu 3 290 až 3 400 nad podlahou.
  const inside = box(5000, 500, 9000, 2000);

  it(`${P}: světlá výška 3 020 pod vikýřem projde, i když má podlaží 3 000, a nic se nehlásí`, () => {
    const t = underDormer(detached);
    const id = t.add(inside, { clearHeight: 3020 });
    const s = t.solved(id);
    expect(s.bottom - s.floor).toBe(3020);
    expect(s.regions).toHaveLength(1);
    expect(ceilingIssues(t.f.model, s).filter((i) => i.kind === 'lower' || i.kind === 'noShape')).toEqual([]);
    expect(() => t.f.run('ceiling.update', { ceilingIds: [id], clearHeight: 3600 })).toThrow('Hodnota jde');
  });

  it(`${P}: závěsy a volná čela dojdou ke střeše vikýře`, () => {
    const t = underDormer(detached);
    const s = t.solved(t.add(inside, { clearHeight: 3020 }));
    const at = hangLevel(t.f.model, s, vec(7000, 1000)) - s.floor;
    expect(at).toBeGreaterThan(3290);
    expect(at).toBeLessThan(3400);
    const free = ceilingEdges(t.f.model, s);
    expect(free.length).toBeGreaterThan(0);
    for (const e of free) expect(e.top - s.floor).toBeGreaterThan(3280);
  });

  it(`${P}: kde je střecha níž, příkaz projde, řekne kde a výška zůstane`, () => {
    const t = underDormer(detached);
    const r = t.f.editor.execute('ceiling.create', {
      ...{ storeyId: t.f.storeyId, points: box(3000, 500, 9000, 2000), clearHeight: 3020 },
    });
    if (!r.ok) throw new Error(r.error.message);
    const s = t.solved(r.created[0] as string);
    expect(s.bottom - s.floor).toBe(3020);
    const [issue] = ceilingIssues(t.f.model, s).filter((i) => i.kind === 'lower');
    expect(issue?.message).toMatch(/^Nad 2,25 m² podhledu vlevo v půdorysu je střecha níž/);
    expect(issue?.at?.x).toBeLessThan(4600);
    expect(r.notes).toContain(issue?.message);
  });

  it(`${P}: řez i 3D mají podhled ve 3 020 a závěs v řezu končí na střeše vikýře`, () => {
    const t = underDormer(detached);
    const id = t.add(inside, { clearHeight: 3020 });
    const [sid = ''] = t.f.run('section.create', { start: vec(7000, -2000), end: vec(7000, 12000) });
    t.f.run('section.update', { sectionId: sid, styleId: t.f.style('Projekt') });
    const row = sectionContent(t.f.model, t.f.model.sections[sid]!).cut.find((c) => c.elementId === id);
    expect(row).toMatchObject({ category: 'ceiling', bottom: 3020 });
    const rods = drawSection(t.f.model, sid).primitives.flatMap((p) =>
      p.source?.elementId === id && p.source.role === 'závěs podhledu' && p.kind === 'line' ? [p.points] : [],
    );
    expect(rods.length).toBeGreaterThan(0);
    for (const r of rods) expect(Math.max(...r.map((q) => q.y))).toBeGreaterThan(3280);
    const bodies = shownCeilingBodies(t.f.model, t.f.model.views[t.f.viewId]!);
    const solids = bodies.flatMap((x) => ceilingSolids3d(t.f.model, x));
    expect(Math.min(...solids.flatMap((x) => x.slabs.map((q) => q.z0)))).toBe(3020);
  });

  it(`${P}: zařízení drží na podhledu ve 3 020 a místnost má tutéž světlou výšku`, () => {
    const t = underDormer(detached);
    const [roomId = ''] = t.f.run('room.create', { storeyId: t.f.storeyId, point: vec(7000, 4000) });
    t.add(inside, { clearHeight: 3020 });
    t.f.run('ceiling.addFixture', { storeyId: t.f.storeyId, kind: 'spot', point: vec(7000, 1000) });
    const [x] = fixtures(t.f.model);
    expect(x && fixturePlace(t.f.model, x).level).toBe(3020);
    const room = t.f.model.rooms[roomId]!;
    const zone = roomHeights(t.f.model, room).zones.find((z) => z.ceilingId);
    expect(zone?.height).toBe(3020);
    const flats = roomSurfaces(t.f.model, room).filter((q) => q.place === 'ceiling');
    expect(flats.some((q) => q.frame.kind === 'plane' && q.frame.origin.z === 3020)).toBe(true);
    expect(roomGeometry(t.f.model, room).structureHeight).toBeGreaterThan(3290);
  });
});

describe(`${P}: stropní deska`, () => {
  it(`${P}: pod deskou platí dál její spodní líc, podlaží na tom nic nemění`, () => {
    const t = flat();
    expect(() => t.add({ clearHeight: 2771 })).toThrow('do 2 770 mm');
    t.add({ clearHeight: 2770 });
  });

  it(`${P}: deska jen nad částí a níž se ohlásí, pod ní podhled není a světlá výška jde k ní`, () => {
    const t = flat(false);
    const type = Object.values(t.f.model.slabTypes).find((x) => x.loadBearing)?.id;
    const { storeyId } = t.f;
    const outline = box(-300, -300, 1800, 5300);
    t.f.run('slab.create', { storeyId, typeId: type, outline, topOffset: 2600 });
    const id = t.add({ clearHeight: 2700 });
    const s = t.ceiling(id);
    const [issue] = ceilingIssues(t.f.model, s).filter((i) => i.kind === 'lower');
    expect(issue?.message).toMatch(/^Nad 9,00 m² podhledu vlevo v půdorysu je stropní deska níž/);
    const zones = roomHeights(t.f.model, t.room()).zones;
    expect(zones.map((z) => z.ceilingId)).toEqual([null, id]);
    expect(zones[0]?.height).toBeLessThan(2600);
    expect(zones[1]?.height).toBe(2700);
  });
});
