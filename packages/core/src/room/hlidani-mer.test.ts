// Míry místností, které dřív žádný test nehlídal (revize 12-29): výklenek u obou líců stěny, sloup v podlaze,
// směr šipky odkazu, místnost bez tvaru v denním osvětlení a kategorie, které zůstanou.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { roomDaylight } from './daylight.ts';
import { roomFloorShape } from './floor.ts';
import { roomGeometry } from './geometry.ts';
import { NICHE_MIN_DEPTH } from './types.ts';

/** Hloubka výklenku, který se už počítá do plochy (mm). */
const DEPTH = NICHE_MIN_DEPTH;

/** Místnost mezi čtyřmi stěnami kreslenými zadaným směrem. */
function room(turn: 1 | -1 = 1) {
  const f = fixture();
  const p = [vec(0, 0), vec(5000, 0), vec(5000, 4000), vec(0, 4000)];
  const ring = turn > 0 ? p : [...p].reverse();
  const typeId = f.type('Obvodová zateplená 465');
  const walls = ring.map((a, i) => f.line(a, ring[(i + 1) % 4]!, { typeId }));
  const [id = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(2500, 2000), name: 'Pokoj' });
  const geometry = () => roomGeometry(f.model, f.model.rooms[id]!);
  const floor = () => roomFloorShape(f.model, f.model.rooms[id]!, geometry());
  return { f, id, walls, geometry, floor };
}

describe('ČSN 73 4301 / základ 14: míry místnosti', () => {
  it.each([1, -1] as const)(
    'ČSN 73 4301: výklenek zvětší místnost jen u vnitřního líce (směr stěn %s)',
    (turn) => {
      const gain = (side: 'ref' | 'opp') => {
        const { f, walls, geometry } = room(turn);
        const before = geometry().area;
        const niche = { kind: 'niche', depth: DEPTH, side, offset: 2000, width: 1200, height: 2200, sill: 0 };
        f.run('opening.create', { wallId: walls[0], ...niche });
        return Math.round(geometry().area - before);
      };
      // Místnost leží jen u jednoho líce, výklenek z druhé strany (zvenku) ji nemění.
      expect([gain('ref'), gain('opp')].sort((a, b) => a - b)).toEqual([0, 1200 * DEPTH]);
    },
  );

  it('sloup uvnitř místnosti se od plochy podlahy odečte', () => {
    const { f, floor } = room();
    const before = floor().area;
    const c = [vec(2000, 1000), vec(2600, 1000), vec(2600, 1600), vec(2000, 1600)];
    c.forEach((a, i) => f.line(a, c[(i + 1) % 4]!, { typeId: f.type('Příčka 100') }));
    const s = floor();
    expect(s.holes).toHaveLength(1);
    const ring = s.holes[0]!;
    const hole = Math.abs(
      ring.reduce((sum, a, i) => {
        const b = ring[(i + 1) % ring.length]!;
        return sum + (a.x * b.y - b.x * a.y) / 2;
      }, 0),
    );
    expect(hole).toBeGreaterThan(300_000);
    expect(before - s.area).toBeCloseTo(hole, 0);
  });

  it('místnost, kterou stěny neuzavírají, denní osvětlení vynechá a ostatní spočítá', () => {
    const { f, id, walls } = room();
    f.run('window.place', { wallId: walls[0], template: 'okno-1k', offset: 1500 });
    expect(roomDaylight(f.model).map((x) => x.roomId)).toEqual([id]);
    f.run('wall.delete', { wallIds: [walls[2]] });
    expect(roomDaylight(f.model)).toEqual([]);
  });

  it('pokyn uživatele 2026-11-30: šipka odkazu popisky míří od razítka do místnosti', () => {
    const { f, id } = room();
    f.run('room.update', { roomId: id, stampAt: vec(9000, 2000) });
    f.run('room.setTagLeader', { roomIds: [id], endMark: 'arrow', end: vec(2500, 2000) });
    const tip = drawView(f.model, f.viewId).primitives.filter(
      (p) => p.source.elementId === id && p.source.role === 'odkaz popisky místnosti',
    );
    const pts = tip.flatMap((p) => (p.kind === 'fill' ? p.polygon : p.kind === 'line' ? p.points : []));
    // Razítko je vpravo: hrot je nejvíc vlevo a tělo šipky leží mezi ním a razítkem.
    expect(tip.length).toBeGreaterThan(1);
    expect(Math.min(...pts.map((q) => q.x))).toBeCloseTo(2500, 6);
  });

  it('nová kategorie místnosti ostatní kategorie nechá', () => {
    const { f } = room();
    const before = f.model.roomCategories;
    const [id = ''] = f.run('roomCategory.create', { name: 'Dílna', color: '#aabbcc' });
    const { [id]: made, ...rest } = f.model.roomCategories;
    expect(rest).toEqual(before);
    expect(made).toMatchObject({ name: 'Dílna', color: '#aabbcc', areaKind: 'utility' });
  });
});
