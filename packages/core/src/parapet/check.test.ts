import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { checkDrainage } from '../flat-roof/check.ts';
import { parapetRoof } from './recipe.ts';

const N = 'STAV-plocha-strecha P2';

const check = (f: ReturnType<typeof fixture>) => {
  const r = f.editor.query('model.check', {});
  if (!r.ok) throw new Error(r.error.message);
  return r.data as { kind: string; wallIds: string[]; message: string }[];
};

describe(`${N} 5–6: kontrola atik`, () => {
  it(`${N} 5: atika jen 100 mm nad povrchem → parapet „hydroizolace se vytahuje 150 mm“`, () => {
    const f = fixture();
    // Povrch je na +3,720 až +3,800 (rohy), atika 600 nad podlažím Střecha (+3,300) → koruna +3,900.
    parapetRoof(f, 600);
    const low = check(f).filter((i) => i.kind === 'parapet');
    expect(low.length).toBeGreaterThan(0);
    expect(
      low.some(
        (i) => i.message === 'Atika je jen 100 mm nad povrchem střechy – hydroizolace se vytahuje 150 mm',
      ),
    ).toBe(true);
    expect(check(fixture()).filter((i) => i.kind === 'parapet')).toEqual([]);
  });

  it(`${N} 5: atika 1000 nad podlažím je v pořádku, hranice je vytažení z typu`, () => {
    const f = fixture();
    const r = parapetRoof(f);
    expect(check(f).filter((i) => i.kind !== 'short')).toEqual([]);
    f.run('slabType.update', { typeId: r.typeId, upturn: 600 });
    expect(check(f).filter((i) => i.kind === 'parapet')).toHaveLength(4);
  });

  it('rozhodnutí 6 (stavy prvků), revize 12-29: bouraná střecha se na atiku ani odvodnění nekontroluje', () => {
    const f = fixture();
    const r = parapetRoof(f, 600);
    const roofs = () => [
      ...check(f).filter((i) => i.kind === 'parapet'),
      ...checkDrainage({ ...f.model, drains: {} }),
    ];
    expect(roofs().map((i) => i.kind)).toEqual(expect.arrayContaining(['parapet', 'drainCount']));
    f.run('slab.update', { slabIds: [r.slabId], status: 'demolished' });
    expect(roofs()).toEqual([]);
  });

  it(`${N} 6: pochozí střecha s atikou 500 nad povrchem → fallGuard; zábradlí 1000 po hraně ho odstraní`, () => {
    const f = fixture();
    const r = parapetRoof(f);
    f.run('slabType.update', { typeId: r.typeId, walkable: true });
    const guard = () => check(f).filter((i) => i.kind === 'fallGuard');
    expect(guard()).toHaveLength(4);
    expect(guard()[0]!.message).toMatch(
      /^Pochozí střecha: atika je jen \d+ mm nad povrchem a chybí zábradlí 1000 mm$/,
    );
    f.run('railing.create', {
      storeyId: r.roofStoreyId,
      segments: [{ kind: 'free', points: [vec(300, 300), vec(11700, 300)] }],
      height: 1000,
    });
    expect(guard()).toHaveLength(3);
  });
});

describe(`${N} 4: výkres střechy`, () => {
  it(`${N} 4: oplechování = obrys 50 mm za oběma líci atiky (položka wall.coping)`, () => {
    const f = fixture();
    const r = parapetRoof(f);
    f.run('wall.setCoping', { wallIds: r.wallIds, coping: {} });
    const viewId = Object.values(f.model.views).find((v) => v.storeyId === r.roofStoreyId)!.id;
    const ps = drawView(f.model, viewId).primitives.filter(
      (p): p is Extract<Primitive, { kind: 'line' }> => p.kind === 'line' && p.source.role === 'oplechování',
    );
    expect(ps).toHaveLength(4);
    const xs = ps.flatMap((p) => p.points.map((q) => q.x));
    const ys = ps.flatMap((p) => p.points.map((q) => q.y));
    // Vnější přesah 300 + 50 za vnitřním lícem, vnitřní 50 dovnitř.
    expect(Math.min(...xs)).toBeCloseTo(-350);
    expect(Math.max(...xs)).toBeCloseTo(12350);
    expect(Math.min(...ys)).toBeCloseTo(-350);
    expect(xs.some((x) => Math.abs(x - 50) < 1e-6)).toBe(true);
    // Rohy navazují: vnější roh je společný sousedním plechům.
    const corners = ps.filter((p) =>
      p.points.some((q) => Math.abs(q.x + 350) < 1e-6 && Math.abs(q.y + 350) < 1e-6),
    );
    expect(corners).toHaveLength(2);
  });
});
