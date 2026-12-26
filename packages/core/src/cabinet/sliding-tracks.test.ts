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

/** Šatní skříň 2000 × 2400 × 600 desky 18, 2 křídla na 2 kolejích. */
function scene(sliding: Record<string, unknown> = {}, plinth = 0) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 2000, height: 2400, depth: 600, plinth, shelves: 4, doors: 2 },
  });
  const cid = id as string;
  f.run('cabinet.setSliding', { cabinetId: cid, sliding });
  return { f, id: cid, c: () => f.model.cabinets[cid] as Cabinet };
}

describe(P, () => {
  it(`${P}: mezi boky – dolní kolejnice 49,6 × 7,5 na dně, horní profil 77,2 × 40 pod stropem, šířka otvoru`, () => {
    const { c } = scene();
    const [bottom, top] = slidingTracks(c());
    expect(bottom).toMatchObject({ id: 'track:bottom', carrier: true });
    expect(bottom!.box).toMatchObject({ x: 18, z: 18, dx: 1964, dz: 7.5 });
    expect(bottom!.box.dy).toBeCloseTo(49.6, 6);
    expect(top).toMatchObject({ id: 'track:top', carrier: false });
    expect(top!.box).toMatchObject({ x: 18, z: 2400 - 18 - 40, dx: 1964, dz: 40 });
    expect(top!.box.dy).toBeCloseTo(77.2, 6);
    // Nic z kolejnice netrčí před přední hranu boku.
    for (const t of [bottom!, top!]) expect(t.box.y).toBeGreaterThanOrEqual(0);
  });

  it(`${P}: před korpusem – pojezd na hraně stropu a vodítko pod dnem, obojí za křídly`, () => {
    const { c } = scene({ leaves: 3, system: 'front' }, 80);
    const [bottom, top] = slidingTracks(c());
    expect(bottom!.carrier).toBe(false);
    expect(top!.carrier).toBe(true);
    // Křídla 18 + 12 + 18, od korpusu 8 → líc korpusu 56; vodítko 46 × 30 visí pod dnem (z 80).
    expect(bottom!.box).toEqual({ x: 18, y: 56, z: 50, dx: 1964, dy: 46, dz: 30 });
    expect(top!.box).toMatchObject({ x: 18, z: 2400 - 59, dx: 1964, dz: 59 });
    expect(top!.box.y).toBeGreaterThanOrEqual(56);
    expect(top!.box.y + top!.box.dy).toBeCloseTo(72.5, 6);
  });

  it(`${P}: 3D má obě tělesa pojezdů, bez posuvných dveří žádné`, () => {
    const { f, id, c } = scene();
    const keys = cabinetSolids(f.model, c()).map((s) => s.key);
    for (const id of ['track:bottom', 'track:top']) expect(keys.some((k) => k.startsWith(id))).toBe(true);
    f.run('cabinet.setSliding', { cabinetId: id, sliding: null });
    expect(cabinetSolids(f.model, c()).some((s) => s.key.startsWith('track:'))).toBe(false);
  });

  it(`${P}: řez napříč – profil a kolejnice v obrysu řezu (Projekt, jemná), Studie bez nich`, () => {
    const { f, id, c } = scene();
    const [bottom, top] = slidingTracks(c());
    const back = (t: { box: { y: number; dy: number } }) => t.box.y + t.box.dy;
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
      // Zadní spodní roh horního profilu (z 2342) a zadní horní roh spodní kolejnice (z 25,5).
      const has = (u: number, z: number) => pts.some((q) => Math.hypot(q.x - u, q.y - z) < 0.5);
      return [has(500 + back(top!), 2342), has(500 + back(bottom!), 25.5)];
    };
    expect(corners('fine')).toEqual([true, true]);
    expect(corners('medium')).toEqual([true, true]);
    expect(corners('coarse')).toEqual([false, false]);
  });
});
