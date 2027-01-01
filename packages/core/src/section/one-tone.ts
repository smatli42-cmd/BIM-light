// Šedý řez bez čar uvnitř (přání uživatele 2027-01-02): sada, která vrstvy ani šrafy nekreslí (Studie), ukazuje řezanou
// stavbu jako jednu plochu. Čára, která má po obou stranách řezanou zeď, desku nebo střechu stejné barvy, v ní jen ruší:
// obrys zdi zasahující do skladby střechy, spára zdi se stropem. U zdi rozhoduje jen výplň, ne etapa; dvě desky nebo
// střechy různých etap mezi sebou dělicí čáru mají (nálezy z praxe 30. 12. 2026). Trám a podlaha mají svůj obrys vždy;
// podlaha končí v líci zdi, i když je nakreslená až pod ni.
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { pointInPolygon } from '../geometry/inside.ts';
import type { Vec2 } from '../geometry/index.ts';
import { offSegments, type Seg } from '../geometry/off-segments.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { CutItem } from './items.ts';
import { statusOf } from './joins.ts';
import { crossings } from './occlude.ts';
import { simplePieces } from './pieces.ts';

const KINDS = new Set(['wall', 'slab', 'roof']);
// Obrys jde jedním tahem přes víc prvků, takže o něm nerozhoduje prvek ze zdroje, jen co leží po stranách.
// Hrana tvaru = zlom líce téhož prvku, třeba koruna zdiva pod vytaženou izolací.
const ROLES = new Set(['obrys', 'pohledová hrana', 'zakrytá hrana', 'hrana tvaru']);
/** Jak daleko od čáry se na obou stranách zkouší výplň (mm); menší mezera mezi kusy je zaokrouhlení. */
const SIDE = 0.3;
/** Kratší zbytek rozdělené čáry (mm) by byl jen tečka. */
const CRUMB = 1;
/** Skulina mezi výplněmi (mm), kterou čára na výkrese překryje: kusy tenčí než 1 mm se nevyplňují. */
const CRACK = 2;
/** Kratší úsečka (mm) na kraji skuliny ji jen obtahuje a na výkrese je z ní tečka. */
const SHORT = 5;

interface Zone {
  readonly id: Id;
  /** Barva výplně: jen stejné dvě strany jsou jedna plocha. */
  readonly tone: string;
  /** Zeď, deska nebo střecha bez vrstev a šraf; jiné řezané prvky (trám) mají čáru proti všemu. */
  readonly plain: boolean;
  /** Trám: skulina mezi ním a zdí nebo střechou je také jen nepřesnost výplně. */
  readonly beam: boolean;
  /** Podlaha na desce: samostatná plocha, zdi, desce a střeše v překryvu ustoupí. */
  readonly floor: boolean;
  /** Etapa desky a střechy; zeď se spojí s každou (null). */
  readonly phase: string | null;
  readonly polygon: readonly Vec2[];
  readonly min: Vec2;
  readonly max: Vec2;
}

/** Řezané plochy všech prvků: co není zeď, deska nebo střecha bez vrstev a šraf, má vlastní barvu. */
function zonesOf(m: Model, items: readonly CutItem[]): Zone[] {
  return items.flatMap((it) => {
    const { look, g } = it;
    const el = m.elements[it.elementId];
    const floor = el?.category === 'slab' && el.slabFunction === 'floor';
    const plain =
      KINDS.has(el?.category ?? '') &&
      !!look &&
      !(look.layer || look.core || look.hatch || g.fillColor === null);
    const tone = plain ? `${g.fillColor}|${g.transparency}` : it.elementId;
    const phase = el?.category === 'wall' ? null : statusOf(m, it.elementId);
    return it.pieces.flatMap((p) =>
      p.shapes.flatMap(simplePieces).map((polygon): Zone => {
        const [xs, ys] = [polygon.map((q) => q.x), polygon.map((q) => q.y)];
        const min = { x: Math.min(...xs), y: Math.min(...ys) };
        return {
          id: it.elementId,
          tone,
          plain,
          beam: el?.category === 'beam',
          floor,
          phase,
          polygon,
          min,
          max: { x: Math.max(...xs), y: Math.max(...ys) },
        };
      }),
    );
  });
}

const holds = (z: Zone, q: Vec2): boolean =>
  q.x >= z.min.x && q.x <= z.max.x && q.y >= z.min.y && q.y <= z.max.y && pointInPolygon(q, z.polygon);

/** Čím je bod vyplněný: podlaha, barvy a etapy desek a střech (null = je v něm zeď, etapa nerozhoduje). */
interface Tone {
  readonly floor: boolean;
  readonly fill: string;
  readonly phase: string | null;
}

const joined = (list: readonly string[]) => [...new Set(list)].sort().join('/');

/** Výplň v bodě; null = nic nebo prvek s vlastním obrysem. Zeď i deska přebije podlahu, která je pod ní zatažená. */
function toneAt(zones: readonly Zone[], q: Vec2): Tone | null {
  const at = zones.filter((z) => holds(z, q));
  if (!at.length || !at.every((z) => z.plain)) return null;
  const solid = at.filter((z) => !z.floor);
  const list = solid.length ? solid : at;
  const phase = list.some((z) => z.phase === null) ? null : joined(list.map((z) => z.phase ?? ''));
  return { floor: !solid.length, fill: joined(list.map((z) => z.tone)), phase };
}

const same = (a: Tone | null, b: Tone | null): boolean =>
  !!a &&
  !!b &&
  a.floor === b.floor &&
  a.fill === b.fill &&
  (a.phase === null || b.phase === null || a.phase === b.phase);

interface Span {
  readonly a: Vec2;
  readonly b: Vec2;
  readonly left: Tone | null;
  readonly right: Tone | null;
}

/** Úsečka po úsecích se stejnou výplní vlevo a vpravo; krajní body jsou tytéž objekty. Prázdné = nic u ní není. */
function spansOf(a: Vec2, b: Vec2, zones: readonly Zone[]): Span[] {
  const near = zones.filter(
    (z) =>
      Math.max(a.x, b.x) >= z.min.x - SIDE &&
      Math.min(a.x, b.x) <= z.max.x + SIDE &&
      Math.max(a.y, b.y) >= z.min.y - SIDE &&
      Math.min(a.y, b.y) <= z.max.y + SIDE,
  );
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (!near.length || len < 1e-9) return [];
  const n = { x: (-(b.y - a.y) / len) * SIDE, y: ((b.x - a.x) / len) * SIDE };
  const side = (q: Vec2, k: number): Vec2 => ({ x: q.x + n.x * k, y: q.y + n.y * k });
  const rings = near.map((z) => z.polygon);
  const ts = [0, 1, ...[1, -1].flatMap((k) => crossings(side(a, k), side(b, k), rings))]
    .sort((x, y) => x - y)
    .filter((t, i, all) => i === 0 || t - (all[i - 1] as number) >= 1e-9);
  if (1 - (ts.at(-1) as number) > 0) ts[ts.length - 1] = 1;
  const at = (t: number): Vec2 =>
    t === 0 ? a : t === 1 ? b : { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  const pts = ts.map(at);
  return pts.slice(1).map((q, i) => {
    const m = at(((ts[i] as number) + (ts[i + 1] as number)) / 2);
    return { a: pts[i] as Vec2, b: q, left: toneAt(near, side(m, 1)), right: toneAt(near, side(m, -1)) };
  });
}

/**
 * Krátká úsečka na kraji skuliny: na jedné straně zeď, deska nebo střecha, na druhé prázdno a hned za ním zase stavba.
 * Nábytek a zařizovací předměty mají oblouky z krátkých úseček, těch se to netýká.
 */
function edgesCrack(a: Vec2, b: Vec2, zones: readonly Zone[]): boolean {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 1e-9 || len >= SHORT) return false;
  const n = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
  const at = (d: number) => {
    const q = { x: (a.x + b.x) / 2 + n.x * d, y: (a.y + b.y) / 2 + n.y * d };
    return zones.filter((z) => holds(z, q));
  };
  const built = (list: readonly Zone[]) => list.length > 0 && list.every((z) => z.plain || z.beam);
  return [1, -1].some((k) => {
    const near = at(SIDE * k);
    return near.some((z) => z.plain) && !at(-SIDE * k).length && built(at(-CRACK * k));
  });
}

/** Části úsečky, které nemají po obou stranách tutéž plochu; null = celá úsečka zůstane. */
function outer(a: Vec2, b: Vec2, zones: readonly Zone[]): [Vec2, Vec2][] | null {
  const spans = spansOf(a, b, zones);
  const kept = spans.filter((s) => !same(s.left, s.right) && !edgesCrack(s.a, s.b, zones));
  if (kept.length === spans.length) return null;
  const out: [Vec2, Vec2][] = [];
  for (const s of kept) {
    const last = out.at(-1);
    if (last && last[1] === s.a) last[1] = s.b;
    else out.push([s.a, s.b]);
  }
  return out;
}

/**
 * Obvod podlahy proti zdi a desce, který v kresbě chybí: hranu zdi zakryje podlaha zatažená pod ni a za rovinou řezu
 * nemusí zeď pokračovat. Podlaha je tak vždy uzavřený obdélník a žádná čára nekončí uprostřed šedé plochy.
 */
function floorEdges(zones: readonly Zone[], prims: readonly Primitive[], look: Stroke | null): Primitive[] {
  const floors = zones.filter((z) => z.floor);
  if (!floors.length) return [];
  const lines = prims.flatMap((p) => (p.kind === 'line' && ROLES.has(p.source.role) ? [p] : []));
  const drawn = lines.flatMap((p): Seg[] => {
    const pts = p.closed ? [...p.points, p.points[0] as Vec2] : p.points;
    return pts.slice(1).map((q, i) => [pts[i] as Vec2, q]);
  });
  const own = lines.find(
    (p) => p.source.role === 'pohledová hrana' && floors.some((z) => z.id === p.source.elementId),
  );
  const stroke = own?.stroke ?? look;
  if (!stroke) return [];
  const source = { elementId: (floors[0] as Zone).id, role: 'pohledová hrana' };
  return zones
    .filter((z) => z.plain && !z.floor)
    .flatMap((z) => z.polygon.map((q, i): Seg => [z.polygon.at(i - 1) as Vec2, q]))
    .flatMap(([a, b]) => spansOf(a, b, zones))
    .filter((s) => s.left && s.right && s.left.floor !== s.right.floor)
    .flatMap((s) => offSegments(s.a, s.b, drawn, 0.5))
    .filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) >= CRUMB)
    .map((points): Primitive => ({ kind: 'line', points, closed: false, stroke, source }));
}

/** Lomená čára bez částí uvnitř jedné plochy; zbylé úsečky se skládají zpátky do lomených čar. */
function cutLine(p: Extract<Primitive, { kind: 'line' }>, zones: readonly Zone[]): Primitive[] {
  const pts = p.closed ? [...p.points, p.points[0] as Vec2] : p.points;
  const segs = pts.slice(1).map((b, i) => [pts[i] as Vec2, b] as const);
  const parts = segs.map(([a, b]) => outer(a, b, zones));
  if (parts.every((x) => x === null)) return [p];
  const runs: Vec2[][] = [];
  parts.forEach((x, i) => {
    for (const [a, b] of x ?? [segs[i] as readonly [Vec2, Vec2]]) {
      const last = runs.at(-1);
      if (last && last.at(-1) === a) last.push(b);
      else runs.push([a, b]);
    }
  });
  // Uzavřený obrys: konec navazuje na začátek.
  const [first, last] = [runs[0], runs.at(-1)];
  if (p.closed && first && last && first !== last && last.at(-1) === first[0]) {
    last.push(...first.slice(1));
    runs.shift();
  }
  const long = (r: readonly Vec2[]) =>
    r.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - (r[i] as Vec2).x, q.y - (r[i] as Vec2).y), 0) >=
    CRUMB;
  return runs.filter(long).map((points): Primitive => ({ ...p, points, closed: false }));
}

/** Čáry řezu bez těch, které leží uvnitř jedné šedé plochy; kresba s vrstvami nebo šrafou se nemění. */
export function withoutInnerLines(
  m: Model,
  items: readonly CutItem[],
  prims: readonly Primitive[],
): Primitive[] {
  const zones = zonesOf(m, items);
  if (!zones.some((z) => z.plain)) return [...prims];
  const kept = prims.flatMap((p) => {
    if (p.kind !== 'line' || p.points.length < 2) return [p];
    return ROLES.has(p.source.role) ? cutLine(p, zones) : [p];
  });
  const floor = items.find((it) => zones.some((z) => z.floor && z.id === it.elementId));
  return [...kept, ...floorEdges(zones, kept, floor?.look?.outline ?? null)];
}
