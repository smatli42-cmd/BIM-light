// Tělesa stupňů s vlastním obrysem (atyp, etapa K3; rozhodl Code 107): stupeň s vlastním obrysem je hranol po
// obrysu. Nosný stupeň (monolit, těleso skladby) je plný blok od nášlapu nižšího stupně (u prvního od podlahy)
// k vlastní úrovni – nosná deska ramene zůstává; stupnice (obklad, dřevěný nášlap) je deska své tloušťky po
// obrysu a spočítaná stupnice téhož stupně se vynechá. Nekonvexní obrys se rozloží na konvexní hranoly.
import type { StairGeometry } from './geometry.ts';
import { onFlight, partsOfKind } from './parts/types.ts';
import { slabParts } from './prism.ts';
import type { SkeletonStep } from './skeleton-types.ts';
import type { StairSolid } from './solids.ts';

interface StepBuild {
  /** Nosný stupeň (plný blok pod stupnicí). */
  readonly solid: boolean;
  readonly bodyMat: string | null;
  /** Tloušťka a materiál stupnice; 0 = bez stupnice (povrch bloku je nášlap). */
  readonly tread: number;
  readonly treadMat: string | null;
  /** Spočítaná stupnice je deska (vynechá se), ne nosný klín monolitu. */
  readonly plate: boolean;
}

function buildOf(g: StairGeometry, flight: number): StepBuild {
  const t = g.type;
  const parts = t.assembly?.parts.filter((p) => onFlight(p, flight));
  if (parts?.length) {
    const body = partsOfKind(parts, 'body')[0];
    const tread = partsOfKind(parts, 'tread')[0];
    const winders = g.layout.runs[flight]?.winders ?? false;
    return {
      solid: !!body,
      bodyMat: body?.materialId ?? t.materialId,
      tread: tread?.thickness ?? 0,
      treadMat: tread?.materialId ?? t.materialId,
      // Zabíhavé rameno s tělesem kreslí monolit (klín); jinak je stupnice deska.
      plate: !!tread && !(winders && body),
    };
  }
  const slab = t.structure === 'slab';
  return {
    solid: slab,
    bodyMat: t.materialId,
    tread: slab ? 0 : t.treads.thickness,
    treadMat: t.treads.materialId ?? t.materialId,
    plate: !slab,
  };
}

function stepSolids(g: StairGeometry, x: SkeletonStep, b: StepBuild): StairSolid[] {
  const f = g.skeleton.flights[x.flight];
  const k = x.number - (f?.firstStep ?? 1) + 1;
  const key = `run:${x.flight + 1}:step:${k}`;
  const out: StairSolid[] = [];
  const outline = x.outline ?? [];
  const tread = b.tread > 0 ? b.tread : b.solid ? 0 : g.type.treads.thickness || 40;
  if (b.solid && x.rise - tread > 1)
    out.push(
      ...slabParts(key, outline, x.z - x.rise, x.z - tread).map((s) => ({ ...s, materialId: b.bodyMat })),
    );
  if (tread > 0)
    out.push(
      ...slabParts(`${key}:tread`, outline, x.z - tread, x.z).map((s) => ({
        ...s,
        materialId: b.tread > 0 ? b.treadMat : b.bodyMat,
      })),
    );
  return out;
}

/** Tělesa schodiště s vlastními obrysy stupňů (bez nich beze změny). */
export function withCustomSolids(g: StairGeometry, solids: StairSolid[]): StairSolid[] {
  const custom = g.skeleton.steps.filter((x) => x.custom && x.outline);
  if (!custom.length) return solids;
  const drop = new Set<string>();
  const extra: StairSolid[] = [];
  for (const x of custom) {
    const b = buildOf(g, x.flight);
    const f = g.skeleton.flights[x.flight];
    if (b.plate) drop.add(`run:${x.flight + 1}:tread:${x.number - (f?.firstStep ?? 1) + 1}`);
    extra.push(...stepSolids(g, x, b));
  }
  const dropped = (key: string) => drop.has(key) || drop.has(key.split(':').slice(0, 4).join(':'));
  return [...solids.filter((s) => !dropped(s.key)), ...extra];
}
