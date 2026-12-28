// Nález NJ-2: sloučení stěn kreslených proti sobě nechá ukončení podhledu na líci, na kterém bylo (wall-refs.ts). Strana se
// ukládá jen u stěny, kterou podhled vidí z obou stran, třeba u příčky vybíhající do místnosti.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { fixture } from '../testing/fixture.ts';
import type { Room } from '../room/types.ts';
import { wallEdgeType, wallSides } from './walls.ts';

/** Místnost 6 × 4 m a v ní příčka ze dvou stěn na y = 2 000; druhá je při `reverse` kreslená proti první. */
function scene(reverse: boolean) {
  const f = fixture();
  const corners = [vec(0, 0), vec(6000, 0), vec(6000, 4000), vec(0, 4000)];
  corners.forEach((p, i) => f.line(p, corners[(i + 1) % 4]!));
  const a = f.line(vec(0, 2000), vec(1500, 2000)) as Id;
  const connections = [{ end: reverse ? 'end' : 'start', wallId: a, at: 'ATEND' }];
  const b = (
    reverse
      ? f.line(vec(3500, 2000), vec(1500, 2000), { side: 'right', connections })
      : f.line(vec(1500, 2000), vec(3500, 2000), { connections })
  ) as Id;
  const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(5000, 1000) }) as [Id];
  const [ceilingId] = f.run('ceiling.create', { roomId, clearHeight: 2500 }) as [Id];
  /** Úseky líců příčky u podhledu: kde leží a jaké mají ukončení. */
  const faces = () =>
    wallSides(f.model, f.model.rooms[roomId] as Room)
      .filter((w) => w.wallId === a || w.wallId === b)
      .map((w) => ({
        ...{ wallId: w.wallId, side: w.side, x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 },
        kind: wallEdgeType(f.model, f.model.ceilings[ceilingId]!, w).kind,
      }));
  return { f, a, b, ceilingId, faces };
}

describe('nález NJ-2: ukončení podhledu po sloučení stěn', () => {
  for (const reverse of [false, true])
    for (const where of ['nad příčkou', 'pod příčkou', 'na čele'] as const)
      it(`nález NJ-2: kaslík ${where} zůstane na svém líci, stěny ${reverse ? 'proti sobě' : 'stejným směrem'}`, () => {
        const t = scene(reverse);
        const here = (w: { x: number; y: number }) => {
          const place = w.x > 3400 ? 'na čele' : w.y > 2000 ? 'nad příčkou' : 'pod příčkou';
          return place === where;
        };
        const lost = t.faces().find((w) => w.wallId === t.b && here(w))!;
        const edge = { wallId: t.b, side: lost.side, edge: 'curtain' };
        t.f.run('ceiling.setWallEdge', { ceilingId: t.ceilingId, ...edge });
        t.f.run('wall.deleteNode', { wallId: t.a, end: 'end' });
        expect(t.f.model.elements[t.b]).toBeUndefined();
        const after = t.faces();
        expect(after.filter((w) => w.kind === 'curtain').map(here)).toEqual([true]);
        expect(after.filter((w) => w.kind === 'fixed').some(here)).toBe(false);
        expect(checkIntegrity(t.f.model)).toEqual([]);
      });

  it('nález NJ-2: každá stěna má kaslík na jiném líci – po sloučení ho má příčka na obou', () => {
    const t = scene(true);
    const set = (wallId: Id, above: boolean) => {
      const w = t.faces().find((x) => x.wallId === wallId && x.x < 3400 && x.y > 2000 === above)!;
      t.f.run('ceiling.setWallEdge', { ceilingId: t.ceilingId, wallId, side: w.side, edge: 'curtain' });
    };
    set(t.a, true);
    set(t.b, false);
    t.f.run('wall.deleteNode', { wallId: t.a, end: 'end' });
    const long = t.faces().filter((w) => w.x < 3400);
    expect(long.map((w) => w.kind)).toEqual(['curtain', 'curtain']);
  });
});
