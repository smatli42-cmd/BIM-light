// Kresba skříně v půdorysu (návrh nábytku N1): pohled shora na dílce. Hrubá = obrys, střední = korpus
// a dvířka, jemná = dílce, zakryté (pod jiným dílcem) čárkovaně; značka otevírání dvířek jako u oken,
// zásuvky obdélník vysunutí se šipkou (draw-drawer.ts).
// Skříň se kreslí vždy jako pohled shora, rovina řezu ji neprořízne (Rozhodl Code 3, Revit: nábytek se
// v půdorysu neřeže). Pera a typy čar jen z položek kresby (funkce grafiky, základ 11).
import { hingeEdges, isFront } from './roles.ts';
import { drawerMarks } from './draw-drawer.ts';
import { slidePlanMarks } from './draw-sliding.ts';
import { flapOf } from './door-types.ts';
import { flapPlanRing } from './flap.ts';
import { isSlideWing } from './sliding.ts';
import { tiltFront } from './front-grid.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { mul, type Vec2 } from '../geometry/index.ts';
import { swingMark } from '../geometry/swing.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { CoverPiece } from './cover.ts';
import { boardOutlinePolygon } from './board-outline.ts';
import { planePolygon, polygonsArea, unionRings } from '../covering/polygon.ts';
import { boardPlanRing, boardPlanRings } from './draw-shaped.ts';
import { boardBox, boxOutline, cabinetBox, toPlan, type CabinetFrame, type LocalBox } from './frame.ts';
import type { Board, Cabinet } from './types.ts';

const EPS = 0.5;
/** Spára mezi čelem a korpusem, kterou obrys celé skříně přeskočí (mm). */
const FRONT_GAP = 5;

/** Je kvádr `k` v půdorysu celý pod kvádrem `o` (o leží nad ním a kryje ho)? */
const covers = (o: LocalBox, k: LocalBox): boolean =>
  o.z >= k.z + k.dz - EPS &&
  o.x <= k.x + EPS &&
  o.x + o.dx >= k.x + k.dx - EPS &&
  o.y <= k.y + EPS &&
  o.y + o.dy >= k.y + k.dy - EPS;

/** Dílec zakrytý shora jiným dílcem (police pod stropem, dno, sokl). */
export function hiddenFromAbove(boards: readonly Board[], b: Board): boolean {
  const k = boardBox(b);
  return boards.some((o) => o !== b && covers(boardBox(o), k));
}

/** Body značky otevírání dvířek v půdorysu (otevírá se dopředu, před čelo). */
export function doorSwing(f: CabinetFrame, b: Board): Vec2[] {
  const k = boardBox(b);
  const h = hingeEdges(b);
  return swingMark(toPlan(f, h.hinge, k.y), mul(f.ex, h.left ? 1 : -1), mul(f.ey, -1), k.dx);
}

function rect(f: CabinetFrame, k: LocalBox, stroke: Stroke, id: string, role: string): Primitive {
  return { kind: 'line', points: boxOutline(f, k), closed: true, stroke, source: { elementId: id, role } };
}

/** Je dílec v půdorysu jiný než obdélník (kulatá deska, zaoblený roh, deska do L)? */
const isShaped = (b: Board): boolean => {
  if (b.orientation !== 'flat' || !b.outline) return false;
  const k = boardBox(b);
  return polygonsArea(planePolygon(boardOutlinePolygon(b))) < k.dx * k.dy - 1;
};

/** Obrys dílců shora: obdélník kolem nich, s tvarovanou vodorovnou deskou skutečný obrys. */
function outlineOf(f: CabinetFrame, c: Cabinet, boards: readonly Board[]): (readonly Vec2[])[] {
  if (!boards.some(isShaped)) return [boxOutline(f, cabinetBox(c, boards))];
  // Čela jedné roviny jako jeden pás sahající až ke korpusu: spáry mezi dvířky obrys nerozdělí.
  const rows = new Map<number, Board[]>();
  const isRow = (b: Board) => isFront(b) && b.orientation === 'front';
  for (const b of boards.filter(isRow)) rows.set(b.y, [...(rows.get(b.y) ?? []), b]);
  const fronts = [...rows.values()].map((row) => {
    const k = cabinetBox(c, row);
    return boxOutline(f, { ...k, dy: k.dy + FRONT_GAP });
  });
  const rest = boards.filter((b) => !isRow(b)).map((b) => boardPlanRing(f, b));
  return unionRings([...rest, ...fronts]).map((p) => p.outer);
}

/** Oblouky otevírání dvířek. Čelo spotřebiče bez strany závěsu (sklopné, S2) ani posuvné křídlo oblouk nemá. */
function swingMarks(c: Cabinet, f: CabinetFrame, gx: ElementGraphics, doors: readonly Board[]): Primitive[] {
  const swing = gx.item('cabinet.opening')?.stroke;
  if (!swing) return [];
  return doors
    .filter((x) => x.role === 'door' && !tiltFront(c, x) && !isSlideWing(x))
    .map((d) => ({
      kind: 'line',
      // Výklop a sklopná dvířka: obrys otevřeného křídla před skříní (jako sklopné okno).
      points: flapOf(d) ? flapPlanRing(f, d) : doorSwing(f, d),
      closed: !!flapOf(d),
      stroke: swing,
      source: { elementId: c.id, role: `otevírání ${d.id}` },
    }));
}

/** Primitiva skříně v půdorysu (položky, které styl skryl, se nekreslí); `cover` = kusy zaklopení šikminy. */
export function drawCabinetPlan(
  c: Cabinet,
  f: CabinetFrame,
  gx: ElementGraphics,
  cover: readonly CoverPiece[] = [],
): Primitive[] {
  const outline = gx.item('cabinet.outline')?.stroke;
  if (!gx.effect.visible) return [];
  // Prázdné místo pro myčku nad společným soklem nemá žádný dílec – obrys, aby šlo vybrat.
  if (!c.boards.length) {
    const st = outline ?? gx.item('cabinet.body')?.stroke ?? gx.item('cabinet.boards')?.stroke;
    return c.corpus?.bay && st ? [rect(f, cabinetBox(c), st, c.id, 'prázdné místo')] : [];
  }
  const out: Primitive[] = [];
  const contour = (boards: readonly Board[], stroke: Stroke, role: string) =>
    outlineOf(f, c, boards).forEach((points) =>
      out.push({ kind: 'line', points, closed: true, stroke, source: { elementId: c.id, role } }),
    );
  if (outline) contour(c.boards, outline, 'obrys skříně');
  const body = gx.item('cabinet.body')?.stroke;
  const doors = c.boards.filter(isFront);
  if (body) {
    const rest = c.boards.filter((b) => !isFront(b));
    if (rest.length) contour(rest, body, 'korpus');
    for (const d of doors) out.push(rect(f, boardBox(d), body, c.id, `dílec ${d.id}`));
  }
  const seen = gx.item('cabinet.boards')?.stroke;
  const hidden = gx.item('cabinet.hidden')?.stroke;
  for (const b of c.boards) {
    const st = hiddenFromAbove(c.boards, b) ? hidden : seen;
    if (st)
      for (const points of boardPlanRings(f, b))
        out.push({
          kind: 'line',
          points,
          closed: true,
          stroke: st,
          source: { elementId: c.id, role: `dílec ${b.id}` },
        });
  }
  if (seen)
    cover.forEach((p, i) =>
      out.push({
        kind: 'line',
        points: p.polygon,
        closed: true,
        stroke: seen,
        source: { elementId: c.id, role: `zaklopení ${i + 1}` },
      }),
    );
  out.push(...swingMarks(c, f, gx, doors));
  out.push(...drawerMarks(c, f, gx), ...slidePlanMarks(c, f, gx));
  return out;
}
