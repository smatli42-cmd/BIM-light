// Typ základového pasu na vzoru pro Editor typů (docs/maketa-zaklady.md, E1–E3): tři nosné zdi 300 s rohem, T stykem
// a volným koncem se postaví jednou z příkazů, typ se do kopie jen vloží. Řez, půdorys i tělesa počítá stejná funkce
// jako výkres, výkaz a 3D (footing/foundation.ts, základ 4). Souřadnice: střed rohu = počátek, z = 0 horní líc.
import type { PlanePolygon } from '../covering/polygon.ts';
import { foundation, mergedOutline, type FootingBody, type FootingSolved } from '../footing/foundation.ts';
import { hullEdgesOf } from '../footing/hull-edges.ts';
import { loftTop } from '../footing/loft.ts';
import type { FootingType } from '../footing/types.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample } from '../samples/build.ts';
import type { SampleContext } from '../samples/types.ts';
import { only } from './models.ts';
import type { TypeCut, TypeCutPart } from './types.ts';

const ID_PREFIX = 0xac;
/** Vzor: šířka nosné vrstvy, konec zdi a místo T styku od rohu, délka kolmých zdí. */
export const FOOTING_SAMPLE = { host: 300, end: 3600, tee: 2000, side: 2450, height: 1000 } as const;
/** Kde se vzorový pas řeže (mezi rohem a T stykem). */
const CUT_AT = 1000;
const HALF = FOOTING_SAMPLE.host / 2;

function build(c: SampleContext): void {
  const { end, tee, side } = FOOTING_SAMPLE;
  // Referenční čára je vnitřní líc a zeď leží vlevo od směru kreslení (vnější líc dole a vlevo).
  const walls = [
    c.line(vec(end, HALF), vec(HALF, HALF)),
    c.line(vec(HALF, HALF), vec(HALF, side)),
    c.line(vec(tee + HALF, HALF), vec(tee + HALF, side)),
  ];
  for (const wallId of walls) c.run('footing.create', { wallId });
}

let built: Model | null = null;
const scene = (): Model =>
  (built ??= buildSample(
    { key: 'type-footing', title: '', description: '', kind: 'scena', date: '', build },
    sequentialIds(ID_PREFIX),
  ));

/** Výška vzoru (mm): pevné části a zbytek aspoň 500 na celé tvárnice; typ bez zbytku přesně svou výškou. */
export function footingSampleHeight(t: FootingType): number {
  const fixed = t.parts.reduce((s, p) => s + (p.height === 'rest' ? 0 : p.height), 0);
  const rest = t.parts.find((p) => p.height === 'rest');
  if (!rest) return fixed;
  const free = Math.max(FOOTING_SAMPLE.height - fixed, 500);
  return fixed + (rest.module ? Math.max(1, Math.floor(free / rest.module)) * rest.module : free);
}

export interface FootingSample {
  readonly type: FootingType;
  /** Výška vzoru (mm). */
  readonly height: number;
  /** Pasy vzoru: hlavní (řezaný) první; u patky jediná patka (footing-pad.ts). */
  readonly strips: readonly FootingSolved[];
  readonly materials: Model['materials'];
  /** Materiály okolí: štěrk, zemina, železobeton desky a zdivo. */
  readonly around: Readonly<Record<'gravel' | 'soil' | 'slab' | 'wall', Id>>;
}

const WALLS = { gravel: 'Štěrk', soil: 'Zemina', slab: 'Železobeton', wall: 'Zdivo keramické' } as const;

/** Vzorové pasy s typem `t`. */
export function footingSample(project: Model, t: FootingType): FootingSample {
  const base = scene();
  const height = footingSampleHeight(t);
  const footings = Object.fromEntries(
    Object.values(base.footings).map((f) => [
      f.id,
      {
        ...f,
        typeId: t.id,
        top: { at: 'level' as const, offset: 0 },
        bottom: -height,
        // Kolmé zdi pokračují za okrajem obrázku – jejich konec bez přesahu.
        ...(f.id !== Object.keys(base.footings)[0] && { manual: { ends: [null, 0] as const } }),
      },
    ]),
  );
  const materials = { ...base.materials, ...project.materials };
  const model: Model = { ...base, materials, footings, footingTypes: { [t.id]: t } };
  const byName = (name: string) =>
    only(
      Object.values(base.materials).filter((x) => x.name.startsWith(name)),
      `materiál ${name}`,
    ).id;
  return {
    type: t,
    height,
    strips: foundation(model),
    materials,
    around: {
      gravel: byName(WALLS.gravel),
      soil: byName(WALLS.soil),
      slab: byName(WALLS.slab),
      wall: byName(WALLS.wall),
    },
  };
}

/** Vodorovný rozsah tvaru v rovině řezu. */
type SpanOf = (shape: readonly PlanePolygon[]) => readonly [number, number] | null;

/** Rozsah tělesa v řezu svislou rovinou x = CUT_AT (y vodorovně: vlevo ven, vpravo dovnitř). */
function spanAt(shape: readonly PlanePolygon[], x: number): readonly [number, number] | null {
  const ys = shape.flatMap((p) =>
    p.outer.flatMap((a, i) => {
      const b = p.outer[(i + 1) % p.outer.length] as Vec2;
      return a.x < x === b.x < x ? [] : [a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x)];
    }),
  );
  return ys.length ? [Math.min(...ys), Math.max(...ys)] : null;
}

/** Obrys části složený z pásů nad sebou (stupňovitá a zkosená část má dva). */
function outlineOf(list: readonly FootingBody[], span: SpanOf): Vec2[] {
  const spans = list.flatMap((b) => {
    const [s, top] = [span(b.shape), span(b.top ?? b.shape)];
    return s && top ? [{ s, top, b }] : [];
  });
  const right = spans.flatMap(({ s, top, b }) => [vec(top[1], b.z1), vec(s[1], b.z0)]);
  const left = [...spans].reverse().flatMap(({ s, top, b }) => [vec(s[0], b.z0), vec(top[0], b.z1)]);
  return [...right, ...left].reverse();
}

export function footingPartCut(
  s: FootingSolved,
  layer: number,
  span: SpanOf = (x) => spanAt(x, CUT_AT),
): TypeCutPart[] {
  const part = s.type.parts[layer];
  const bodies = s.bodies.filter((b) => b.part.id === part?.id);
  const outer = outlineOf(bodies, span);
  if (!part || !outer.length) return [];
  const [xs, ys] = [outer.map((p) => p.x), outer.map((p) => p.y)];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return [
    {
      layer,
      materialId: part.materialId,
      fn: part.formwork ? 'finish' : 'core',
      shapes: [{ outer, holes: [] }],
      band: {
        path: { kind: 'line', start: vec(x0, y0), end: vec(x1, y0) },
        sideA: 0,
        sideB: y1 - y0,
        extend: 0,
      },
    },
  ];
}

/** Příčný řez pasem po částech; `own[i].layer` = pořadí části v typu. Okolí kreslí obrázek. */
export function footingTypeCut(s: Pick<FootingSample, 'type' | 'strips' | 'materials'>): TypeCut {
  const main = only(s.strips, 'pas');
  return {
    own: s.type.parts.flatMap((_, i) => footingPartCut(main, i)),
    env: [],
    materials: s.materials,
  };
}

export interface FootingTypePlan {
  /** Sloučený obrys nejširší úrovně (základová spára nebo širší část). */
  readonly outline: readonly PlanePolygon[];
  /** Užší úrovně nad ní (bednění, horní stupeň) po částech. */
  readonly upper: readonly { readonly layer: number; readonly shapes: readonly PlanePolygon[] }[];
  /** Nároží a úžlabí zkosených boků (z dolního rohu k hornímu). */
  readonly slopes: readonly { readonly layer: number; readonly line: readonly [Vec2, Vec2] }[];
  /** Osy pasů. */
  readonly axes: readonly FootingSolved['axis'][];
}

/** Půdorys rohu, T styku a volného konce. */
export function footingTypePlan(s: Pick<FootingSample, 'type' | 'strips'>): FootingTypePlan {
  const bodies = s.strips.flatMap((x) => x.bodies);
  const layerOf = (part: FootingBody['part']) => s.type.parts.findIndex((p) => p.id === part.id);
  const levels = [...new Set(bodies.map((b) => `${b.part.id}|${b.z0}`))].map((k) =>
    bodies.filter((b) => `${b.part.id}|${b.z0}` === k),
  );
  return {
    outline: mergedOutline(bodies),
    upper: levels.flatMap((list, i) => {
      const [first] = list;
      if (!first || (i === levels.length - 1 && !first.top)) return [];
      return [
        { layer: layerOf(first.part), shapes: mergedOutline(list.map((b) => ({ shape: loftTop(b) }))) },
      ];
    }),
    slopes: [...hullEdgesOf(s.strips, false).values()]
      .flat()
      .flatMap(({ part, a, b, za, zb }) =>
        za !== zb && Math.hypot(b.x - a.x, b.y - a.y) > 1
          ? [{ layer: layerOf(part), line: [a, b] as const }]
          : [],
      ),
    axes: s.strips.map((x) => x.axis),
  };
}

export interface FootingTypeSolid {
  readonly layer: number;
  readonly formwork: boolean;
  readonly z0: number;
  readonly z1: number;
  readonly outline: readonly Vec2[];
  /** Horní obrys zkoseného tělesa se stejným pořadím vrcholů. */
  readonly top?: readonly Vec2[];
}

/** Tělesa vzoru pro 3D (hranoly a zkosené kusy po pasech a částech). */
export const footingTypeSolids = (s: Pick<FootingSample, 'type' | 'strips'>): FootingTypeSolid[] =>
  s.strips.flatMap((x) =>
    x.bodies.flatMap((b) =>
      b.shape.map((p, i) => ({
        layer: s.type.parts.findIndex((q) => q.id === b.part.id),
        formwork: !!b.part.formwork,
        ...{ z0: b.z0, z1: b.z1, outline: p.outer },
        ...(b.top?.[i] && { top: b.top[i].outer }),
      })),
    ),
  );
