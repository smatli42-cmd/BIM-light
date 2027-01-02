// Na co jde výšková kóta v řezu přichytit (Revit Spot Elevation, Archicad Level Dimension): úrovně podlaží
// (přes celý výkres), horní / spodní hrana stěn a desek v rozsahu, kde je prvek v řezu nebo za ním vidět,
// a hranice vrstev skladby desek a řezaných střech (targets-layers.ts).
// Kóta pak odkazuje na hranu prvku, ne na souřadnici (asociativita).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { sectionContent } from '../section/content.ts';
import type { LevelRef } from './types.ts';
import { levelZ } from './value.ts';
import { sectionOpenings } from './opening.ts';
import { cutLayerZ } from './layers.ts';
import { seenRoofTargets } from './roof-seen.ts';
import { layerTargets, targetZ } from './targets-layers.ts';
import { draftDimPoints } from '../drafting/dim-points.ts';
import type { Section } from '../section/types.ts';
import { groundLines, groundZ } from '../terrain/drawing/ground-z.ts';
import { terrainLook } from '../terrain/drawing/look.ts';
import { sectionTerrainMarks } from './terrain-section.ts';
import { furnitureSpans } from '../piece-drawing/spans.ts';
import { sectionRefShown } from '../view/ref-shown.ts';
import { boardTargets } from '../cabinet/board-refs.ts';

export interface LevelTarget {
  readonly ref: LevelRef;
  readonly z: number;
  /** Rozsah po výkrese, kde hrana leží (u úrovně podlaží neomezený). */
  readonly u0: number;
  readonly u1: number;
  /** Výška v místě u u šikmé střechy (hranice vrstev); chybí = vodorovná hrana ve výšce z. */
  readonly zAt?: (u: number) => number | null;
  /** Cíl za přepínačem koty-v-rezu: střecha za řezem, hřeben, dno kaslíku. */
  readonly fresh?: true;
}

/** Body 2D kresby řezu (konce, vrcholy, středy oblouků) – výška bodu; přednost před hranami v témže místě. */
function draftTargets(model: Model, sectionId: Id): LevelTarget[] {
  return Object.values(model.drafts ?? {})
    .filter((d) => d.owner.kind === 'section' && d.owner.sectionId === sectionId)
    .flatMap((d) =>
      draftDimPoints(d).map((p, vertex) => ({
        ref: { kind: 'draft', draftId: d.id, vertex } as LevelRef,
        z: p.y,
        u0: p.x,
        u1: p.x,
      })),
    );
}

/** Kóty terénu z půdorysu (RT / UT u nároží) v místě rohu na výkrese – přednost jako u otvorů. */
function terrainTargets(model: Model, s: Section): LevelTarget[] {
  return sectionTerrainMarks(model, s).flatMap(({ id, u }) =>
    (['ut', 'rt'] as const).flatMap((which) => {
      const ref: LevelRef = { kind: 'terrainMark', planLevelDimId: id, which };
      const z = levelZ(model, ref);
      return z === null ? [] : [{ ref, z, u0: u, u1: u }];
    }),
  );
}

/** Čára terénu v řezu a pohledu: kóta kdekoli na ní. Skrytá čára se nechytá. */
function groundTargets(model: Model, s: Section): LevelTarget[] {
  const look = terrainLook(model, s);
  if (!look?.gx.item('terrain.line') && !look?.gx.item('terrain.throughHouse')) return [];
  return groundLines(model, s.id).flatMap((l) => {
    const [a, b, mid] = [l[0], l.at(-1), l[Math.floor(l.length / 2)]];
    if (!a || !b || !mid) return [];
    const zAt = (u: number) => groundZ(model, s.id, u);
    return [{ ref: { kind: 'ground' }, z: Math.round(mid.y), u0: a.x, u1: b.x, zAt }];
  });
}

/** Horní a spodní hrany dílců skříní (STAV-interier 1) – přednost před hranou stěny v témže místě. */
function cabinetBoardTargets(model: Model, s: Section): LevelTarget[] {
  return boardTargets(model, s).flatMap((t) =>
    t.edge === 'top' || t.edge === 'bottom' || t.edge === 'mid' || t.edge === 'pointZ'
      ? [
          {
            ref: {
              kind: 'board',
              cabinetId: t.cabinetId,
              boardId: t.boardId,
              edge: t.edge === 'mid' ? 'axis' : t.edge === 'pointZ' ? 'point' : t.edge,
              ...(t.vertex !== undefined && { vertex: t.vertex }),
            } as LevelRef,
            z: t.at,
            u0: t.from,
            u1: t.to,
          },
        ]
      : [],
  );
}

/** Horní a spodní hrana předmětů a pracovních desek ve výkresu kusu. */
function furnitureEdges(model: Model, s: Section): LevelTarget[] {
  return furnitureSpans(model, s).flatMap(({ id, span }) =>
    (['top', 'bottom'] as const).map((edge) => ({
      ref: { kind: 'edge', elementId: id, edge } as LevelRef,
      z: edge === 'top' ? span.z1 : span.z0,
      ...{ u0: span.u0, u1: span.u1 },
    })),
  );
}

/** Cíle na prvcích, které řez kreslí (kóta ke skrytému by nebyla vidět). */
export function levelTargets(model: Model, sectionId: Id): LevelTarget[] {
  const s = model.sections[sectionId];
  return s ? allTargets(model, s).filter((t) => sectionRefShown(model, s, t.ref)) : [];
}

/** Vodorovné hrany prvku ke kótě; střecha má vlastní cíle (roof-seen.ts). */
function edgesOf(model: Model, id: Id): readonly ('top' | 'bottom' | 'axis')[] {
  const category = model.elements[id]?.category;
  if (category === 'roof') return [];
  return category === 'beam' ? ['top', 'bottom', 'axis'] : ['top', 'bottom'];
}

/** Hřeben, okap a hrany střech, které řez neřeže. */
function roofTargets(model: Model, s: Section, rows: readonly { readonly elementId: Id }[]): LevelTarget[] {
  const roofs = new Set(rows.map((r) => r.elementId).filter((id) => model.elements[id]?.category === 'roof'));
  return [...roofs].flatMap((id) =>
    seenRoofTargets(model, s, id, (u, k) => cutLayerZ(model, id, k, { s, u }) !== null),
  );
}

function allTargets(model: Model, s: Section): LevelTarget[] {
  const sectionId = s.id;
  // Výkres kusu nábytku: jen dílce a 2D kresba, dům v něm není.
  if (s.piece)
    return [...draftTargets(model, sectionId), ...cabinetBoardTargets(model, s), ...furnitureEdges(model, s)];
  const storeys = Object.values(model.storeys).map((st) => ({
    ref: { kind: 'storey', storeyId: st.id } as LevelRef,
    z: st.elevation,
    u0: Number.NEGATIVE_INFINITY,
    u1: Number.POSITIVE_INFINITY,
  }));
  const c = sectionContent(model, s);
  const rows = [...c.cut, ...c.seen];
  const edges = rows.flatMap((r) =>
    edgesOf(model, r.elementId).flatMap((edge) => {
      const ref: LevelRef = { kind: 'edge', elementId: r.elementId, edge };
      const z = levelZ(model, ref);
      const fresh = model.beamBoxes?.[r.elementId] ? { fresh: true as const } : {};
      return z === null ? [] : [{ ref, z, u0: r.u0, u1: r.u1, ...fresh }];
    }),
  );
  // Parapet a nadpraží otvorů (ČSN 01 3420) – přednost před hranou stěny v témže místě.
  const openings = sectionOpenings(model, s).flatMap(({ id, at }) =>
    (['sill', 'head'] as const).flatMap((edge) => {
      const ref: LevelRef = { kind: 'opening', openingId: id, edge };
      const z = levelZ(model, ref);
      return z === null ? [] : [{ ref, z, u0: at.u0, u1: at.u1 }];
    }),
  );
  // Hranice vrstev skladby desek a řezaných střech (detail skladby).
  const layers = [...layerTargets(model, s, c.cut), ...roofTargets(model, s, rows)];
  const boards = cabinetBoardTargets(model, s);
  return [
    ...draftTargets(model, sectionId),
    ...terrainTargets(model, s),
    ...openings,
    ...boards,
    ...groundTargets(model, s),
    ...edges,
    ...layers,
    ...storeys,
  ];
}

/** Nejbližší cíl k bodu výkresu (u, z) do tolerance; hrana prvku má přednost před úrovní podlaží. */
export function levelTargetAt(
  targets: readonly LevelTarget[],
  u: number,
  z: number,
  tol: number,
): LevelTarget | null {
  let best: LevelTarget | null = null;
  let bestD = tol;
  for (const t of targets) {
    if (u < t.u0 - tol || u > t.u1 + tol) continue;
    const k = t.ref.kind;
    const bonus =
      k === 'draft' ? 3e-3 : k === 'opening' || k === 'terrainMark' ? 2e-3 : k === 'storey' ? 0 : 1e-3;
    const d = Math.abs(targetZ(t, u) - z) - bonus;
    if (d <= bestD) {
      best = t;
      bestD = d;
    }
  }
  return best;
}

/**
 * Cíl výškové kóty pro jeden klik (Revit Spot Elevation): hrana nebo úroveň do `tol`, jinak – když klik padl
 * do plochy prvku v řezu – bližší z jeho horní a spodní hrany. Null = klik mimo prvky i úrovně.
 */
export function levelTargetPick(
  targets: readonly LevelTarget[],
  u: number,
  z: number,
  tol: number,
): LevelTarget | null {
  const near = levelTargetAt(targets, u, z, tol);
  if (near) return near;
  let best: LevelTarget | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  for (const [top, bottom] of faces(targets)) {
    if (u < top.u0 || u > top.u1) continue;
    const [zt, zb] = [targetZ(top, u), targetZ(bottom, u)];
    if (!(z <= zt && z >= zb)) continue;
    for (const [t, tz] of [
      [top, zt],
      [bottom, zb],
    ] as const) {
      const d = Math.abs(tz - z);
      if (d < bestD) [best, bestD] = [t, d];
    }
  }
  return best;
}

/** Horní a spodní líc každého prvku: hrany stěn a desek, u střechy krajní hranice vrstev. */
function faces(targets: readonly LevelTarget[]): [LevelTarget, LevelTarget][] {
  const out: [LevelTarget, LevelTarget][] = [];
  const idOf = (t: LevelTarget) => (t.ref.kind === 'edge' || t.ref.kind === 'layer' ? t.ref.elementId : null);
  for (const top of targets) {
    const id = idOf(top);
    const r = top.ref;
    const isTop =
      (r.kind === 'edge' && r.edge === 'top') || (r.kind === 'layer' && r.boundary === 0 && !!top.zAt);
    if (!id || !isTop) continue;
    const own = targets.filter((t) => idOf(t) === id && t.fresh === top.fresh);
    const bottom =
      r.kind === 'edge'
        ? own.find((t) => t.ref.kind === 'edge' && t.ref.edge === 'bottom')
        : own.reduce<LevelTarget | undefined>(
            (a, t) =>
              t.ref.kind === 'layer' && (!a || (a.ref.kind === 'layer' && t.ref.boundary > a.ref.boundary))
                ? t
                : a,
            undefined,
          );
    if (bottom && bottom !== top) out.push([top, bottom]);
  }
  return out;
}
