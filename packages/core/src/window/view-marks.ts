// Značky okna / dveří v pohledu, fasádě a pohledové části řezu (pokyn uživatele 2026-11-30, 2026-12-11):
// směr otevírání (čáry z rohů u pantů, vrchol u kliky, sklopné vrcholem nahoru, posuvné šipka; příznak `dashed`
// = od pozorovatele, čáru obou určí položka kresby – výchozí drobně čárkovaná) a kování (klika, madlo, koule) ve třech podrobnostech. Souřadnice
// v rovině okna (x, z nad spodkem otvoru); převod do výkresu a pera dělá volající. Kování jen na straně,
// kde je (okenní klika jen ze strany otvírání).
import type { Vec2 } from '../geometry/index.ts';
import { hasSash, slides, turnsSideways } from '../panel-grid/types.ts';
import { operationSymbol } from './elevation.ts';
import { sashInner, shapedGrid, viewedType, type ShapedPanel } from './outline.ts';
import type { FillPlace } from './place.ts';
import type { FillBody } from './prisms.ts';

/** Co značky potřebují: typ, rozměr a zrcadlení (okno ve stěně i ve střeše). */
type MarkBody = Pick<FillBody, 'type' | 'width' | 'height' | 'fill'>;

export interface ViewMark {
  /** `hrana tvaru` = vyznačená hrana sítě předmětu (section/mesh-section.ts). */
  readonly role: 'otvírání' | 'kování' | 'hrana tvaru' | 'lamela žaluzie';
  readonly points: readonly Vec2[];
  readonly closed: boolean;
  /** Čárkovaně (otvírání od pozorovatele). */
  readonly dashed: boolean;
  /** Položka kresby čáry (grafika na dílci nábytku); chybí = čára prvku. */
  readonly edge?: 'cabinet.viewGraphics';
}

export interface ViewMarkOptions {
  /** Pozorovatel stojí na straně bez otvírání (zvenku). */
  readonly outside: boolean;
  readonly opening: boolean;
  readonly hardware: boolean;
  /** Rozeta / štít kliky (položka window.viewRosette / door.viewRosette). */
  readonly rosette: boolean;
  /** Zámek (cylindrická vložka) pod klikou (položka window.viewLock / door.viewLock). */
  readonly lock: boolean;
  /** Jen hlavní směr otevírání (volba položky window.viewOpening). */
  readonly mainOnly?: boolean;
}

const rect = (x0: number, z0: number, x1: number, z1: number): Vec2[] => [
  { x: x0, y: z0 },
  { x: x1, y: z0 },
  { x: x1, y: z1 },
  { x: x0, y: z1 },
];

const circle = (x: number, z: number, r: number): Vec2[] =>
  Array.from({ length: 12 }, (_, i) => ({
    x: x + r * Math.cos((i * Math.PI) / 6),
    y: z + r * Math.sin((i * Math.PI) / 6),
  }));

/** Poloha kliky pole (strana proti závěsům, výška podle kování) – jako ve 3D (hardware-solids). */
export function handleAt(
  p: Pick<FillPlace, 'type'>,
  sp: ShapedPanel,
): { x: number; z: number; toHinge: 1 | -1 } {
  const r = sp.rect;
  const solid = sp.panel.fill === 'solid';
  const inset = p.type.frame.sash > 0 && !solid ? p.type.frame.sash / 2 : 70;
  const h = p.type.hardware.handleHeight;
  return {
    x: sp.panel.hinge === 'left' ? r.x1 - inset : r.x0 + inset,
    z: Math.min(r.z1 - 80, Math.max(r.z0 + 80, h > 0 ? h : (r.z0 + r.z1) / 2)),
    toHinge: sp.panel.hinge === 'left' ? -1 : 1,
  };
}

const mark = (points: Vec2[], closed = false): ViewMark => ({
  role: 'kování',
  points,
  closed,
  dashed: false,
});

/** Klika: páka, rozeta / štít a zámek podle položek kresby (výchozí: Studie jen páka, jemná i zámek). */
function lever(
  p: Pick<FillPlace, 'type'>,
  x: number,
  z: number,
  toHinge: number,
  down: boolean,
  o: Pick<ViewMarkOptions, 'rosette' | 'lock'>,
): ViewMark[] {
  const out = [
    mark(
      down
        ? [
            { x, y: z },
            { x, y: z - 130 },
          ]
        : [
            { x, y: z },
            { x: x + toHinge * 130, y: z },
          ],
    ),
  ];
  const plate = p.type.hardware.rosette === 'plate' ? 110 : 30;
  if (o.rosette && p.type.hardware.rosette !== 'none')
    out.push(mark(rect(x - 22, z - 25 - (plate - 30), x + 22, z + 25), true));
  if (o.lock && p.type.hardware.lock !== 'none') out.push(mark(circle(x, z - 90 - (plate - 30), 9), true));
  return out;
}

function panelHardware(p: MarkBody, sp: ShapedPanel, o: ViewMarkOptions): ViewMark[] {
  const h = p.type.hardware.handle;
  if (h === 'none' || !(turnsSideways(sp.panel.op) || slides(sp.panel.op))) return [];
  const { x, z, toHinge } = handleAt(p, sp);
  const door = p.type.kind === 'door';
  switch (h) {
    case 'window':
      return o.outside ? [] : lever(p, x, z, toHinge, true, o);
    case 'lever':
      return lever(p, x, z, toHinge, false, o);
    case 'knob':
      return o.outside ? [mark(circle(x, z, 28), true)] : lever(p, x, z, toHinge, false, o);
    case 'pull':
      return o.outside && door
        ? [mark(rect(x - 15, z - 400, x + 15, z + 400), true)]
        : lever(p, x, z, toHinge, false, o);
    case 'slide':
      return o.outside ? [] : [mark(rect(x - 15, z - 200, x + 15, z + 200), true)];
    default:
      return o.outside ? [] : [mark(rect(x - 15, z - 60, x + 15, z + 60), true)];
  }
}

/** Značky otevírání a kování okna v pohledu. */
export function viewMarks(p: MarkBody, o: ViewMarkOptions): ViewMark[] {
  const v = viewedType(p.type, p.fill.mirror, p.width, p.height);
  const out: ViewMark[] = [];
  for (const sp of shapedGrid(v).panels) {
    if (o.opening && hasSash(sp.panel.op)) {
      const sash = p.type.frame.sash > 0 && sp.panel.fill !== 'solid';
      const inner = sash ? sashInner(sp.polygon, p.type.frame.sash) : sp.polygon;
      const sym = operationSymbol(sp.panel, inner);
      // Volba stylu „jen hlavní směr“ (otevíravě-sklopné jen otevíravé), STAV-okna-dvere 43.
      const shown = o.mainOnly ? sym.slice(0, slides(sp.panel.op) ? sym.length : 1) : sym;
      const dashed = o.outside && !slides(sp.panel.op);
      for (const l of shown) out.push({ role: 'otvírání', points: l.points, closed: false, dashed });
    }
    if (o.hardware) out.push(...panelHardware(p, sp, o));
  }
  return out;
}
