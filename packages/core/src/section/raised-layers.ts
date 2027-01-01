// Vrstvy stěny vytažené nad její korunu (izolace a obklad čela vikýře nad zdivem s pozednicí) v pohledu: patří k obrysu
// stěny a zakryjí, co je za nimi, stejně jako ve 3D (nález z praxe 1. 1. 2027). Zdivo nad korunou není, zevnitř
// proto stěna nad ní začíná až lícem první vytažené vrstvy a na koruně je hrana.
import { rect, planePolygon, type PlanePolygon } from '../covering/polygon.ts';
import type { Model } from '../model/types.ts';
import { layerLevels, wallHeight } from '../wall-height/resolve.ts';
import type { Wall } from '../wall/types.ts';
import type { ViewMark } from '../window/view-marks.ts';
import type { ViewBand } from './band-view.ts';
import type { SectionFrame } from './frame.ts';
import { frontDepth, zoneRings, type FrontDepth } from './front.ts';

export interface RaisedLayers {
  readonly shapes: readonly PlanePolygon[];
  /** Hloubka předního líce stěny i s vytaženými vrstvami. */
  readonly front: FrontDepth;
  /** Hrany, kde líc nad korunou ustoupí. */
  readonly marks: readonly ViewMark[];
}

const TOL = 1;

/** Část výšky `z0`–`z1` nad korunou a hloubka líce vrstev, které v ní jsou. */
interface Step {
  readonly z0: number;
  readonly z1: number;
  readonly spans: readonly (readonly [number, number])[];
  readonly front: FrontDepth;
}

function stepsOf(model: Model, wall: Wall, band: ViewBand, f: SectionFrame): Step[] {
  const h = wallHeight(model, wall);
  // Pod střechou končí vrstvy na ní (wall-roof/), nad korunou nic není.
  if (h.roofTop) return [];
  const raised = band.geometry.layers.flatMap((l, i) => {
    const { top } = layerLevels(h, i, h.bands.length - 1);
    const plan = l.polygons.flatMap((p) => (p.length >= 3 ? planePolygon(p) : []));
    const rings = top > h.top + TOL ? zoneRings(f, plan).filter((r) => r.length) : [];
    return rings.length ? [{ top, rings }] : [];
  });
  const tops = [...new Set(raised.map((r) => r.top))].sort((a, b) => a - b);
  return tops.map((z1, i) => {
    const rings = raised.filter((r) => r.top >= z1).flatMap((r) => r.rings);
    const spans = rings.map((r): [number, number] => [
      Math.min(...r.map((p) => p.u)),
      Math.max(...r.map((p) => p.u)),
    ]);
    return {
      z0: tops[i - 1] ?? h.top,
      z1,
      spans: spans.filter(([a, b]) => b - a > 1e-3),
      front: frontDepth(rings),
    };
  });
}

/** Úseky, na kterých je líc `above` hlouběji než `below` (v půlce mezi zlomy). */
function setBack(below: FrontDepth, above: FrontDepth, spans: Step['spans']): [number, number][] {
  const us = [...spans.flat(), ...(below.breaks ?? []), ...(above.breaks ?? [])].sort((a, b) => a - b);
  const out: [number, number][] = [];
  us.slice(1).forEach((b, i) => {
    const a = us[i] as number;
    const d = above((a + b) / 2);
    if (b - a < TOL || !Number.isFinite(d) || d - below((a + b) / 2) <= TOL) return;
    const last = out.at(-1);
    if (last && a - last[1] < TOL) last[1] = b;
    else out.push([a, b]);
  });
  return out;
}

/** Vrstvy nad korunou stěny v pohledu; null = žádné nejsou. `band` = nejvyšší pás skladby, `base` = líc pod korunou. */
export function raisedLayers(
  model: Model,
  wall: Wall,
  band: ViewBand,
  f: SectionFrame,
  base: FrontDepth,
): RaisedLayers | null {
  const steps = stepsOf(model, wall, band, f);
  if (!steps.length) return null;
  const marks = steps.flatMap((s, i) =>
    setBack(steps[i - 1]?.front ?? base, s.front, s.spans).map(([u0, u1]): ViewMark => ({
      role: 'hrana tvaru',
      points: [
        { x: u0, y: s.z0 },
        { x: u1, y: s.z0 },
      ],
      closed: false,
      dashed: false,
    })),
  );
  const shapes = steps.flatMap((s) => s.spans.flatMap(([a, b]) => planePolygon(rect(a, s.z0, b, s.z1))));
  if (!marks.length) return { shapes, front: base, marks };
  const at = (u: number, z?: number) => {
    const s = z === undefined ? undefined : steps.find((x) => z > x.z0 + 1e-6 && z <= x.z1 + 1e-6);
    return (s?.front ?? base)(u);
  };
  const breaks = [...new Set([base, ...steps.map((s) => s.front)].flatMap((x) => x.breaks ?? []))];
  const levels = steps.map((s) => s.z0);
  return {
    shapes,
    marks,
    front: Object.assign(at, { levels, ...(breaks.length && { breaks: breaks.sort((a, b) => a - b) }) }),
  };
}
