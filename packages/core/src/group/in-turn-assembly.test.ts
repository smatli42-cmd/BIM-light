// Fronta 08-4 u sestav: příkaz změní ve dvou propojených instancích i údaje sestavy (zrcadlení na místě prohodí
// její vlastní kóty). Stejná změna projde, rozdílné přeskupení se odmítne.
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { fixture } from '../testing/fixture.ts';
import { groupAssemblies, leafMembers } from './members.ts';

const BOX = { width: 600, height: 870, depth: 560, plinth: 100 };

/** Dvě propojené instance se sestavou dvou skříní různé šířky a vlastní kótou sestavy. */
function setup() {
  const f = fixture();
  const cab = (x: number, width: number) =>
    f.run('cabinet.create', { storeyId: f.storeyId, ...BOX, width, point: { x, y: 0 } })[0] as Id;
  const [a, b] = [cab(0, 600), cab(600, 900)];
  const [asm] = f.run('assembly.create', { memberIds: [a, b], name: 'Linka' });
  const points = [
    { x: 0, y: 0 },
    { x: 600, y: 0 },
  ];
  f.run('assembly.addDim', { assemblyId: asm, view: 'plan', points, offset: -300 });
  // Stěna v zrcadlení není: mění se obsah instance, ne její umístění.
  const wall = f.line({ x: 0, y: 1500 }, { x: 3000, y: 1500 });
  const [g] = f.run('group.create', { memberIds: [wall, asm], name: 'Kuchyň' });
  const [h] = f.run('group.copy', { groupId: g, vector: { x: 0, y: 4000 }, count: 1 });
  const groups = [g, h] as Id[];
  const cabs = (i: number) => leafMembers(f.model, groups[i] as Id).filter((id) => f.model.cabinets[id]);
  const places = (i: number) =>
    cabs(i)
      .flatMap((id) => f.model.cabinets[id] ?? [])
      .map((c) => Math.round(c.position.x));
  const dims = (i: number) =>
    groupAssemblies(f.model, groups[i] as Id).map((id) =>
      f.model.furnitureAssemblies[id]?.dims?.map((d) => d.points.map((p) => Math.round(p.x))),
    );
  return { f, cabs, places, dims };
}

describe('fronta 08-4: sestavy ve dvou propojených instancích', () => {
  it('fronta 08-4: zrcadlení sestav na místě v obou instancích projde a obě zůstanou stejné', () => {
    const { f, cabs, places, dims } = setup();
    const was = [places(0), dims(0)];
    f.run('selection.transform', {
      cabinetIds: [...cabs(0), ...cabs(1)],
      mirror: { a: { x: 750, y: 0 }, b: { x: 750, y: 1000 } },
    });
    expect(places(0)).not.toEqual(was[0]);
    expect(places(1)).toEqual(places(0));
    expect(dims(1)).toEqual(dims(0));
  });
});
