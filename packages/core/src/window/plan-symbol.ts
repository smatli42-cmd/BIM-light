// Půdorysná značka okna podle vzoru uživatele 2026-12-10 (`docs/STAV-okna-dvere.md`, akceptační list
// „Značky oken“): vše tenkými čarami. Rám = obdélník šířka × hloubka rámu u každého ostění (výchozí 50 × 50),
// sloupek stejně; křídlo posunuté o půl hloubky rámu dovnitř a o půl šířky rámu / sloupku pod rám, profil
// křídla svislou čárou, sklo = osa křídla. U štulpu (sloupek 0) se křídla potkají v dělicí čáře. Otevírání
// čárkovaně („V“: od závěsu k otevřenému rohu křídla a zpět k zavřenému), klička u volné strany křídla.
// Sklopné a otvíravě-sklopné křídlo navíc čárkovaný obdélník vyklopení (obrázek uživatele, Rozhodl Code 39).
// Pera a typ čáry jen z funkce grafiky (Ctx, čára položky window.planOpening).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { hasSash, slides, turnsSideways } from '../panel-grid/types.ts';
import { profileOf } from './cut.ts';
import type { ShapedGrid, ShapedPanel } from './outline.ts';
import { box, DEFAULT_SWING, line, panelMarks, type Ctx, type XV } from './plan-marks.ts';
import { bodyPoint } from './place.ts';
import { sillOutlines, sillRing, sillSideOf } from './sill.ts';

/** Úhel otevřeného křídla ve značce (vzor ~20°). */
export const SWING_ANGLE = (20 * Math.PI) / 180;
/** Počet úseček obloučku otevírání. */
const SWING_STEPS = 8;
/** Klička ve značce: šířka a délka obdélníku (mm, vzor). */
export const HANDLE_SIZE = { width: 16, length: 32 } as const;

export interface SymbolOptions {
  /** Výška řezu nad spodkem otvoru (mm) – sloupky a pole, které rovina protíná. */
  readonly cutZ: number;
  /** Křídla (položka window.planSash, Projekt); bez nich jen rám a sklo v ose rámu (Studie). */
  readonly sash: boolean;
  readonly hardware: boolean;
  readonly sills: boolean;
  /** Čára naznačení otevírání (položka window.planOpening); null = skrytá. */
  readonly opening: Stroke | null;
  /** Vyklápění (položka window.planTilt): čára a hloubka (mm, 0 = jako pootevřené křídlo); null = skryté. */
  readonly tilt?: { readonly stroke: Stroke; readonly depth: number } | null;
  /** Čára rámu a sloupků (položka window.planFrame); null = nekreslí se. */
  readonly frame: Stroke | null;
  /** Čára skla (položka window.planGlass); null = nekreslí se. */
  readonly glass: Stroke | null;
}

/** Dveřní a posuvná pole v typu okna: oblouk 90°, bez profilů křídel. */
const MARKS = { swing: DEFAULT_SWING, sash: null } as const;

/** Sklápí se pole dovnitř (závěsy dole)? */
const tilts = (op: ShapedPanel['panel']['op']): boolean => op === 'tilt' || op === 'tilt-turn';

const EPS = 0.5;

/** Geometrie značky v (x, v): rám, křídlo a sklo v hloubce. */
interface Geo {
  readonly W: number;
  readonly fw: number;
  readonly d0: number;
  readonly d1: number;
  readonly sash: number;
  /** Líc křídla u rámu a vnitřní líc křídla. */
  readonly sv0: number;
  readonly sv1: number;
  /** Sloupky v rovině řezu (x0, x1). */
  readonly bars: readonly (readonly [number, number])[];
}

function geoOf(c: Ctx, grid: ShapedGrid, cutZ: number): Geo {
  const t = c.p.type;
  const fd = t.frame.depth;
  const d0 = c.p.frameDepth;
  const bars = grid.layout.bars
    .filter((b) => b.dir === 'cols' && b.rect.z0 <= cutZ && b.rect.z1 >= cutZ)
    .map((b) => [b.rect.x0, b.rect.x1] as const);
  const sv0 = d0 + fd / 2;
  return {
    W: c.p.width,
    fw: t.frame.width,
    d0,
    d1: d0 + fd,
    sash: t.frame.sash > 0 ? t.frame.sash : t.frame.width,
    sv0,
    sv1: sv0 + fd,
    bars,
  };
}

/** Šířka rámu / sloupku, na který pole u hrany x dosedá (0 = štulp, pole se potká se sousedním). */
function memberAt(g: Geo, x: number): number {
  if (Math.abs(x - g.fw) < EPS || Math.abs(x - (g.W - g.fw)) < EPS) return g.fw;
  const bar = g.bars.find(([a, b]) => Math.abs(a - x) < EPS || Math.abs(b - x) < EPS);
  return bar ? bar[1] - bar[0] : 0;
}

const hline = (c: Ctx, x0: number, x1: number, v: number, role: string, st?: Stroke) =>
  line(
    c,
    [
      [x0, v],
      [x1, v],
    ],
    role,
    st,
  );
const vline = (c: Ctx, x: number, v0: number, v1: number, role: string) =>
  line(
    c,
    [
      [x, v0],
      [x, v1],
    ],
    role,
  );

/** Rozsah křídla po šířce: pod rám / sloupek o polovinu jeho šířky. */
function sashSpan(g: Geo, sp: ShapedPanel): [number, number] {
  const { x0, x1 } = sp.rect;
  return [x0 - memberAt(g, x0) / 2, x1 + memberAt(g, x1) / 2];
}

/** Křídlo: líc u rámu, boky (pod rámem schované), vnitřní líc, profily a sklo v ose křídla. */
function sash(c: Ctx, g: Geo, sp: ShapedPanel): Primitive[] {
  const { x0, x1 } = sp.rect;
  const [sx0, sx1] = sashSpan(g, sp);
  const side = (x: number, member: number) => vline(c, x, member > 0 ? g.d1 : g.sv0, g.sv1, 'křídlo');
  const [px0, px1] = [sx0 + g.sash, sx1 - g.sash];
  const out = [
    hline(c, x0, x1, g.sv0, 'křídlo'),
    side(sx0, memberAt(g, x0)),
    side(sx1, memberAt(g, x1)),
    hline(c, sx0, sx1, g.sv1, 'křídlo'),
  ];
  if (px0 < px1) out.push(vline(c, px0, g.sv0, g.sv1, 'křídlo'), vline(c, px1, g.sv0, g.sv1, 'křídlo'));
  out.push(hline(c, Math.max(x0, Math.min(px0, x1)), Math.min(x1, Math.max(px1, x0)), g.d1, 'sklo'));
  return out;
}

/** Otevírání čárkovaně: závěs → otevřený volný roh → obloučkem se středem v závěsu k zavřenému rohu (vzor „V“). */
function swing(c: Ctx, g: Geo, sp: ShapedPanel, v: number, st: Stroke): Primitive {
  const [sx0, sx1] = sashSpan(g, sp);
  const left = sp.panel.hinge === 'left';
  const hx = left ? sx0 : sx1;
  const w = sx1 - sx0;
  const dir = left ? 1 : -1;
  const arc: XV[] = Array.from({ length: SWING_STEPS + 1 }, (_, i) => {
    const a = (SWING_ANGLE * (SWING_STEPS - i)) / SWING_STEPS;
    return [hx + dir * w * Math.cos(a), v + w * Math.sin(a)];
  });
  return line(c, [[hx, v], ...arc], 'otevírání', st);
}

/** Vyklopení: obdélník přes šířku křídla od líce `v` do hloubky z volby, jinak jako pootevřené křídlo. */
function tiltBox(c: Ctx, g: Geo, sp: ShapedPanel, v: number, t: NonNullable<SymbolOptions['tilt']>) {
  const [sx0, sx1] = sashSpan(g, sp);
  const depth = t.depth > 0 ? t.depth : (sx1 - sx0) * Math.sin(SWING_ANGLE);
  return box(c, sx0, sx1, v, v + depth, 'vyklápění', t.stroke);
}

/** Pasivní křídlo štulpu: volná strana na štulpu proti otvíravému sousedovi; klika jen na aktivním (pravém). */
function passive(g: Geo, sp: ShapedPanel, all: readonly ShapedPanel[]): boolean {
  if (sp.panel.hinge !== 'left' || memberAt(g, sp.rect.x1) > 0) return false;
  return all.some(
    (o) =>
      o !== sp &&
      Math.abs(o.rect.x0 - sp.rect.x1) < EPS &&
      turnsSideways(o.panel.op) &&
      o.panel.hinge === 'right',
  );
}

/** Klička: malý obdélník na vnitřním líci křídla uprostřed profilu u volné strany. */
function handle(c: Ctx, g: Geo, sp: ShapedPanel): Primitive {
  const [sx0, sx1] = sashSpan(g, sp);
  const x = sp.panel.hinge === 'left' ? sx1 - g.sash / 2 : sx0 + g.sash / 2;
  const h = HANDLE_SIZE.width / 2;
  return box(c, x - h, x + h, g.sv1, g.sv1 + HANDLE_SIZE.length, 'kování');
}

/** Pole: pevné sklo v rámu, nebo křídlo s otevíráním a kličkou. */
function panelSymbol(c: Ctx, g: Geo, sp: ShapedPanel, all: readonly ShapedPanel[], o: SymbolOptions) {
  const op = sp.panel.op;
  const { x0, x1 } = sp.rect;
  if (op === 'door' || op === 'door-slide') return panelMarks(c, sp, g.d0, g.d1, MARKS);
  if (!hasSash(op) || !o.sash) {
    const out = [hline(c, x0, x1, (g.d0 + g.d1) / 2, 'sklo')];
    if (o.sash) out.push(hline(c, x0, x1, g.d0, 'rám'), hline(c, x0, x1, g.d1, 'rám'));
    if (!o.sash && turnsSideways(op) && o.opening) out.push(swing(c, g, sp, g.d1, o.opening));
    if (!o.sash && tilts(op) && o.tilt) out.push(tiltBox(c, g, sp, g.d1, o.tilt));
    return out;
  }
  const out = sash(c, g, sp);
  if (turnsSideways(op) && o.opening) out.push(swing(c, g, sp, g.sv1, o.opening));
  if (tilts(op) && o.tilt) out.push(tiltBox(c, g, sp, g.sv1, o.tilt));
  if (turnsSideways(op) && o.hardware && c.p.type.hardware.handle !== 'none' && !passive(g, sp, all))
    out.push(handle(c, g, sp));
  if (slides(op))
    out.push(...panelMarks(c, sp, g.d0, g.d1, MARKS).filter((m) => m.source.role === 'šipka posunu'));
  return out;
}

/** Čáry v obou lících stěny přes otvor (vzor): šířka otvoru v líci podle ostění. */
function faces(c: Ctx): Primitive[] {
  const pr = profileOf(c.p);
  return [0, c.p.thickness].map((v) => {
    const d = pr.delta(v);
    return hline(c, -d.left, c.p.width + d.right, v, 'líc v otvoru');
  });
}

/** Parapety: část před lícem stěny (šířka podle ostění u líce, přesah do stran zvlášť vně / uvnitř); oblouk = obrys z jádra. */
function sills(c: Ctx): Primitive[] {
  return sillOutlines(c.p).map((s) => {
    const arc = c.p.wall.path.kind === 'arc' && Math.abs(c.p.wall.path.bulge) > 1e-9;
    const face = s.side === 'inner' ? c.p.thickness : 0;
    const ext = sillSideOf(c.p.type, s.side);
    const atFace = s.atFace ?? [bodyPoint(c.p, -ext, face), bodyPoint(c.p, c.p.width + ext, face)];
    return {
      kind: 'line' as const,
      points: arc ? sillRing(s) : [...atFace, ...[...s.front].reverse()],
      closed: true,
      stroke: c.thin,
      source: { elementId: c.id, role: s.side === 'inner' ? 'vnitřní parapet' : 'vnější parapet' },
    };
  });
}

/** Rám, sloupky a sklo čarou svých položek kresby (window.planFrame / planGlass); skrytá položka se nekreslí. */
function restroke(prims: readonly Primitive[], o: SymbolOptions): Primitive[] {
  const of = (role: string): Stroke | null | undefined =>
    role === 'rám' || role === 'sloupek' ? o.frame : role === 'sklo' ? o.glass : undefined;
  return prims.flatMap((p) => {
    const st = of(p.source.role);
    if (st === undefined || p.kind !== 'line') return [p];
    return st ? [{ ...p, stroke: st }] : [];
  });
}

/** Značka okna v rovině řezu (bez popisky a zábradlí – plan-draw.ts). */
export function windowSymbol(c: Ctx, grid: ShapedGrid, o: SymbolOptions): Primitive[] {
  const g = geoOf(c, grid, o.cutZ);
  const cutPanels = grid.panels.filter((sp) => sp.rect.z0 <= o.cutZ && sp.rect.z1 >= o.cutZ);
  const panels = cutPanels.length ? cutPanels : grid.panels.filter((sp) => sp.rect.z0 <= 1);
  return restroke(
    [
      ...faces(c),
      box(c, 0, g.fw, g.d0, g.d1, 'rám'),
      box(c, g.W - g.fw, g.W, g.d0, g.d1, 'rám'),
      ...g.bars.map(([a, b]) => box(c, a, b, g.d0, g.d1, 'sloupek')),
      ...(o.sills ? sills(c) : []),
      ...panels.flatMap((sp) => panelSymbol(c, g, sp, panels, o)),
    ],
    o,
  );
}
