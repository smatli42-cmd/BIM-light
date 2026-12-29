// Značky skříní v řezu a pohledu: úhlopříčky otevírání na čele dvířek (vrchol na straně závěsů, ČSN 01 3420 jako
// u oken), dílce schované za dvířky čárkovaně, kolíky polic, sklo a niky. Pera z položek kresby (funkce grafiky).
import { hostedItems } from './hosted-items.ts';
import { hingeEdges, isFront } from './roles.ts';
import { tiltFront } from './front-grid.ts';
import { slideArrow } from './draw-sliding.ts';
import { isSlideWing, slideDir, wingIndex } from './sliding.ts';
import { isTrackId } from './sliding-tracks.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { unionAll, type PlanePolygon } from '../covering/polygon.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { boardBox, cabinetFrame, toPlan } from './frame.ts';
import { nearHull, sheetHull, zRangeAt } from './sheet-hull.ts';
import { isClipId, isLegId } from './leg-solids.ts';
import { solidsProjection } from './custom-part-section.ts';
import { cabinetLegs } from './leg-clear.ts';
import type { CabinetSolid } from './solids.ts';
import { drawnSolids } from './drawn-solids.ts';
import { sheetSolids } from '../piece-drawing/turn.ts';
import { glassMarks } from './glass-marks.ts';
import type { Vec3 } from '../covering/frame.ts';
import { flapOf } from './door-types.ts';
import { flapSwing } from './flap.ts';
import type { Board, Cabinet } from './types.ts';
import { sectionItems } from '../item/section.ts';
import { itemSolids } from '../item/solids.ts';
import { nicheFrames } from './niche-marks.ts';
import { EDITOR_SECTION_ID } from './editor-view.ts';
import { cabinetFacing } from './section-rects.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { perBoard } from './section.ts';
import { at, inFront, onSheet } from './section-place.ts';

/**
 * Leží obrys `a` celý pod obrysy dvířek? (Vzorky 6 × 6 v obálce, jen body uvnitř obrysu; dvoukřídlá dvířka
 * zakrývají přes spáru.) Obrysy jsou skutečné průměty těles – i seříznutých šikminou.
 */
function covered(a: readonly Vec2[], doors: readonly (readonly Vec2[])[], gap = 5): boolean {
  const grid = [0.02, 0.2, 0.4, 0.6, 0.8, 0.98];
  const xs = a.map((p) => p.x);
  const ys = a.map((p) => p.y);
  const [u0, u1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return grid.every((i) =>
    grid.every((j) => {
      const p = { x: u0 + (u1 - u0) * i, y: z0 + (z1 - z0) * j };
      return !nearHull(a, p, -0.5) || doors.some((d) => nearHull(d, p, gap));
    }),
  );
}

const line = (points: Vec2[], stroke: Stroke, id: string, role: string, closed = false): Primitive => ({
  kind: 'line',
  points,
  closed,
  stroke,
  source: { elementId: id, role },
});

/** Tělesa dílců po dílci slitá v jedno (výřez a šikmina dílec dělí na kusy) – pro obrys celého dílce. */
function wholeBoards(solids: readonly CabinetSolid[]): Map<string, CabinetSolid> {
  const by = new Map<string, CabinetSolid>();
  for (const x of solids) {
    const was = by.get(x.boardId);
    by.set(x.boardId, was ? { ...was, faces: [...was.faces, ...x.faces] } : x);
  }
  return by;
}

/** Dráha otevření výklopu v řezu vedeném napříč dvířky; jiný směr nebo řez mimo dvířka = null. */
function flapInSection(f: SectionFrame, cf: ReturnType<typeof cabinetFrame>, b: Board): Vec2[] | null {
  const k = boardBox(b);
  const [a, z] = [k.x, k.x + k.dx].map((x) => at(f, toPlan(cf, x, k.y)));
  if (!a || !z || Math.abs(a.u - z.u) > k.dx / 100 || a.d * z.d > 0) return null;
  return flapSwing(b, (y, h) => ({ x: at(f, toPlan(cf, k.x, y)).u, y: cf.z0 + h }));
}

/**
 * Úhlopříčky otevírání na čele dvířek, které je k pozorovateli: obě čáry vycházejí z rohů na straně pantů
 * a sbíhají se uprostřed strany úchytky (připomínka uživatele 2026-12-11).
 */
function doorMarks(model: Model, c: Cabinet, f: SectionFrame, stroke: Stroke): Primitive[] {
  const cf = cabinetFrame(model, c);
  const u = (p: Vec3) => at(f, p).u;
  const solids = wholeBoards(drawnSolids(model, c, f));
  return c.boards.flatMap((b) => {
    const wing = isSlideWing(b);
    if (!wing && b.role !== 'door' && b.role !== 'drawerFront') return [];
    const k = boardBox(b);
    const flap = b.role === 'door' && flapOf(b);
    const swing = flap && flapInSection(f, cf, b);
    if (swing) return [line(swing, stroke, c.id, `otevírání ${b.id}`)];
    const front = at(f, toPlan(cf, k.x + k.dx / 2, k.y)).d;
    const back = at(f, toPlan(cf, k.x + k.dx / 2, k.y + k.dy)).d;
    // Čelo musí mířit k pozorovateli (dvířka z boku nebo zezadu značku nemají).
    if (back - front < k.dy / 2 || front < -0.5 || front > f.depth) return [];
    // Obrys čela po seříznutí šikminou (připomínka uživatele 2026-12-12); bez tělesa obdélník dílce.
    const solid = solids.get(b.id);
    const hull = solid ? sheetHull(u, solid) : [];
    const ul = at(f, toPlan(cf, k.x, k.y)).u;
    const ur = at(f, toPlan(cf, k.x + k.dx, k.y)).u;
    const box: [number, number] = [cf.z0 + k.z, cf.z0 + k.z + k.dz];
    const zAt = (x: number) => (hull.length >= 3 ? zRangeAt(hull, x) : null) ?? box;
    const pt = (x: number, y: number) => ({ x, y });
    const mark = (pts: Vec2[]) => line(pts, stroke, c.id, `otevírání ${b.id}`);
    // Posuvné křídlo: vodorovná šipka posunu uprostřed výšky (STAV-nabytek-atyp „Posuvné dveře“).
    if (wing && c.sliding) {
      const zm = (box[0] + box[1]) / 2;
      const ux = (x: number) => at(f, toPlan(cf, x, k.y)).u;
      return slideArrow(k.x, k.dx, slideDir(c.sliding, wingIndex(b))).map((ps) =>
        mark(ps.map(([s, n]) => pt(ux(s), zm + n))),
      );
    }
    // Zásuvka: úhlopříčky do kříže (zvyklost truhlářských výkresů, Rozhodl Code).
    if (b.role === 'drawerFront') {
      const [l, r] = [zAt(ul), zAt(ur)];
      return [mark([pt(ul, l[0]), pt(ur, r[1])]), mark([pt(ul, l[1]), pt(ur, r[0])])];
    }
    // Čelo spotřebiče bez strany závěsu (myčka, S2) je sklopné: čáry z dolních rohů, vrchol nahoře uprostřed.
    // Výklop nahoru (E7) zrcadlově: z horních rohů, vrchol dole uprostřed u úchytky.
    if (flap || tiltFront(c, b)) {
      const [l, r] = [zAt(ul), zAt(ur)];
      const top = zAt((ul + ur) / 2);
      if (flap === 'top') return [mark([pt(ul, l[1]), pt((ul + ur) / 2, top[0]), pt(ur, r[1])])];
      return [mark([pt(ul, l[0]), pt((ul + ur) / 2, top[1]), pt(ur, r[0])])];
    }
    // Varianta A (pokyn uživatele 2026-12-11): čáry z rohů u pantů, vrchol uprostřed strany úchytky.
    const h = hingeEdges(b);
    const uh = at(f, toPlan(cf, h.hinge, k.y)).u;
    const uf = at(f, toPlan(cf, h.handle, k.y)).u;
    const [zh, zf] = [zAt(uh), zAt(uf)];
    return [mark([pt(uh, zh[0]), pt(uf, (zf[0] + zf[1]) / 2), pt(uh, zh[1])])];
  });
}

/**
 * Skryté hrany nábytku (STAV-interier 6): dílce celé zakryté bližšími dílci – za dvířky v pohledu na čelo,
 * za bokem v pohledu z boku (pokyn uživatele 2026-12-12) – čárkovaně. Ve výkresu kusu a v editoru
 * je na čele jen to, co se otevřením ukáže: lamely a dílce za pevnou deskou ani vnitřek zásuvky se nekreslí, patří do řezu (výkres kusu 27. 12. 2026).
 */
function hiddenBoards(
  model: Model,
  c: Cabinet,
  f: SectionFrame,
  stroke: Stroke | undefined,
  legs: Stroke | undefined,
  s: Section,
): Primitive[] {
  const u = (p: Vec3) => at(f, p).u;
  const groups = perBoard(model, c, s, f, undefined, false)
    .filter((g) => !g[0]?.inside)
    .map((g) =>
      g
        .map((x) => ({ x, r: onSheet(f, x), hull: sheetHull(u, x) }))
        .filter((s) => inFront(f, s.r) && s.hull.length >= 3),
    )
    .filter((g) => g.length);
  const all = groups.flat();
  const roles = new Map(c.boards.map((b) => [b.id, b]));
  const opens = (id: string) => isFront(roles.get(id) ?? { role: 'carcass' });
  const own = s.piece ? s.piece.side === 'front' : s.id === EDITOR_SECTION_ID;
  const face = own && cabinetFacing(model, c, f)?.side === 'čelo';
  return groups.flatMap((g) => {
    // Nožky za lištou mají vlastní položku, klipy se skrytě nekreslí (navrh-nozky 3.3).
    const id = g[0]?.x.boardId ?? '';
    // Kolejnice schované za dveřmi se nekreslí ani čárkovaně (navrh-posuvne-dvere 3).
    const pen = isClipId(id) || isTrackId(id) ? undefined : isLegId(id) ? legs : stroke;
    if (!pen || (face && roles.get(id)?.role === 'drawerBox')) return [];
    // Nožka se měří osou: přední líc válce u výchozích hodnot zasahuje 8 mm do lišty (klip ji objímá).
    const near = Math.min(...g.map((s) => (isLegId(id) ? (s.r.near + s.r.far) / 2 : s.r.near)));
    // Vlastní díl z 3D šablony (rám, trubka) nic celé nezakryje – jeho obal je větší než on sám.
    const before = all.filter((d) => !g.includes(d) && !d.x.part && d.r.far <= near + 0.5);
    const hulls = before.map((d) => d.hull);
    const fixed = before.filter((d) => !opens(d.x.boardId)).map((d) => d.hull);
    // Dílec s otvorem (víc kusů) jen celý zakrytý a jedním obrysem s otvorem – švy kusů ne (připomínka A1).
    if (!hulls.length || !g.every((s) => covered(s.hull, hulls))) return [];
    if (face && !isLegId(id) && fixed.length && g.every((s) => covered(s.hull, fixed))) return [];
    const role = `skrytý dílec ${id}`;
    const one = (r: readonly Vec2[]): PlanePolygon[] => [{ outer: r, holes: [] }];
    const own =
      g[0]?.x.part &&
      solidsProjection(
        c.id,
        g.map((s) => s.x),
        f,
        s.range,
      ).flatMap((p) => p.shapes);
    const shapes = own || g.slice(1).reduce((acc, s) => unionAll(acc, one(s.hull)), one(g[0]?.hull ?? []));
    return shapes.flatMap((p) => [p.outer, ...p.holes]).map((r) => line([...r], pen, c.id, role, true));
  });
}

/**
 * Spotřebič v přihrádce za čelem nábytku (STAV-nabytek-spotrebice S2 6): tělesa spotřebiče celá zakrytá
 * čely skříně čárkovaně jako zakryté dílce (integrované čelo myčky, dvířka před troubou).
 */
function hiddenAppliances(
  model: Model,
  c: Cabinet,
  f: SectionFrame,
  s: Section,
  stroke: Stroke,
): Primitive[] {
  // Jen spotřebiče, které pohled ukazuje (vrstva Předměty, skrytí v pohledu, funkce grafiky).
  const hosted = sectionItems(model, s, hostedItems(model, c.id)).map((x) => x.it);
  if (!hosted.length) return [];
  const u = (p: Vec3) => at(f, p).u;
  const fronts = drawnSolids(model, c, f)
    .filter((x) => c.boards.some((b) => b.id === x.boardId && isFront(b)))
    .map((x) => ({ r: onSheet(f, x), hull: sheetHull(u, x) }))
    .filter((d) => inFront(f, d.r) && d.hull.length >= 3);
  return hosted.flatMap((it) =>
    sheetSolids(f, itemSolids(model, it)).flatMap((x) => {
      const r = onSheet(f, x);
      const hull = sheetHull(u, x);
      if (!inFront(f, r) || hull.length < 3) return [];
      const before = fronts.filter((d) => d.r.far <= r.near + 0.5).map((d) => d.hull);
      if (!before.length || !covered(hull, before)) return [];
      return [line(hull, stroke, it.id, 'skrytý spotřebič', true)];
    }),
  );
}

/** Poloměr značky kolíku a její odsazení od konce police (mm modelu). */
const PIN_R = 2.5;
const PIN_IN = 8;

/**
 * Kolíky nastavitelných polic (připomínka uživatele – police 2): kroužek pod oběma konci police, kterou je
 * vidět (za zavřenými dvířky ne) – rozliší nastavitelnou polici od pevné (konstrukční) v pohledu i řezu.
 */
function shelfPins(model: Model, c: Cabinet, f: SectionFrame, stroke: Stroke): Primitive[] {
  const u = (p: Vec3) => at(f, p).u;
  const solids = [...wholeBoards(drawnSolids(model, c, f)).values()].map((x) => ({
    x,
    r: onSheet(f, x),
    hull: sheetHull(u, x),
  }));
  const role = (id: string) => c.boards.find((b) => b.id === id);
  const doors = solids.filter((d) => {
    const b = role(d.x.boardId);
    return !!b && isFront(b) && inFront(f, d.r);
  });
  return solids.flatMap(({ x, r }) => {
    if (role(x.boardId)?.role !== 'shelfAdjustable' || !inFront(f, r)) return [];
    const before = doors.filter((d) => d.r.far <= r.near + 0.5).map((d) => d.hull);
    if (before.length && covered(sheetHull(u, x), before)) return [];
    return [r.u0 + PIN_IN, r.u1 - PIN_IN].map((u) => {
      const ring = Array.from({ length: 12 }, (_, i) => ({
        x: u + PIN_R * Math.cos((i * Math.PI) / 6),
        y: r.z0 - PIN_R + PIN_R * Math.sin((i * Math.PI) / 6),
      }));
      return line(ring, stroke, c.id, `kolík police ${x.boardId}`, true);
    });
  });
}

/** Značky jedné skříně v řezu a pohledu: otevírání dvířek, dílce za dvířky a kolíky nastavitelných polic. */
export function cabinetSectionMarks(
  model: Model,
  c: Cabinet,
  f: SectionFrame,
  s: Section,
  g: ElementGraphics,
): Primitive[] {
  const open = g.item('cabinet.viewOpening')?.stroke;
  const hidden = g.item('cabinet.viewHidden')?.stroke;
  const legs = cabinetLegs(model, c) ? g.item('cabinet.viewLegsHidden')?.stroke : undefined;
  const pins = g.item('cabinet.viewPins')?.stroke;
  const niche = g.item('cabinet.viewNiche')?.stroke;
  const glass = {
    glass: g.item('cabinet.viewGlass')?.stroke,
    mirror: g.item('cabinet.viewMirror')?.stroke,
  };
  const under = hidden || legs ? hiddenBoards(model, c, f, hidden, legs, s) : [];
  // Pohled shora: značky čela (otevírání, kolíky, sklo) se kreslí jen v čele a v řezu.
  if (f.turn !== undefined) return [...under, ...(hidden ? hiddenAppliances(model, c, f, s, hidden) : [])];
  return [
    ...glassMarks(model, c, f, glass, at),
    ...(pins ? shelfPins(model, c, f, pins) : []),
    ...(open ? doorMarks(model, c, f, open) : []),
    ...under,
    ...(hidden ? hiddenAppliances(model, c, f, s, hidden) : []),
    ...(niche ? nicheFrames(model, c, f, niche) : []),
  ];
}
