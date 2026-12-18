// Pojezdy posuvných dveří (připomínka uživatele 2026-12-18 „dveře fungují, jenom jim chybí pojezdy“,
// STAV-nabytek-atyp „Posuvné dveře“ 9): spodní kolejnice a horní profil jako tělesa – 3D, řez, pohled podle
// podrobnosti (Studie bez nich), rozměry ze zóny kolejí.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetSolids } from './solids.ts';
import { slidingTracks } from './sliding-tracks.ts';
import type { Cabinet } from './types.ts';

const P = 'STAV-nabytek-atyp / posuvné dveře 9';

/** Šatní skříň 2000 × 2400 × 600 bez soklu, desky 18, 2 křídla na 2 kolejích. */
function scene(sliding: Record<string, unknown> = {}) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 2000, height: 2400, depth: 600, plinth: 0, shelves: 4, doors: 2 },
  });
  const cid = id as string;
  f.run('cabinet.setSliding', { cabinetId: cid, sliding });
  return { f, id: cid, c: () => f.model.cabinets[cid] as Cabinet };
}

describe(P, () => {
  it(`${P}: mezi boky – kolejnice 10 mm na dně, profil 30 mm pod stropem, šířka otvoru, hloubka zóny 70`, () => {
    const { c } = scene();
    const [bottom, top] = slidingTracks(c());
    expect(bottom).toMatchObject({ id: 'track:bottom', carrier: true });
    expect(bottom!.box).toEqual({ x: 18, y: 0, z: 18, dx: 1964, dy: 70, dz: 10 });
    expect(top).toMatchObject({ id: 'track:top', carrier: false });
    expect(top!.box).toEqual({ x: 18, y: 0, z: 2400 - 18 - 30, dx: 1964, dy: 70, dz: 30 });
  });

  it(`${P}: před korpusem, 3 koleje, nosná horní – přes celou šířku, zóna 2·5 + 3·30 = 100`, () => {
    const { c } = scene({ leaves: 3, tracks: 3, mount: 'front', carrier: 'top' });
    const [bottom, top] = slidingTracks(c());
    expect(bottom!.carrier).toBe(false);
    expect(top!.carrier).toBe(true);
    expect(bottom!.box).toEqual({ x: 0, y: 0, z: 0, dx: 2000, dy: 100, dz: 10 });
    expect(top!.box).toEqual({ x: 0, y: 0, z: 2370, dx: 2000, dy: 100, dz: 30 });
  });

  it(`${P}: 3D má obě tělesa pojezdů, bez posuvných dveří žádné`, () => {
    const { f, id, c } = scene();
    const keys = cabinetSolids(f.model, c()).map((s) => s.key);
    expect(keys).toEqual(expect.arrayContaining(['track:bottom', 'track:top']));
    f.run('cabinet.setSliding', { cabinetId: id, sliding: null });
    expect(cabinetSolids(f.model, c()).some((s) => s.key.startsWith('track:'))).toBe(false);
  });

  it(`${P}: řez napříč – profil a kolejnice v obrysu řezu (Projekt, jemná), Studie bez nich`, () => {
    const { f, id } = scene();
    // Řez čarou x = 1000 od čela (y = −500) dozadu; na výkrese u = 500 + y, výška = z.
    const [sid] = f.run('section.create', {
      start: vec(1000, -500),
      end: vec(1000, 1100),
      direction: 'left',
    });
    const s = f.model.sections[sid as string]!;
    const corners = (detail: 'coarse' | 'medium' | 'fine') => {
      const m = {
        ...f.model,
        sections: { ...f.model.sections, [s.id]: { ...s, local: { ...s.local, detail } } },
      };
      const pts = drawSection(m, s.id)
        .primitives.filter((p) => p.source.elementId === id && p.kind === 'line')
        .flatMap((p) => (p.kind === 'line' ? p.points : []));
      // Zadní spodní roh horního profilu (y 70, z 2352) a zadní horní roh spodní kolejnice (y 70, z 28).
      const has = (u: number, z: number) => pts.some((q) => Math.hypot(q.x - u, q.y - z) < 0.5);
      return [has(570, 2352), has(570, 28)];
    };
    expect(corners('fine')).toEqual([true, true]);
    expect(corners('medium')).toEqual([true, true]);
    expect(corners('coarse')).toEqual([false, false]);
  });
});
