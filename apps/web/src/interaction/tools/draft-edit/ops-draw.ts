// Kreslení 2D kresby zadávané body a kliky na položky (ED3; AutoCAD ARC › Pokračovat, CIRCLE › TTR, LINE
// tečna – tečna, POLYGON, ELLIPSE, SPLINE, HATCH › Vybrat body). Běží v motoru úprav, takže platí na každé
// ploše s kresbou (standard ručního kreslení 2.13: klik → živý náhled → klik nebo číslo + Enter).
import { arcSweep, distanceToShape, openEnd, tangentArc, type Vec2 } from '@bim-light/core';
import type { EditCmd, EditInput, EditOp, OpView } from './op-types.ts';

const pick = (hint: string) => ({ kind: 'pick' as const, hint });
const point = (hint: string) => ({ kind: 'point' as const, hint });
const xy = (p: Vec2) => ({ x: p.x, y: p.y });
const pt = (v: OpView, i: number) => (v.inputs[i] as EditInput).point;
const DEG = 180 / Math.PI;

/** Konec položky, na který tečný oblouk naváže; null = položka nemá volný konec. */
function endOf(v: OpView) {
  const i = v.inputs[0];
  const d = v.draft(i?.id ?? null);
  if (!i || !d) return null;
  try {
    return openEnd(d, i.point);
  } catch {
    return null;
  }
}

export const ARC_TANGENT: EditOp = {
  steps: () => [
    pick('Tečný oblouk: klikni u konce čáry, oblouku nebo křivky, na který oblouk naváže'),
    point('Tečný oblouk: konec klikem; nebo Poloměr, Tab Úhel (+ doleva) a Enter'),
  ],
  fields: (v) => (v.inputs.length ? ['Poloměr', 'Úhel'] : null),
  rules: ['positive', 'nonzero'],
  live(v, next) {
    const e = endOf(v);
    const a = e && tangentArc(e.at, e.dir, next.point);
    if (!e || !a) return [null, null];
    const left = (a.center.x - e.at.x) * -e.dir.y + (a.center.y - e.at.y) * e.dir.x > 0;
    return [a.radius, arcSweep(a.start, a.end) * DEG * (left ? 1 : -1)];
  },
  command(v, next): EditCmd | null {
    const i = v.inputs[0];
    if (!i?.id) return null;
    const base = { from: i.id, near: xy(i.point) };
    if (v.typed(0) && v.typed(1))
      return { name: 'draft.arcTangent', params: { ...base, radius: v.num(0), angleDeg: v.num(1) } };
    return { name: 'draft.arcTangent', params: { ...base, end: xy(next.point) } };
  },
};

/** Poloměr TTR podle kurzoru: vzdálenost od první položky. */
function ttrRadius(v: OpView, next: EditInput): number | null {
  const d = v.draft(v.inputs[0]?.id ?? null);
  return d && v.inputs.length >= 2 ? distanceToShape(d.shape, next.point) : null;
}

export const CIRCLE_TTR: EditOp = {
  steps: () => [
    pick('Kružnice TTR: klikni na první čáru, oblouk nebo kružnici (u místa dotyku)'),
    pick('Kružnice TTR: klikni na druhou'),
    point('Kružnice TTR: poloměr tažením od první položky; klik, nebo číslo + Enter'),
  ],
  fields: (v) => (v.inputs.length >= 2 ? ['Poloměr'] : null),
  live: (v, next) => [ttrRadius(v, next)],
  command(v, next) {
    const [a, b] = v.inputs;
    const radius = v.typed(0) ? v.num(0) : ttrRadius(v, next);
    if (!a?.id || !b?.id || !radius) return null;
    return {
      name: 'draft.circleTangent',
      params: { to: [a.id, b.id], near: [xy(a.point), xy(b.point)], radius },
    };
  },
};

export const LINE_TT: EditOp = {
  steps: () => [
    pick('Tečna – tečna: klikni na první kružnici nebo oblouk u místa dotyku'),
    pick('Tečna – tečna: klikni na druhou (vnější / vnitřní tečna podle míst kliknutí)'),
  ],
  command(v, next) {
    const a = v.inputs[0];
    if (!a?.id || !next.id) return null;
    return {
      name: 'draft.lineTangent',
      params: { a: a.id, b: next.id, nearA: xy(a.point), nearB: xy(next.point) },
    };
  },
};

export const POLYGON: EditOp = {
  options: { O: 'opsaný kružnici (jinak vepsaný)' },
  steps: (v) => [
    point(`Mnohoúhelník (${v.num(0) ?? 6} stran – číslo + Enter změní): klikni na střed`),
    point('Mnohoúhelník: poloměr a natočení kurzorem; klik, nebo Tab poloměr + Enter (O = opsaný)'),
  ],
  fields: () => ['Stran', 'Poloměr'],
  rules: [{ min: 3, max: 1024 }, 'positive'],
  defaults: [6, null],
  remember: true,
  live: (v, next) => [
    v.num(0) ?? 6,
    v.inputs.length ? Math.hypot(next.point.x - pt(v, 0).x, next.point.y - pt(v, 0).y) : null,
  ],
  command(v, next) {
    if (!v.inputs.length) return null;
    const center = pt(v, 0);
    const radius = v.typed(1) ? v.num(1) : Math.hypot(next.point.x - center.x, next.point.y - center.y);
    if (!radius) return null;
    return {
      name: 'draft.polygon',
      params: {
        ...v.create(),
        center: xy(center),
        radius,
        sides: Math.round(v.num(0) ?? 6),
        inscribed: !v.opt.has('O'),
        toward: xy(next.point),
      },
    };
  },
};

/** Úhel bodu na elipse od hlavní osy (parametrický, °). */
function ellipseAngle(v: OpView, p: Vec2): number {
  const [c, e] = [pt(v, 0), pt(v, 1)];
  const rot = Math.atan2(e.y - c.y, e.x - c.x);
  const [dx, dy] = [p.x - c.x, p.y - c.y];
  const x = dx * Math.cos(rot) + dy * Math.sin(rot);
  const y = -dx * Math.sin(rot) + dy * Math.cos(rot);
  const a = Math.hypot(e.x - c.x, e.y - c.y);
  const b = a * ellipseRatio(v, pt(v, 2));
  return Math.atan2(y / b, x / a) * DEG;
}

/** Poměr poloos z bodu třetího kroku (vzdálenost od hlavní osy / hlavní poloosa), nejvýš 1. */
function ellipseRatio(v: OpView, p: Vec2): number {
  const [c, e] = [pt(v, 0), pt(v, 1)];
  const a = Math.hypot(e.x - c.x, e.y - c.y);
  const b =
    v.typed(0) && v.inputs.length === 2
      ? (v.num(0) ?? 0)
      : Math.abs(((p.x - c.x) * -(e.y - c.y) + (p.y - c.y) * (e.x - c.x)) / a);
  return Math.min(1, Math.max(1e-3, b / a));
}

export const ELLIPSE: EditOp = {
  options: { O: 'eliptický oblouk' },
  steps: (v) => [
    point('Elipsa: klikni na střed'),
    point('Elipsa: konec hlavní poloosy (délka a natočení); klik, nebo délka + Enter'),
    point('Elipsa: druhá poloosa kurzorem; klik, nebo číslo + Enter (O = eliptický oblouk)'),
    ...(v.opt.has('O')
      ? [point('Eliptický oblouk: začátek (úhel kurzorem)'), point('Eliptický oblouk: konec; klik')]
      : []),
  ],
  fields: (v) => (v.inputs.length === 2 ? ['Poloosa'] : null),
  live(v, next) {
    if (v.inputs.length !== 2) return [null];
    const [c, e] = [pt(v, 0), pt(v, 1)];
    const a = Math.hypot(e.x - c.x, e.y - c.y);
    return [Math.abs(((next.point.x - c.x) * -(e.y - c.y) + (next.point.y - c.y) * (e.x - c.x)) / a)];
  },
  command(v, next) {
    if (v.inputs.length < 2) return null;
    const [c, e] = [pt(v, 0), pt(v, 1)];
    const third = v.inputs.length >= 3 ? pt(v, 2) : next.point;
    const ratio =
      v.inputs.length === 2 ? ellipseRatio(v, next.point) : ellipseRatio({ ...v, typed: () => false }, third);
    const arc =
      v.opt.has('O') && v.inputs.length === 4
        ? { fromDeg: ellipseAngle(v, pt(v, 3)), toDeg: ellipseAngle(v, next.point) }
        : {};
    return { name: 'draft.ellipse', params: { ...v.create(), center: xy(c), axisEnd: xy(e), ratio, ...arc } };
  },
};

export const SPLINE: EditOp = {
  options: { U: 'uzavřít' },
  // Kroky nekončí – křivku dokončí Enter (AutoCAD SPLINE); klik vždy přidá bod.
  steps: (v) =>
    Array.from({ length: v.inputs.length + 2 }, (_, i) =>
      point(
        i === 0
          ? 'Volná křivka: klikni na první bod'
          : 'Volná křivka: další bod; Enter dokončí (U = uzavřít)',
      ),
    ),
  enter(v) {
    if (v.inputs.length < 2) return null;
    return {
      name: 'draft.spline',
      params: { ...v.create(), points: v.inputs.map((i) => xy(i.point)), closed: v.opt.has('U') },
    };
  },
  command: () => null,
};

export const HATCH_PICK: EditOp = {
  options: { I: 'bez ostrůvků' },
  steps: () => [
    { kind: 'point', free: true, hint: 'Šrafa klikem: klikni do uzavřené oblasti (I = bez ostrůvků)' },
  ],
  command: (v, next) => ({
    name: 'draft.hatchAt',
    params: { ...v.create(true), point: xy(next.point), islands: !v.opt.has('I') },
  }),
};
