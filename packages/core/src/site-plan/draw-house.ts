// Stavba v situaci a kóty odstupů od hranic řešeného pozemku (navrh-situace 6.4, 6.7).
import { decimalText } from '../geometry/round.ts';
import type { PlanBox } from './frame.ts';
import { drawMarker } from '../dimension/marker.ts';
import { readableAngle } from '../dimension/layout-text.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import { mul, norm, sub, vec, type Vec2 } from '../geometry/index.ts';
import { viewDimensionSettings } from '../dimension/look.ts';
import { numberOption, type SiteCtx } from './draw-context.ts';
import { cover } from './draw-parcels.ts';
import { HOUSE_NUMBER, siteHouse, zeroLevel } from './house.ts';
import { setbacks } from './setbacks.ts';

export function house({ m, g, view, gx, text: k }: SiteCtx): Primitive[] {
  const h = siteHouse(m, g);
  if (!h) return [];
  const [line, area] = [gx.item('site.house'), gx.item('site.houseFill')];
  const label = line && gx.item('site.houseNumber');
  const size = numberOption(label, 'size', 2.5);
  const source = { role: 'stavba' };
  const text = (dy: number, t: string, heightMm: number, bold: boolean): Primitive => ({
    kind: 'text',
    at: vec(h.center.x, h.center.y + dy * k * view.scale),
    text: t,
    heightMm: heightMm * k,
    angle: 0,
    ...(bold && { bold }),
    color: label?.stroke.color ?? gx.effect.lineColor,
    source,
  });
  const level = label?.options['zero'] !== false && zeroLevel(m);
  const full = `±0,000 = ${level}`;
  // Do malé stavby se vejde jen výška sama.
  const room = (h.box.max.x - h.box.min.x) / view.scale;
  const zero = level && (textWidth(full, 0.8 * size * k) < room ? full : level);
  return [
    ...(area ? h.outlines.map((o) => cover(o, area.stroke.color)) : []),
    ...(line
      ? h.outlines.map((o): Primitive => ({ kind: 'line', points: o, closed: true, stroke: line.stroke, source }))
      : []),
    ...(label ? [text(zero ? 0.68 * size : 0, HOUSE_NUMBER, size, true)] : []),
    ...(label && zero ? [text(-0.76 * size, zero, 0.8 * size, false)] : []),
  ]; // prettier-ignore
}

/** „9,00“ */
export const metres = (mm: number) => decimalText(mm / 1000, 2);

/** Místo kolem kót odstupů, kam se názvy nepíšou. */
export function setbackBoxes({ m, g, view, gx, text: big }: SiteCtx): PlanBox[] {
  const item = gx.item('site.setback');
  const pad = (numberOption(item, 'size', 2) * big + 0.6) * view.scale;
  return (item ? setbacks(m, g).list : []).map(({ from, to }) => ({
    min: vec(Math.min(from.x, to.x) - pad, Math.min(from.y, to.y) - pad),
    max: vec(Math.max(from.x, to.x) + pad, Math.max(from.y, to.y) + pad),
  }));
}

export function setbackDims({ m, g, view, gx, text: big }: SiteCtx): Primitive[] {
  const item = gx.item('site.setback');
  if (!item) return [];
  const set = viewDimensionSettings(m.display, view);
  const [k, h] = [view.scale, numberOption(item, 'size', 2) * big];
  const source = { role: 'odstup od hranice' };
  return setbacks(m, g).list.flatMap(({ from, to, distance }): Primitive[] => {
    const dir = norm(sub(to, from));
    const mid: Vec2 = vec((from.x + to.x) / 2, (from.y + to.y) / 2);
    const angle = readableAngle(dir);
    const up = mul(vec(-Math.sin(angle), Math.cos(angle)), (h / 2 + 0.6) * k);
    const marks = [from, to].flatMap((at) =>
      drawMarker(set.marker, { at, dir, mid }, set.markerSize * k, item.stroke, source),
    );
    return [
      { kind: 'line', points: [from, to], closed: false, stroke: item.stroke, source },
      ...marks,
      { kind: 'text', at: vec(mid.x + up.x, mid.y + up.y), text: metres(distance), heightMm: h, angle, color: item.stroke.color, source },
    ]; // prettier-ignore
  });
}
