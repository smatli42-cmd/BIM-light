// Průběžné číslování stupňů přes podlaží (ČSN 01 3420; navrh-schodiste-ai-2-pruzkum „Číslování“, etapa K1c):
// stupně celého schodiště se číslují od prvního nástupního stupně v nejnižším podlaží. Schodiště nad sebou
// navazují, když spodní končí ve výšce nástupu horního (±1 mm), leží ve stejné budově a jejich půdorysy se
// překrývají. Číslo stupně horního = počet výšek všech navazujících pod ním + vlastní číslo.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { allStairs, stairGeometry, type StairGeometry } from './geometry.ts';
import type { Stair } from './types.ts';

type Box = { x0: number; y0: number; x1: number; y1: number };

function boxOf(g: StairGeometry): Box {
  const pts: Vec2[] = [
    ...g.layout.runs.flatMap((r) => [...r.left, ...r.right]),
    ...g.layout.landings.flatMap((l) => [...l.outline]),
  ];
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

const overlap = (a: Box, b: Box) => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1;

const buildingOf = (m: Model, s: Stair) => m.storeys[s.storeyId]?.buildingId;

type Entry = { s: Stair; g: StairGeometry; box: Box };
/** Geometrie hlavních schodišť jednou pro model (kresba volá číslování u každého schodiště – kontrola K1c). */
const entries = new WeakMap<Model, Entry[]>();

function entriesOf(model: Model): Entry[] {
  const hit = entries.get(model);
  if (hit) return hit;
  const out = allStairs(model).flatMap((s) => {
    if (s.variant.kind !== 'main') return [];
    const g = stairGeometry(model, s);
    return typeof g === 'string' ? [] : [{ s, g, box: boxOf(g) }];
  });
  entries.set(model, out);
  return out;
}

/** Schodiště, na které `s` navazuje zespodu (konec ve výšce nástupu, stejná budova, překryv půdorysů). */
export function stairBelow(model: Model, s: Stair, g: StairGeometry): { s: Stair; g: StairGeometry } | null {
  const box = boxOf(g);
  const b = buildingOf(model, s);
  const t = entriesOf(model).find(
    (e) =>
      e.s.id !== s.id &&
      buildingOf(model, e.s) === b &&
      canJoinStatus(e.s.status, s.status) &&
      Math.abs(e.g.top - g.bottom) <= 1 &&
      overlap(box, e.box),
  );
  return t ? { s: t.s, g: t.g } : null;
}

/** Počet výšek navazujících schodišť pod `s` (0 = schodiště začíná v nejnižším podlaží řady). */
export function stairNumberOffset(model: Model, s: Stair, g: StairGeometry): number {
  const seen = new Set([s.id]);
  let n = 0;
  for (let b = stairBelow(model, s, g); b && !seen.has(b.s.id); b = stairBelow(model, b.s, b.g)) {
    seen.add(b.s.id);
    n += b.g.steps.risers;
  }
  return n;
}
