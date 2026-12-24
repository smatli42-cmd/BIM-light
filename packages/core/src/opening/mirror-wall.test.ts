// Dveře a okna v zrcadlené stěně (docs/revize/2026-12-24-data-ai.md RD-111): závěsy i strana otevírání jsou
// v zrcadle na svém místě, ať se zrcadlí stěna na místě, její kopie, nebo celá skupina.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { fixture } from '../testing/fixture.ts';
import { fillPlace, planPoint } from '../window/place.ts';

const MIRROR = { a: vec(10000, 0), b: vec(10000, 1000) };

function scene() {
  const f = fixture();
  const wallId = f.line(vec(0, 0), vec(6000, 0));
  const place = (template: string, offset: number, openSide: string) =>
    f.run('window.place', { wallId, template, offset, openSide })[0] as string;
  const ids = [place('dvere-1k', 800, 'ref'), place('okno-1k', 3000, 'opp')];
  return { f, wallId, ids };
}

/** Ostění se závěsem na vnějším a na otevíracím líci (v půdorysu). */
function hinge(m: Model, id: string, flip = (x: number) => x): string {
  const o = m.openings[id]!;
  const p = fillPlace(m, o)!;
  return [0, p.thickness]
    .map((v) => planPoint(p, o.fill!.mirror ? p.width : 0, v))
    .map((q) => `${Math.round(flip(q.x))} ${Math.round(q.y) + 0}`)
    .join(' | ');
}
const across = (x: number) => 20000 - x;
/** Otvory stěny v pořadí po stěně. */
const holesOf = (m: Model, wallId: string) =>
  Object.values(m.openings)
    .filter((o) => o.hostId === wallId)
    .sort((a, b) => a.offset - b.offset)
    .map((o) => o.id);

describe('revize 2026-12-24 RD-111: dveře a okna v zrcadlené stěně', () => {
  it('RD-111: stěna zrcadlená na místě má závěsy v zrcadle; dvojí zrcadlení vrátí původní stav', () => {
    const { f, wallId, ids } = scene();
    const want = ids.map((id) => hinge(f.model, id, across));
    const fills = JSON.stringify(ids.map((id) => f.model.openings[id]!.fill));
    f.run('selection.transform', { wallIds: [wallId], mirror: MIRROR });
    expect(ids.map((id) => hinge(f.model, id))).toEqual(want);
    f.run('selection.transform', { wallIds: [wallId], mirror: MIRROR });
    expect(JSON.stringify(ids.map((id) => f.model.openings[id]!.fill))).toBe(fills);
  });

  it.each([
    ['selection.transform', { mirror: MIRROR, copy: true }],
    ['wall.copy', { transforms: [{ kind: 'mirror', ...MIRROR }] }],
  ])('RD-111: zrcadlená kopie stěny (%s)', (name, params) => {
    const { f, wallId, ids } = scene();
    const [copy] = f.run(name, { wallIds: [wallId], ...params }) as [string];
    expect(holesOf(f.model, copy).map((id) => hinge(f.model, id))).toEqual(
      ids.map((id) => hinge(f.model, id, across)),
    );
  });

  it('RD-111: změna v propojené zrcadlené skupině nechá závěsy v zrcadle', () => {
    const { f, wallId, ids } = scene();
    const [groupId] = f.run('group.create', { memberIds: [wallId] }) as [string];
    f.run('selection.transform', { wallIds: [wallId], mirror: MIRROR, copy: true });
    const twin = Object.values(f.model.groups).find((g) => g.id !== groupId)!;
    expect(twin.placement.mirrored).toBe(true);
    f.run('opening.move', { openingIds: [ids[0]], distance: 200 });
    const [copy] = f.model.groups[twin.id]!.memberIds as [string];
    expect(holesOf(f.model, copy).map((id) => hinge(f.model, id))).toEqual(
      ids.map((id) => hinge(f.model, id, across)),
    );
  });
});
