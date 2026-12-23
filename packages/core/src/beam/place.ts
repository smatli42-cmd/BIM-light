// Umístění trámů v půdorysu (požadavek uživatele 2026-11-28; Archicad: vršek sloupu navázaný na prvek,
// referenční osa trámu): pozednice na koruně zdi, vaznice pod krokvemi, krokev ve spádnici roviny střechy.
// Uložené umístění (`Beam.place`) se po každém příkazu přepočítá – posun nebo změna výšky zdi či sklonu
// střechy trám posune (jako vázané desky, základ 16 / 24).
import { union } from '../covering/polygon.ts';
import { usableModel } from '../draw-guard/drawable.ts';
import type { Vec2 } from '../geometry/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { wallSolids } from '../room/bounding.ts';
import { roofGeometry, planeZ } from '../roof/planes.ts';
import type { Roof } from '../roof/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { allWalls } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { plateEnd } from '../wall-roof/plate-ends.ts';
import type { BeamPoint, WallPlateAlign } from './types.ts';

const wallOf = (m: Model, id: string): Wall | undefined => {
  const el = m.elements[id];
  return el?.category === 'wall' ? el : undefined;
};
const roofOf = (m: Model, id: string): Roof | undefined => {
  const el = m.elements[id];
  return el?.category === 'roof' ? el : undefined;
};

/** Vnější obvody stěn podlaží (sjednocení půdorysů bez děr – uzavřené místnosti jsou uvnitř). */
const outerRings = modelMemo(
  (storeyId: string) => storeyId,
  (m: Model, storeyId: string): readonly (readonly Vec2[])[] => {
    // Vadná stěna (chybí typ) přepočet trámů nezastaví.
    const ok = usableModel(m);
    const ws = allWalls(ok).filter((w) => w.storeyId === storeyId);
    return union([], wallSolids(ok, ws)).map((p) => p.outer);
  },
);

/** Leží vnější strana zdi u líce se středem `a`? Těsně za vnějším lícem je bod mimo obvod domu. */
function refIsOuter(m: Model, storeyId: string, a: Vec2, b: Vec2): boolean {
  const t = Math.hypot(a.x - b.x, a.y - b.y) || 1;
  const beyond = (p: Vec2, k: number) => ({
    x: p.x + ((a.x - b.x) / t) * k,
    y: p.y + ((a.y - b.y) / t) * k,
  });
  const inside = (p: Vec2) => outerRings(m, storeyId).some((r) => pointInPolygon(p, r));
  const [ia, ib] = [inside(beyond(a, 20)), inside(beyond(b, -20))];
  if (ia !== ib) return !ia;
  // Neuzavřený obvod nebo vnitřní zeď: vnější líc je dál od těžiště stěn.
  const c = storeyCentre(m, storeyId);
  const d2 = (p: Vec2) => (p.x - c.x) ** 2 + (p.y - c.y) ** 2;
  return d2(a) >= d2(b);
}

/** Těžiště stěn podlaží (vnější líc = ten dál od něj). */
function storeyCentre(m: Model, storeyId: string): Vec2 {
  const ws = Object.values(m.elements).filter(
    (e): e is Wall => e.category === 'wall' && e.storeyId === storeyId,
  );
  const pts = ws.flatMap((w) => [w.path.start, w.path.end]);
  const n = pts.length || 1;
  return { x: pts.reduce((s, p) => s + p.x, 0) / n, y: pts.reduce((s, p) => s + p.y, 0) / n };
}

/**
 * Osa pozednice na koruně přímé zdi: výška = vršek zdi (bez střechy, nadezdívka), spodní líc pozednice na
 * koruně (zarovnání osy spodní líc); v půdorysu k vnějšímu / vnitřnímu líci zdi nebo na střed tloušťky.
 */
export function wallPlateAxis(
  m: Model,
  wallId: string,
  align: WallPlateAlign,
  width: number,
  overhang = 0,
): { start: BeamPoint; end: BeamPoint } | null {
  const w = wallOf(m, wallId);
  if (!w || w.path.kind !== 'line') return null;
  const g = wallGeometry(m, w);
  const [fa, fb] = [g.faces.ref, g.faces.opp];
  if (fa.kind !== 'line' || fb.kind !== 'line') return null;
  const mid = (p: { start: Vec2; end: Vec2 }) => ({
    x: (p.start.x + p.end.x) / 2,
    y: (p.start.y + p.end.y) / 2,
  });
  const [outer, inner] = refIsOuter(m, w.storeyId, mid(fa), mid(fb)) ? [fa, fb] : [fb, fa];
  const io = { x: mid(inner).x - mid(outer).x, y: mid(inner).y - mid(outer).y };
  const t = Math.hypot(io.x, io.y) || 1;
  const n = { x: io.x / t, y: io.y / t };
  // Posun z vnějšího líce dovnitř: k vnějšímu líci o půl šířky, k vnitřnímu o tloušťku − půl šířky, střed = půl tloušťky.
  const k = align === 'outer' ? width / 2 : align === 'inner' ? t - width / 2 : t / 2;
  const flatTop = wallHeight(m, w).flatTop;
  const z = flatTop - (m.storeys[w.storeyId]?.elevation ?? 0);
  const r = (v: number) => Math.round(v * 10) / 10;
  const shift = (p: Vec2): Vec2 => ({ x: p.x + n.x * k, y: p.y + n.y * k });
  const [a, b] = [shift(outer.start), shift(outer.end)];
  // Konec o vnitřní líc vyšší navazující stěny (štít), ne podle tvaru napojení zdí (plate-ends.ts).
  const sa = plateEnd(m, w.storeyId, b, a, flatTop, overhang).point;
  const sb = plateEnd(m, w.storeyId, a, b, flatTop, overhang).point;
  const at = (p: Vec2): BeamPoint => ({ x: r(p.x), y: r(p.y), z: r(z) });
  return { start: at(sa), end: at(sb) };
}

/** Rovina střechy pod bodem půdorysu (index hrany) – rovina, jejíž obrys bod obsahuje. */
function planeAt(m: Model, roof: Roof, p: Vec2) {
  const g = roofGeometry(m, roof);
  const plane = g.planes.find((pl) => pointInPolygon(p, pl.polygon));
  return plane ? { g, plane } : null;
}

/** Výška spodního líce krokví (referenční rovina, nad podlažím trámu) nad úsečkou a–b – nejnižší bod. */
export function underRoofZ(m: Model, roofId: string, a: Vec2, b: Vec2, storeyId: string): number | null {
  const roof = roofOf(m, roofId);
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const hit = roof && planeAt(m, roof, mid);
  if (!hit) return null;
  const z = Math.min(...[a, mid, b].map((q) => planeZ(hit.g, hit.plane.edge, q)));
  return Math.round((z - (m.storeys[storeyId]?.elevation ?? 0)) * 10) / 10;
}

/**
 * Krokev ve spádnici roviny střechy přes bod půdorysu: od okapu (s přesahem) ke hřebeni / nároží, spodní
 * líc v referenční rovině (spodní líc nosné vrstvy). Body nad podlažím `storeyId`.
 */
export function rafterThrough(
  m: Model,
  roofId: string,
  p: Vec2,
  storeyId: string,
): { start: BeamPoint; end: BeamPoint } | null {
  const roof = roofOf(m, roofId);
  const hit = roof && planeAt(m, roof, p);
  if (!hit) return null;
  const { g, plane } = hit;
  // Spádnice v půdorysu = směr největšího stoupání roviny (−normála v půdorysu).
  const d = { x: -plane.normal.x, y: -plane.normal.y };
  const len = Math.hypot(d.x, d.y);
  if (len < 1e-6) return null;
  const u = { x: d.x / len, y: d.y / len };
  const ts: number[] = [];
  const poly = plane.polygon;
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length] as Vec2;
    const e = { x: b.x - a.x, y: b.y - a.y };
    const den = u.x * e.y - u.y * e.x;
    if (Math.abs(den) < 1e-9) return;
    const w = { x: a.x - p.x, y: a.y - p.y };
    const s = (w.x * e.y - w.y * e.x) / den;
    const t = (w.x * u.y - w.y * u.x) / den;
    if (t >= -1e-9 && t <= 1 + 1e-9) ts.push(s);
  });
  if (ts.length < 2) return null;
  const e0 = m.storeys[storeyId]?.elevation ?? 0;
  const r = (v: number) => Math.round(v * 10) / 10;
  const at = (s: number): BeamPoint => {
    const q = { x: p.x + u.x * s, y: p.y + u.y * s };
    return { x: r(q.x), y: r(q.y), z: r(planeZ(g, plane.edge, q) - e0) };
  };
  return { start: at(Math.min(...ts)), end: at(Math.max(...ts)) };
}
