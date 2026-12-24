// Přerušení nadezdívky pod čelem vikýře v líci fasády (etapa 1 návrhu vikýře, Rozhodl Code k potvrzení –
// otázka 3): stěna, kterou čelo v půdorysu překrývá (nadezdívka, atika pod okapem), dostane v šířce čela
// prázdný otvor přes celou výšku – jeden mechanismus otvoru v hostiteli (základ 19, Revit Wall Opening).
// Otvor je díl vikýře (`generator`, klíč `kneeGap:<id stěny>`): přepočítá se s vikýřem i se stěnou,
// ručně upravený se zamkne, smazaný se znovu nevytvoří. Stěnu uživatele generátor nedělí ani nemaže.
import { cross, dot, norm, pathLength, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { openingProblem } from '../opening/validate.ts';
import type { Wall } from '../wall/types.ts';
import { crossSection } from '../wall/layers.ts';
import { leftOffsetOf } from '../wall/offset.ts';
import { resolveHeight } from '../model/height.ts';
import type { DormerGeometry } from './geometry.ts';
import type { Dormer } from './types.ts';

export const KNEE_GAP = 'kneeGap';
const MIN_GAP = 50;

/** Rozsah [od, do] na stěně v délce po referenční čáře, kde ji čelo překrývá; null = nepřekrývá. */
function overlap(m: Model, w: Wall, g: DormerGeometry): [number, number] | null {
  if (w.path.kind !== 'line') return null;
  const dir = norm(sub(w.path.end, w.path.start));
  if (Math.abs(cross(dir, g.edge.d)) > 0.01) return null;
  const band = m.wallTypes[w.typeId]?.bands.at(-1);
  if (!band) return null;
  const faces = crossSection(w, band).faces;
  const mid = (g.s0 + g.s1) / 2;
  const o1 = leftOffsetOf(w.path, g.at(mid, g.vf));
  const o2 = leftOffsetOf(w.path, g.at(mid, g.vf + g.tw));
  const lo = Math.max(Math.min(o1, o2), Math.min(faces.ref, faces.opp));
  const hi = Math.min(Math.max(o1, o2), Math.max(faces.ref, faces.opp));
  if (hi - lo < 1) return null;
  const along = (p: Vec2) => dot(sub(p, w.path.start), dir);
  const [ta, tb] = [along(g.at(g.s0, g.vf)), along(g.at(g.s1, g.vf))];
  const from = Math.max(0, Math.min(ta, tb));
  const to = Math.min(pathLength(w.path), Math.max(ta, tb));
  return to - from >= MIN_GAP ? [from, to] : null;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Výška stěny podle vazby výšky (stejná mez jako kontrola otvoru, opening/validate.ts). */
function height(m: Model, w: Wall): number {
  const h = resolveHeight(m, w.height);
  return h.top - h.bottom;
}

/** Otvory přerušení nadezdívky pod čelem (jen čelo v líci fasády); id podle klíče z `ids`. */
export function kneeGaps(
  m: Model,
  d: Dormer,
  g: DormerGeometry,
  storeyId: Id,
  idOf: (key: string) => Id,
): Opening[] {
  if (!g.facade) return [];
  const walls = Object.values(m.elements).filter(
    (e): e is Wall => e.category === 'wall' && e.storeyId === storeyId && e.generator?.generatorId !== d.id,
  );
  return walls.flatMap((w) => {
    const span = overlap(m, w, g);
    if (!span) return [];
    const key = `${KNEE_GAP}:${w.id}`;
    const opening: Opening = {
      id: idOf(key),
      ifcClass: 'IfcOpeningElement',
      category: 'opening',
      discipline: 'architecture',
      status: d.status,
      variant: d.variant,
      storeyId: w.storeyId,
      hostId: w.id,
      offset: r1(span[0]),
      width: r1(span[1] - span[0]),
      height: Math.floor(height(m, w)),
      sill: 0,
      kind: 'through',
      depth: 0,
      side: 'ref',
      profile: { kind: 'rect' },
      generator: { generatorId: d.id, locked: false, key },
    };
    // Otvor, který by se nevešel (okno v nadezdívce, krátká stěna), se vynechá – vikýř se kvůli němu neodmítne.
    return openingProblem({ ...m, openings: { ...m.openings, [opening.id]: opening } }, opening)
      ? []
      : [opening];
  });
}

/** Otvory (přerušení nadezdívky) patřící vikýři. */
export const dormerGaps = (m: Model, id: Id): Opening[] =>
  Object.values(m.openings).filter((o) => o.generator?.generatorId === id);
