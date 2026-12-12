// Okna a dveře proříznuté rovinou řezu – kresba (katalog okna-dveře 20, STAV-rezy „Rozhodl Code“ okna
// v řezu; výchozí hodnoty formuláře docs/formular-okna-dvere*.json, sloupec řez). Pera, barva a typ čáry jen
// z funkce grafiky otvoru (základ 11): průřez rámu, příček, dveřního křídla a prahu perem řezu, křídlo, sklo,
// parapety a zábradlí perem pohledu. Hrubá: obdélník hloubky rámu a osa skla. Střední: průřezy, sklo čarou.
// Jemná: sklo jako balík (obrys tloušťky zasklení). Díly za rovinou = pohledové hrany se zakrytím.
import { planePolygon, type PlanePolygon } from '../covering/polygon.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingFacts } from '../opening/draw.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { partVisible } from '../style/parts.ts';
import type { Detail } from '../style/types.ts';
import { detailOf } from '../view/effective.ts';
import { fillSectionCut, type FillSectionCut, type FillSlice } from '../window/section-cut.ts';
import { DRIP } from '../window/sill.ts';
import type { ProjItem } from './draw-fills.ts';
import type { SectionFrame } from './frame.ts';
import { occluder, type Occluder } from './occlude.ts';
import type { Section } from './types.ts';

export interface FillCutItem {
  readonly elementId: Id;
  readonly g: ElementGraphics;
  readonly cut: FillSectionCut;
  readonly detail: Detail;
  readonly sills: boolean;
}

/** Okna a dveře ve zobrazených stěnách, které rovina řezu protíná (jen řez, pohled nic neřeže). */
export function fillCutItems(
  m: Model,
  s: Section,
  walls: readonly { wall: { id: Id } }[],
  f: SectionFrame,
  log?: SkipLog,
): FillCutItem[] {
  if (s.kind !== 'section') return [];
  const ids = new Set(walls.map((w) => w.wall.id));
  const detail = detailOf(m.display, s);
  const sills = partVisible(m.display, s, 'window.sills');
  return Object.values(m.openings).flatMap(
    each(log, 'opening', (o): FillCutItem[] => {
      if (!o.fill || !ids.has(o.hostId)) return [];
      const g = resolveGraphics(m.display, s, openingFacts(o));
      const cut = g.effect.visible ? fillSectionCut(m, o, f) : null;
      return cut ? [{ elementId: o.id, g, cut, detail, sills }] : [];
    }),
  );
}

const SILLS = new Set<FillSlice['role']>(['innerSill', 'outerSill']);
const shown = (it: FillCutItem) => (x: FillSlice) => it.sills || !SILLS.has(x.role);

/** Díly za rovinou jako pohledová plocha okna v hloubce 0 (začínají v rovině řezu). */
export function fillFarItems(items: readonly FillCutItem[]): ProjItem[] {
  return items
    .filter((it) => it.detail !== 'coarse' && it.cut.far.length)
    .map((it) => ({
      elementId: it.elementId,
      depth: 0,
      shapes: it.cut.far.flatMap((r): PlanePolygon[] => planePolygon(r)),
      g: it.g,
    }));
}

/** Průřezy dílů zakryjí pohledové hrany za nimi (sklo ne – je průhledné). */
export function fillCutOccluders(items: readonly FillCutItem[]): Occluder[] {
  return items.flatMap((it) => {
    if (it.detail === 'coarse') return [occluder(`řez:${it.elementId}`, -1, [it.cut.symbol.box])];
    const rings = it.cut.slices.filter((x) => x.role !== 'glass' && shown(it)(x)).map((x) => x.ring);
    return rings.length ? [occluder(`řez:${it.elementId}`, -1, rings)] : [];
  });
}

const ROLE: Record<FillSlice['role'], string> = {
  frame: 'rám v řezu',
  bar: 'sloupek v řezu',
  sash: 'křídlo v řezu',
  glass: 'sklo v řezu',
  leaf: 'dveřní křídlo v řezu',
  threshold: 'práh v řezu',
  railing: 'zábradlí v řezu',
  hardware: 'kování',
  sill: 'parapet v řezu',
  innerSill: 'vnitřní parapet v řezu',
  outerSill: 'vnější parapet v řezu',
  cover: 'krycí profil v řezu',
  lining: 'obložení v řezu',
};
const CUT_PEN = new Set<FillSlice['role']>(['frame', 'bar', 'leaf', 'threshold']);

const line = (id: Id, points: readonly Vec2[], stroke: Stroke, role: string, closed = false): Primitive => ({
  kind: 'line',
  points: [...points],
  closed,
  stroke,
  source: { elementId: id, role },
});

/** Čára osy skla: střed průřezu skla po celé výšce. */
function glassAxis(r: readonly Vec2[]): Vec2[] {
  const us = r.map((q) => q.x);
  const zs = r.map((q) => q.y);
  const u = (Math.min(...us) + Math.max(...us)) / 2;
  return [
    { x: u, y: Math.min(...zs) },
    { x: u, y: Math.max(...zs) },
  ];
}

function drawItem(it: FillCutItem): Primitive[] {
  const id = it.elementId;
  const g = it.g.effect;
  const cut: Stroke = { pen: g.cutPen, color: g.lineColor, lineType: g.lineType };
  const thin: Stroke = { pen: g.projectionPen, color: g.lineColor, lineType: g.lineType };
  if (it.detail === 'coarse')
    return [
      line(id, it.cut.symbol.box, thin, 'okno v řezu', true),
      line(id, it.cut.symbol.axis, thin, ROLE.glass),
    ];
  const out = it.cut.slices.filter(shown(it)).map((x) => {
    if (x.role === 'glass' && it.detail === 'medium') return line(id, glassAxis(x.ring), thin, ROLE.glass);
    return line(id, x.ring, CUT_PEN.has(x.role) ? cut : thin, ROLE[x.role], true);
  });
  if (it.sills)
    for (const d of it.cut.drip) out.push(line(id, [d, { x: d.x, y: d.y - DRIP }], thin, 'okapnička'));
  return out;
}

/** Kresba oken a dveří proříznutých rovinou řezu. */
export const drawFillCuts = (items: readonly FillCutItem[]): Primitive[] => items.flatMap(drawItem);
