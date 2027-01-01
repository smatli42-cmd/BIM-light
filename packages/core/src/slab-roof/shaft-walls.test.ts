// Zdi kolem výřezu napojeného stropu (nález z praxe 31. 12. 2026): roh dvou zdí u nároží valby zasáhl kouskem pod
// vodorovnou část stropu a tam prorazil izolaci až pod bednění. Čísla jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Roof } from '../roof/types.ts';
import { roofSolids } from '../roof/solids.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { exactCutRows } from '../section/content.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { solidVolume } from '../testing/reveal-fixture.ts';
import { wallSolids } from '../solids-3d/index.ts';
import { fixture } from '../testing/fixture.ts';
import { roofUndersideOf, zAt } from '../wall-roof/underside.ts';

const P = 'nález z praxe 31. 12. / zeď u nároží';
/** Roh výřezu a tloušťka zdi, která kolem něj stojí pod stropem. */
const CORNER = 1560;
const THICK = 300;
const [LONG, WIDE] = [14000, 10000];
type How = 'outline' | 'opening' | 'none';

/** Valba 22° nad 14 × 10 m, strop se spodním lícem 3 000 a výřez v rohu domu se zdmi po obvodu. */
function house(how: How, corner = CORNER) {
  const f = fixture();
  const { storeyId } = f;
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId, typeId: 'roof-type-tiles-240', shape: 'hip', slope: 22, refOffset: 2409 },
    rect: { a: vec(0, 0), b: vec(LONG, WIDE) },
  });
  const base = {
    ...{ storeyId, typeId: 'slab-type-ceiling-attic', slabFunction: 'ceiling', topOffset: 3214 },
  };
  const [low, c] = [800, corner];
  const notch = [vec(c, low), vec(LONG - low, low), vec(LONG - low, WIDE - low), vec(low, WIDE - low)];
  const outline = how === 'outline' ? [...notch, vec(low, c), vec(c, c)] : undefined;
  const rect = { a: vec(low, low), b: vec(LONG - low, WIDE - low) };
  const [slabId = ''] = f.run('slab.create', { ...base, ...(outline ? { outline } : { rect }) });
  if (how !== 'none') f.run('slab.joinRoof', { slabId, roofId });
  const hole = [vec(300, 300), vec(c, 300), vec(c, c), vec(300, c)];
  if (how === 'opening') f.run('slabOpening.create', { storeyId, outline: hole, slabIds: [slabId] });
  const [o, far] = [corner + THICK, vec(corner + THICK, corner + THICK)];
  const walls = [f.line(vec(o, 300), far), f.line(far, vec(300, o))];
  f.run('wall.attachRoof', { wallIds: walls, roofId });
  return { f, roofId, walls };
}
type House = ReturnType<typeof house>;

/** Spodek střechy v bodě. */
const under = ({ f, roofId }: House, p: Vec2) => {
  const face = roofUndersideOf(f.model, roofId).find((x) => pointInPolygon(p, x.polygon));
  return face ? zAt(face, p) : NaN;
};
/** Vršek zdí v bodě řezu. */
function cutTop({ f, walls }: House, p: Vec2): number {
  const [id = ''] = f.run('section.create', { start: vec(p.x - 60, p.y), end: vec(p.x + 60, p.y) });
  const rows = exactCutRows(f.model, f.model.sections[id]!).filter((r) => walls.includes(r.elementId));
  return Math.max(...rows.flatMap((r) => r.pieces.filter((q) => q.u0 < 60 && q.u1 > 60).map((q) => q.top)));
}
/** Nejvyšší bod zdí ve 3D uvnitř rohu. */
const top3d = ({ f, walls }: House) =>
  Math.max(
    ...walls.flatMap((id) =>
      wallSolids(f.model, f.wall(id)).flatMap((s) => [
        ...s.slabs.map((b) => b.z1),
        ...(s.mesh ?? []).filter((_, i) => i % 3 === 2),
      ]),
    ),
  );
const volume = ({ f, walls }: House, of: '3d' | 'schedule') =>
  walls.reduce((sum, id) => {
    const w = f.wall(id);
    if (of === 'schedule') return sum + wallQuantities(f.model, w, 0).volume;
    return sum + wallSolids(f.model, w).reduce((a, s) => a + solidVolume(s) / 1e9, 0);
  }, 0);
/** Místa v rohu na obou stranách nároží, nad vodorovnou částí stropu. */
const SPOTS = [vec(1840, 1700), vec(1700, 1840), vec(1600, 1580), vec(1580, 1850)];

describe(P, () => {
  it.each<How>(['outline', 'opening'])('vršek zdi je pod izolací na obou rovinách, řez i 3D (%s)', (how) => {
    const [plain, own] = [house('none'), house(how)];
    for (const p of SPOTS) {
      expect(under(own, p)).toBeCloseTo(under(plain, p), 0);
      expect(cutTop(own, p)).toBeCloseTo(cutTop(plain, p), 0);
    }
    expect(top3d(own)).toBeCloseTo(top3d(plain), 0);
  });

  it.each<How>(['outline', 'opening'])('objem zdí ve 3D (IFC) i ve výkazu je jako bez stropu (%s)', (how) => {
    const [plain, own] = [house('none'), house(how)];
    for (const of of ['3d', 'schedule'] as const) expect(volume(own, of)).toBeCloseTo(volume(plain, of), 4);
  });

  it('nad stropem vedle zdi izolace střechy dál není', () => {
    const { f, roofId } = house('outline');
    const roof = f.model.elements[roofId] as Roof;
    const wool = roofSolids(f.model, roof).filter((s) => s.layer === 0);
    const inside = (p: Vec2) =>
      wool.some((s) => pointInPolygon(p, s.top) && Math.min(...s.top.map((q) => q.z)) > 3100);
    expect(inside(vec(3000, 2500))).toBe(false);
    expect(under({ f, roofId, walls: [] }, vec(2300, 2600))).toBeGreaterThan(
      under(house('none'), vec(2300, 2600)) + 100,
    );
  });

  it('příčka uprostřed stropu dojde dál až k vrstvám nad ním', () => {
    const { f, roofId } = house('outline');
    const id = f.line(vec(7000, 3000), vec(7000, 7000));
    f.run('wall.attachRoof', { wallIds: [id], roofId });
    const free = house('none');
    const p = vec(6900, 4000);
    expect(under({ f, roofId, walls: [id] }, p)).toBeGreaterThan(under(free, p) + 100);
  });
});

describe('nález z praxe 1. 1. / zeď končící na hraně stropu', () => {
  /** Valba se stropem jen v pravé části domu; zeď do něj zleva zasáhne o `over` mm. */
  function atEdge(over: number, joined: boolean) {
    const f = fixture();
    const { storeyId } = f;
    const [roofId = ''] = f.run('roof.create', {
      ...{ storeyId, typeId: 'roof-type-tiles-240', shape: 'hip', slope: 22, refOffset: 2409 },
      rect: { a: vec(0, 0), b: vec(LONG, WIDE) },
    });
    if (joined) {
      const [slabId = ''] = f.run('slab.create', {
        ...{ storeyId, typeId: 'slab-type-ceiling-attic', slabFunction: 'ceiling', topOffset: 3214 },
        rect: { a: vec(5000, 800), b: vec(LONG - 800, WIDE - 800) },
      });
      f.run('slab.joinRoof', { slabId, roofId });
    }
    const id = f.line(vec(3000, 3000), vec(5000 + over, 3000));
    f.run('wall.attachRoof', { wallIds: [id], roofId });
    return { f, roofId, walls: [id] };
  }

  it.each([0, 0.02, 1, 9, 150])('konec přes hranu o %s mm nevyskočí, řez, 3D i výkaz', (over) => {
    const [plain, own] = [atEdge(over, false), atEdge(over, true)];
    expect(top3d(own)).toBeCloseTo(top3d(plain), 0);
    for (const of of ['3d', 'schedule'] as const) expect(volume(own, of)).toBeCloseTo(volume(plain, of), 4);
    const p = vec(4990, 2900);
    expect(cutTop(own, p)).toBeCloseTo(cutTop(plain, p), 0);
  });

  it('zeď, která pod strop zasáhne víc než svou tloušťkou, jde dál až k vrstvám nad ním', () => {
    expect(top3d(atEdge(1000, true))).toBeGreaterThan(top3d(atEdge(1000, false)) + 100);
  });
});
