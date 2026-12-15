// Profil jako dokument společné plochy 2D tvarů (atyp A3a, navrh-atyp-nabytek-2 3.2): kruhy obrysu (obrys,
// otvory), celková šířka a výška a řídicí kóty profilu, bod vložení. Kreslený profil se kreslí řetězovou
// čarou, obdélníkem a kružnicí (uzavřený tvar = obrys nebo otvor); parametrický jen ukazuje tvar a jeho
// celkové kóty mění rozměry b / h / d. Vše přes příkazy profile.* – jeden krok Zpět.
import {
  contourBox,
  contourRings,
  profileContour,
  profileOrigin,
  profileDimValue,
  ringFromDraft,
  ringPath,
  vertexAt,
  type ProfileDef,
  type Vec2,
} from '@bim-light/core';
import type { ShapeDim, ShapeDoc } from '../../interaction/shape-surface/types.ts';
import type { Session } from '../../session/session.ts';

/** Odstup celkových kót od obrysu (mm plochy). */
const GAP = 12;

function overallDims(p: ProfileDef): ShapeDim[] {
  const b = contourBox(profileContour(p));
  if (b.x1 - b.x0 < 0.01 && b.y1 - b.y0 < 0.01) return [];
  const width = { id: 'width', a: { x: b.x0, y: b.y0 }, b: { x: b.x1, y: b.y0 }, dir: 'x' as const };
  const height = { id: 'height', a: { x: b.x0, y: b.y0 }, b: { x: b.x0, y: b.y1 }, dir: 'y' as const };
  return [
    { ...width, at: b.y0 - GAP, value: b.x1 - b.x0, overall: true },
    { ...height, at: b.x0 - GAP, value: b.y1 - b.y0, overall: true },
  ];
}

function storedDims(p: ProfileDef): ShapeDim[] {
  const c = profileContour(p);
  return (p.dims ?? []).flatMap((d) => {
    const a = vertexAt(c, d.a.ring, d.a.index);
    const b = vertexAt(c, d.b.ring, d.b.index);
    const value = profileDimValue(c, d);
    if (!a || !b || value === null) return [];
    return [{ id: d.id, a, b, dir: d.dir, at: (d.dir === 'x' ? a.y : a.x) + d.offset, value }];
  });
}

/** Celkový rozměr parametrického profilu → jeho parametr (šířka b nebo průměr d, výška h). */
function paramDims(p: ProfileDef, id: string, value: number): Record<string, number> {
  const dims = p.shape.kind === 'param' ? p.shape.dims : {};
  if ('d' in dims) return { d: value };
  return id === 'width' ? { b: value } : { h: value };
}

export function profileDoc(s: Session, p: ProfileDef): ShapeDoc {
  const drawn = p.shape.kind === 'drawn';
  const c = profileContour(p);
  const rings = c.points.length >= 2 ? contourRings(c) : [];
  const profileId = p.id;
  const b = contourBox(c);
  const empty = rings.length === 0;
  return {
    tools: drawn ? ['select', 'polyline', 'rect', 'circle', 'dim', 'origin'] : ['select', 'origin'],
    items: () => rings.map((r, i) => ({ path: ringPath(r), role: i ? 'hole' : 'outline' })),
    underlay: () => [],
    frame: () =>
      empty
        ? { x0: -50, y0: -50, x1: 50, y1: 50 }
        : { x0: b.x0 - 25, y0: b.y0 - 25, x1: b.x1 + 10, y1: b.y1 + 10 },
    commit: (shape) => {
      const ring = ringFromDraft(shape);
      if (!ring)
        return s.toast('Profil je uzavřený tvar – klikni do prvního bodu, nebo kresli obdélník / kružnici');
      s.run('profile.addRing', { profileId, ring: { points: ring.points, bulges: ring.bulges } });
    },
    remove: (ring) => drawn && s.run('profile.removeRing', { profileId, ring }),
    ...(drawn && {
      setVertex: (v, at: Vec2) =>
        s.run('profile.setVertex', { profileId, ring: v.item, index: v.index, point: at }),
      addDim: (a, bb, dir, offset) =>
        s.run('profile.addDim', {
          profileId,
          a: { ring: a.item, index: a.index },
          b: { ring: bb.item, index: bb.index },
          dir,
          offset,
        }),
      deleteDim: (dimId) => s.run('profile.deleteDim', { profileId, dimId }),
    }),
    dims: () => [...overallDims(p), ...storedDims(p)],
    setDim: (dimId, value) =>
      drawn || (dimId !== 'width' && dimId !== 'height')
        ? s.run('profile.setDimValue', { profileId, dimId, value })
        : s.run('profile.update', { profileId, dims: paramDims(p, dimId, value) }),
    origin: () => (empty ? null : profileOrigin(p)),
    setOrigin: (at) => s.run('profile.update', { profileId, origin: at }),
  };
}
