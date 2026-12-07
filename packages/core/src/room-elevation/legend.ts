// Legenda výkresu obkladu (prvky stavby 9): pod výkresem řádek za každý typ úpravy v pohledu – název,
// formát, spára, plocha v pohledu (m²), počty dlaždic (celé + řezané, úzké řezy); vysvětlivky značek.
// Počty jsou z téhož spárořezu jako výkaz dlaždic (covering/tiles.ts), jen za plochy v tomto pohledu.
import type { Primitive } from '../drawing/primitives.ts';
import { tileCounts } from '../covering/tiles.ts';
import type { Model } from '../model/types.ts';
import { areaM2 } from '../room/queries.ts';
import type { PanelCtx } from './draw-panel.ts';
import type { RoomElevationPanel } from './panels.ts';

const m2 = (mm2: number) => `${areaM2(mm2).toFixed(2).replace('.', ',')} m²`;

/** Řádky legendy pro typy použité v panelech (pořadí podle prvního výskytu). */
export function legendLines(model: Model, panels: readonly RoomElevationPanel[], joints: boolean): string[] {
  const surfaces = panels.flatMap((p) => p.surfaces).filter((s) => s.typeId);
  const counts = new Map(tileCounts(panels.flatMap((p) => p.tilings)).map((t) => [t.typeId, t]));
  const ids = [...new Set(surfaces.map((s) => s.typeId as string))];
  const lines = ids.flatMap((id) => {
    const t = model.coveringTypes[id];
    if (!t) return [];
    const area = surfaces.filter((s) => s.typeId === id).reduce((a, s) => a + s.area, 0);
    const c = counts.get(id);
    if (!t.tile || !c) return [`${t.name} – ${m2(area)}`];
    const narrow = c.narrow ? `, úzké řezy ${c.narrow}` : '';
    return [
      `${t.name} – ${t.tile.width}×${t.tile.height} mm, spára ${t.tile.joint} mm, ${m2(area)}, ` +
        `celé ${c.whole} + řezané ${c.cut}${narrow}`,
    ];
  });
  if (!lines.length) return [];
  const notes = joints
    ? ['Křížek s kroužkem = počátek spárořezu, výplň = úzký řez (pod třetinu dlaždice).']
    : [];
  return ['Legenda úprav povrchů', ...lines, ...notes];
}

/** Legenda jako texty zarovnané vlevo od bodu (x, y) dolů. */
export function drawLegend(c: PanelCtx, lines: readonly string[], x: number, y: number): Primitive[] {
  const h = c.paper.roomText;
  const step = h * c.paper.roomLineSpacing * c.scale;
  return lines.map((text, i) => ({
    kind: 'text',
    at: { x, y: y - i * step },
    text,
    heightMm: i === 0 ? c.paper.roomNumberText : h,
    angle: 0,
    align: 'left',
    ...(i === 0 ? { bold: true } : {}),
    color: c.look.annotation.lineColor,
    source: { elementId: c.view.id, role: 'legenda' },
  }));
}
