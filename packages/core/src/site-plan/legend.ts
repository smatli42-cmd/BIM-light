// Legenda situace (navrh-situace 6.7, S2 bod 5): řádky se skládají z toho, co je v pohledu právě vidět, takže vypnutý
// podklad zmizí i z ní. Tabulku i kresbu na výkrese dává společný mechanismus výkazů (základ 8).
import type { Stroke } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import type { ParcelRole } from '../terrain/types.ts';
import type { View } from '../view/types.ts';
import { viewBackdrops } from './backdrops.ts';
import { numberOption, seeThrough, siteGraphics } from './draw-context.ts';
import { contourStep } from './draw-map.ts';
import { planFrame } from './frame.ts';
import { HOUSE_NUMBER, siteHouse } from './house.ts';
import { BOUNDARIES, CADASTRE, CONTOURS, PLOTS, type DrawnBackdrop } from './types.ts';

export interface LegendRow {
  readonly key: string;
  readonly label: string;
  /** Vzorek plochy; chybí = vzorek čáry. */
  readonly fill?: { readonly color: string; readonly transparency: number };
  readonly stroke?: Stroke;
}

const PLOT_LABEL: Readonly<Record<ParcelRole, string>> = {
  subject: 'řešený pozemek',
  affected: 'dotčený pozemek',
  neighbour: 'sousední pozemek',
};
const FILL = {
  subject: 'site.subjectFill',
  affected: 'site.affectedFill',
  neighbour: 'site.neighbourFill',
} as const;
const LINE = { subject: 'site.subject', affected: 'site.affected', neighbour: 'site.neighbour' } as const;

type Look = ReturnType<typeof siteGraphics>;

function plotRow(gx: Look, role: ParcelRole, on: (id: DrawnBackdrop) => boolean): LegendRow | null {
  const base = { key: role, label: PLOT_LABEL[role] };
  const own = gx.item(LINE[role])?.stroke;
  const fill = on(PLOTS) ? gx.item(FILL[role]) : null;
  if (fill) {
    const stroke = own ?? gx.item('site.boundary')?.stroke;
    const transparency = seeThrough(numberOption(fill, 'cover', 10));
    return { ...base, fill: { color: fill.stroke.color, transparency }, ...(stroke && { stroke }) };
  }
  const shown = own && (on(BOUNDARIES) || (role === 'subject' && on(PLOTS)));
  // Řešený pozemek i bez barvy jako rámeček: na výkrese je to obrys.
  return shown ? { ...base, stroke: own, ...(role === 'subject' && { fill: { color: own.color, transparency: 100 } }) } : null; // prettier-ignore
}

/** Řádky legendy pohledu Situace shora dolů. */
export function siteLegend(m: Model, view: View): LegendRow[] {
  const gx = siteGraphics(m, view);
  const visible = new Set(viewBackdrops(m, view).flatMap((b) => (b.visible ? [b.id] : [])));
  const on = (id: DrawnBackdrop) => visible.has(id);
  const g = planFrame(m.project.georef, view.sitePlan);
  const rows: (LegendRow | null | undefined)[] = [];
  const has = (role: ParcelRole) => !!m.site?.parcels.some((p) => p.role === role);
  const line = (key: string, item: string, label: string) => {
    const stroke = gx.item(item as Parameters<Look['item']>[0])?.stroke;
    rows.push(stroke && { key, label, stroke });
  };
  const plot = (role: ParcelRole) => has(role) && rows.push(plotRow(gx, role, on));
  plot('subject');
  const [outline, area] = [gx.item('site.house')?.stroke, gx.item('site.houseFill')];
  if (siteHouse(m, g) && (outline || area)) {
    const name = view.sitePlan?.preset === 'c3' ? 'novostavba' : 'navrhovaná stavba';
    const label = gx.item('site.houseNumber') ? `${name} ${HOUSE_NUMBER}` : name;
    rows.push({ key: 'house', label, ...(area && { fill: { color: area.stroke.color, transparency: 0 } }), ...(outline && { stroke: outline }) }); // prettier-ignore
  }
  plot('affected');
  plot('neighbour');
  if (on(BOUNDARIES)) line('boundary', 'site.boundary', 'hranice parcel');
  const building = on(CADASTRE) ? gx.item('site.building') : null;
  if (building && m.site?.cadastre?.buildings.length)
    rows.push({
      key: 'building',
      label: 'budovy podle katastru',
      fill: {
        color: building.stroke.color,
        transparency: seeThrough(numberOption(building, 'cover', 34)),
      },
    });
  if (on(CONTOURS))
    line('contour', 'site.contour', `vrstevnice po ${String(contourStep({ gx })).replace('.', ',')} m`);
  return rows.filter((r) => !!r);
}
