// Dotaz input.shapes (navrh-schodiste-ai-2 část 2.3 „ukázat místo popsat“, část 3; etapa K3): co uživatel
// nakreslil 2D kresbou a co má vybrané – id, druh, uzavřenost, body (oblouky rozložené), plocha. U schodiště
// i stupně, nad kterými tvar leží, aby AI poznala „tvar prvního stupně“ i bez výběru (MCP výběr nezná).
// AI tvar nepřekresluje: předá jeho id (stair.setStep › shapeId).
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { polygonClip } from '../covering/robust-clip.ts';
import { DRAFT_KIND_NAMES } from '../drafting/types.ts';
import { segmentsPoints, shapeSegments } from '../drafting/path.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { stairGeometry } from '../stair/geometry.ts';
import { closedPoints } from '../stair/step-shape.ts';
import { polygonArea } from '../stair/step-outline.ts';
import { defineQuery } from './types.ts';

interface Params {
  selection?: string[];
  storeyId?: string;
  stairId?: string;
  closedOnly?: boolean;
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const ring = (p: readonly Vec2[]) => [p.map((q) => [q.x, q.y] as [number, number])];

/** Plocha průniku dvou mnohoúhelníků (mm²). */
function overlap(a: readonly Vec2[], b: readonly Vec2[]): number {
  try {
    return polygonClip
      .intersection(ring(a), ring(b))
      .reduce(
        (s, poly) => s + Math.abs(polygonArea((poly[0] ?? []).slice(0, -1).map(([x, y]) => ({ x, y })))),
        0,
      );
  } catch {
    return 0;
  }
}

/** Stupně schodiště, nad kterými tvar leží (aspoň 20 % plochy stupně). */
function stepsUnder(
  m: Model,
  stairId: string | undefined,
  pts: readonly Vec2[] | null,
): number[] | undefined {
  if (!stairId || !pts) return undefined;
  const s = m.stairs?.[stairId];
  const g = s && stairGeometry(m, s);
  if (!g || typeof g === 'string') return [];
  return g.skeleton.steps
    .filter((x) => x.outline && overlap(pts, x.outline) > 0.2 * Math.abs(polygonArea(x.outline)))
    .map((x) => x.number);
}

export const inputShapes = defineQuery<Params, unknown>({
  name: 'input.shapes',
  label: 'Nakreslené tvary (2D kresba)',
  description:
    '„Ukázat místo popsat“: tvary, které uživatel nakreslil 2D kresbou v půdorysu – id, kind (line, polyline, ' +
    'arc, circle, hatch), name, storeyId, closed (uzavřený tvar jde použít jako obrys), points (body v mm, ' +
    'oblouky rozložené), area (m², u uzavřených), selected (je ve výběru selection – aplikace ho pošle; most ' +
    'MCP výběr nezná). storeyId = jen tvary podlaží, stairId = tvary podlaží schodiště a steps = čísla stupňů, ' +
    'nad kterými tvar leží (tak poznáš „tvar prvního stupně“). closedOnly = jen uzavřené. Vybrané a novější ' +
    'jsou první. Tvar nepřekresluj – předej id (stair.setStep › shapeId).',
  group: 'Kresba 2D',
  params: S.object(
    {
      selection: { type: 'array', items: S.id, description: 'id vybraných položek (výběr v aplikaci)' },
      storeyId: S.id,
      stairId: S.id,
      closedOnly: { type: 'boolean', description: 'jen uzavřené tvary (obrysy)' },
    },
    [],
  ),
  examples: [
    { stairId: 'STAIR_ID', closedOnly: true },
    { storeyId: 'STOREY_ID' },
    { selection: ['SHAPE_ID'] },
  ],
  run(m: Model, p) {
    const stair = p.stairId
      ? (m.stairs?.[p.stairId] ?? fail('not-found', `Schodiště ${p.stairId} neexistuje`))
      : null;
    const storeyId = p.storeyId ?? stair?.storeyId;
    const picked = new Set(p.selection ?? []);
    const ids = Object.keys(m.drafts);
    return Object.values(m.drafts)
      .filter((d) => d.owner.kind === 'storey' && (!storeyId || d.owner.storeyId === storeyId))
      .map((d) => {
        const closed = closedPoints(d.shape);
        const pts = closed ?? segmentsPoints(shapeSegments(d.shape));
        return {
          id: d.id,
          kind: d.shape.kind,
          name: DRAFT_KIND_NAMES[d.shape.kind],
          storeyId: d.owner.kind === 'storey' ? d.owner.storeyId : null,
          closed: !!closed,
          points: pts.map((q) => ({ x: r1(q.x), y: r1(q.y) })),
          ...(closed && { area: Math.round(Math.abs(polygonArea(closed)) / 1e4) / 100 }),
          selected: picked.has(d.id),
          ...(stair && { steps: stepsUnder(m, stair.id, closed) ?? [] }),
          order: ids.indexOf(d.id),
        };
      })
      .filter((x) => !p.closedOnly || x.closed)
      .sort((a, b) => Number(b.selected) - Number(a.selected) || b.order - a.order)
      .map(({ order: _o, ...x }) => x);
  },
});
