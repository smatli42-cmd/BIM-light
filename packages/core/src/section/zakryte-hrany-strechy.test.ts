// Chyba z praxe 2026-12-30: v příčném řezu velkým vikýřem prosvítala přes příčku hrana otvoru střechy daleko za řezem
// a přes valbu střecha vikýře, který je celý za ní. Rovina skloněná napříč pohledem se brala celá v hloubce
// svého nejbližšího bodu. Kontrola je nezávislá na výpočtu zakrývání: paprsek pohledu proti tělesům střech a stěnám.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { distToSegment } from '../geometry/inside.ts';
import type { Model } from '../model/types.ts';
import { allRoofs } from '../roof/queries.ts';
import { roofProjection } from '../roof/section.ts';
import { roofSolidsCut, solidTriangles } from '../roof/solids.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { fixture } from '../testing/fixture.ts';
import { wallGeometry } from '../wall/geometry.ts';
import type { Wall } from '../wall/types.ts';
import { drawSection } from './draw.ts';
import { effectiveFrame, toFrame, type SectionFrame } from './frame.ts';
import { ringsOf } from './pieces.ts';
import type { Section } from './types.ts';

const N = 'chyba z praxe 2026-12-30';
const CUT_Y = 8000;
const TYPE = 'roof-type-tiles-240';

interface Scene {
  readonly m: Model;
  /** Řezy a pohledy podle názvu. */
  readonly sections: Readonly<Record<string, string>>;
  readonly main: string;
  readonly west: string;
  readonly north: string;
  readonly wall: string;
}

function scene(): Scene {
  const f = fixture();
  const roof = (p: Record<string, unknown>) =>
    f.run('roof.create', { storeyId: f.storeyId, typeId: TYPE, ...p })[0] as string;
  const main = roof({ rect: { a: vec(0, 0), b: vec(19000, 28000) }, shape: 'hip', slope: 22 });
  // Vikýř přes otvor v západní rovině: okap na západě, 3°.
  const west = roof({
    outline: [vec(1500, 23000), vec(1500, 4000), vec(7500, 4000), vec(7500, 23000)],
    ...{ shape: 'shed', slope: 3, overhang: 300, refOffset: 5700 },
  });
  // Vikýř ve valbě na severu: okap na severu, celý za rovinou valby.
  const north = roof({
    outline: [vec(12000, 26500), vec(7300, 26500), vec(7300, 22500), vec(12000, 22500)],
    ...{ shape: 'shed', slope: 3, overhang: 300, refOffset: 5000 },
  });
  const wall = f.line(vec(2000, CUT_Y + 1000), vec(7000, CUT_Y + 1000), {
    height: { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value: 5000 } },
  });
  const section = (start: Vec2, end: Vec2, kind = 'section') =>
    f.run('section.create', { start, end, direction: 'left', kind })[0] as string;
  const sections = {
    'příčný řez vikýřem': section(vec(-1000, CUT_Y), vec(20000, CUT_Y)),
    'řez za příčkou': section(vec(-1000, 15000), vec(20000, 15000)),
    'pohled západní': section(vec(-3000, 30000), vec(-3000, -2000), 'elevation'),
    'pohled jižní': section(vec(-1000, -3000), vec(20000, -3000), 'elevation'),
    'pohled severní': section(vec(20000, 31000), vec(-1000, 31000), 'elevation'),
  };
  const holes = [
    [vec(1500, 4000), vec(7500, 4000), vec(7500, 23000), vec(1500, 23000)],
    [vec(7300, 22500), vec(12000, 22500), vec(12000, 26500), vec(7300, 26500)],
  ].map((outline, i): SlabOpening => ({
    ...{ id: `otvor-${i}`, ifcClass: 'IfcOpeningElement', category: 'opening', discipline: 'architecture' },
    ...{ status: 'new', variant: { kind: 'main' }, storeyId: f.storeyId, hostIds: [main], outline },
  }));
  const slabOpenings = Object.fromEntries(holes.map((o) => [o.id, o]));
  return { m: { ...f.model, slabOpenings }, sections, main, west, north, wall };
}

type Hit = { readonly id: string; readonly d: number } | null;
type Ray = (p: Vec2) => Hit;

/** Paprsek pohledu: nejbližší ploška střech a příčky v bodě výkresu; paprsek začínající v tělese = řez. */
function rays(s: Scene, sec: Section, f: SectionFrame): Ray {
  const m = s.m;
  const [foot] = wallGeometry(m, m.elements[s.wall] as Wall).outlines;
  const level = (z: number) => (foot as readonly Vec2[]).map((q) => ({ ...q, z }));
  const solids = [
    { elementId: s.wall, bottom: level(0), top: level(5000) },
    ...allRoofs(m).flatMap((x) => roofSolidsCut(m, x, undefined, false)),
  ];
  const faces = solids.flatMap((q) =>
    solidTriangles(q).flatMap((t) => {
      const [a, b, c] = t.map((v) => ({ x: toFrame(f, v).u, y: v.z, d: toFrame(f, v).d })) as [Q, Q, Q];
      const det = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
      return Math.abs(det) < 1e-3 || Math.max(a.d, b.d, c.d) < 0 ? [] : [{ q, a, b, c, det }];
    }),
  );
  return (p) => {
    let best: Hit = null;
    const seen = new Map<object, number>();
    for (const { q, a, b, c, det } of faces) {
      const v = ((p.x - a.x) * (c.y - a.y) - (c.x - a.x) * (p.y - a.y)) / det;
      const w = ((b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y)) / det;
      if (v < 0 || w < 0 || v + w > 1) continue;
      const d = a.d + v * (b.d - a.d) + w * (c.d - a.d);
      if (d <= 0) continue;
      seen.set(q, (seen.get(q) ?? 0) + 1);
      if (!best || d < best.d) best = { id: q.elementId, d };
    }
    return sec.kind === 'section' && [...seen.values()].some((n) => n % 2) ? { id: 'řez', d: 0 } : best;
  };
}
interface Q {
  x: number;
  y: number;
  d: number;
}

/** Body po 120 mm na úsečce a sousední body 4 mm na obě strany. */
function* along(a: Vec2, b: Vec2) {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  const [nx, ny] = [(-(b.y - a.y) / l) * 4, ((b.x - a.x) / l) * 4];
  for (let k = 20; k < l - 19; k += 120) {
    const p = { x: a.x + ((b.x - a.x) * k) / l, y: a.y + ((b.y - a.y) * k) / l };
    yield { p, sides: [vec(p.x + nx, p.y + ny), vec(p.x - nx, p.y - ny)] as [Vec2, Vec2] };
  }
}

function check(s: Scene, name: string) {
  const m = s.m;
  const sec = m.sections[s.sections[name] as string] as Section;
  const fr = effectiveFrame(m.sectionPresets, sec);
  const lines = drawSection(m, sec.id).primitives.flatMap((p) =>
    p.kind === 'line' && p.source.role === 'pohledová hrana'
      ? [{ id: p.source.elementId, pts: p.points }]
      : [],
  );
  const hit = rays(s, sec, fr);
  // Čára prvku, který na žádné její straně není vpředu = zakrytá (po obrysu řezu smí jít).
  const through = lines.flatMap(({ id, pts }) =>
    [...along(pts[0] as Vec2, pts[1] as Vec2)].flatMap(({ p, sides }) =>
      sides.some((q) => [id, 'řez'].includes(hit(q)?.id)) ? [] : [{ id, p }],
    ),
  );
  // Obrys roviny střechy, který je na jedné straně vpředu a za ním je kus dál něco jiného, se nakreslí.
  const near = (id: string, p: Vec2) =>
    lines.some(({ id: i, pts }) => i === id && distToSegment(p, pts[0] as Vec2, pts[1] as Vec2) < 2);
  const lost = allRoofs(m).flatMap((x) =>
    roofProjection(m, x, fr, null)
      .flatMap((pr) => ringsOf(pr.shapes))
      .flatMap((ring) => ring.flatMap((q, i) => [...along(q, ring[(i + 1) % ring.length] as Vec2)]))
      .flatMap(({ p, sides }) => {
        const [h, g] = sides.map(hit) as [Hit, Hit];
        const [own, other] = h?.id === x.id ? [h, g] : [g, h];
        if (own?.id !== x.id || other?.id === 'řez' || (other && other.d - own.d < 200)) return [];
        return near(x.id, p) ? [] : [{ id: x.id, p }];
      }),
  );
  return { through, lost, lines };
}

describe(`${N}: hrany střechy za bližší stěnou a rovinou nejsou vidět`, () => {
  const s = scene();
  it.each(Object.keys(s.sections))(`${N} / %s: zakryté hrany se nekreslí, viditelné nechybí`, (name) => {
    const r = check(s, name);
    const names = new Map([
      [s.main, 'hlavní'],
      [s.west, 'západní vikýř'],
      [s.north, 'severní vikýř'],
      [s.wall, 'příčka'],
    ]);
    const say = (xs: { id?: string | undefined; p: Vec2 }[]) =>
      xs.map(({ id, p }) => `${names.get(id ?? '')} ${Math.round(p.x)},${Math.round(p.y)}`);
    expect({ through: say(r.through), lost: say(r.lost) }).toEqual({ through: [], lost: [] });
  });
});
