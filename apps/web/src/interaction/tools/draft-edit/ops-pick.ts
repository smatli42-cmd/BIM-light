// Úpravy 2D kresby, které se zadávají klikem na položky (ED1; chování AutoCADu): Odsadit, Zaoblit, Zkosit,
// Rozdělit, Spojit, Rozložit, Kopírovat vlastnosti. Jen popis kroků a příkazu jádra – zbytek je motor.
import { draftCornerPoint, distanceToShape, nearestVertex } from '@bim-light/core';
import type { EditCmd, EditInput, EditOp, OpView } from './op-types.ts';

const pick = (hint: string) => ({ kind: 'pick' as const, hint });
const point = (hint: string) => ({ kind: 'point' as const, hint });
const at = (i: EditInput) => ({ x: i.point.x, y: i.point.y });
const first = (v: OpView) => v.inputs[0] as EditInput;

/** Položky k odsazení: výběr předem (všechny, připomínka uživatele 2026-12-15), jinak kliknutá. */
const offsetIds = (v: OpView): string[] =>
  v.sel.length ? [...v.sel] : v.inputs[0]?.id ? [v.inputs[0].id] : [];

/** Vzdálenost kurzoru od nejbližší odsazované položky (živý náhled). */
function offsetLive(v: OpView, p: { x: number; y: number }): number | null {
  const ds = offsetIds(v).flatMap((id) => {
    const d = v.draft(id);
    return d ? [distanceToShape(d.shape, p)] : [];
  });
  return ds.length ? Math.min(...ds) : null;
}

export const OFFSET: EditOp = {
  steps: (v) => {
    const side = point('Odsadit: táhni na stranu – vzdálenost podle kurzoru; klik, nebo číslo + Enter');
    if (v.sel.length) return [side];
    return [pick('Odsadit: klikni na čáru, oblouk, kružnici nebo křivku (nebo vyber víc předem)'), side];
  },
  fields: () => ['Vzdálenost'],
  options: { B: 'bodem (bez čísla)' },
  live: (v, next) => [offsetIds(v).length ? offsetLive(v, next.point) : null],
  command(v, next) {
    const ids = offsetIds(v);
    if (!ids.length) return null;
    const typed = v.opt.has('B') ? null : v.num(0);
    const distance = typed ?? offsetLive(v, next.point);
    if (distance === null || distance <= 0) return null;
    return { name: 'draft.offset', params: { ids, distance, side: at(next) } };
  },
};

/** Roh, od kterého se táhne poloměr / vzdálenost: dvě položky, nebo vrchol křivky (volba K). */
function cornerOf(v: OpView): { x: number; y: number } | null {
  const [a, b] = v.inputs;
  const da = v.draft(a?.id ?? null);
  if (!a || !da) return null;
  if (v.opt.has('K')) return nearestVertex(da.shape, a.point);
  const db = v.draft(b?.id ?? null);
  return b && db ? draftCornerPoint(da.shape, a.point, db.shape, b.point) : null;
}

/** Velikost úpravy rohu: napsané číslo, jinak vzdálenost kurzoru od rohu (živý náhled). */
function cornerSize(v: OpView, next: EditInput): number | null {
  if (v.typed(0)) return v.num(0);
  const c = cornerOf(v);
  return c ? Math.hypot(next.point.x - c.x, next.point.y - c.y) : null;
}

function corner(
  name: 'draft.fillet' | 'draft.chamfer',
  v: OpView,
  next: EditInput,
  extra: (size: number) => object,
): EditCmd | null {
  const a = v.inputs[0] ?? next;
  if (!a.id) return null;
  const trim = v.opt.has('O') ? { trim: false } : {};
  const pa = { id: a.id, point: at(a) };
  const size = cornerSize(v, next) ?? 0;
  if (v.opt.has('K')) return { name, params: { a: pa, polyline: true, ...trim, ...extra(size) } };
  const b = v.inputs[1] ?? next;
  if (!b.id || v.inputs.length < 1) return null;
  return { name, params: { a: pa, b: { id: b.id, point: at(b) }, ...trim, ...extra(size) } };
}

/** Kroky rohu: vybrat položky, pak (bez čísla napsaného předem) táhnout velikost; rovnoběžky bez tahu. */
const cornerSteps = (what: string, size: string) => (v: OpView) => {
  const picks = v.opt.has('K')
    ? [pick(`${what}: klikni na křivku – upraví se všechny rohy`)]
    : [
        pick(`${what}: klikni na první čáru (u části, která zůstane)`),
        pick(`${what}: klikni na druhou čáru`),
      ];
  const parallel = !v.opt.has('K') && v.inputs.length >= 2 && !cornerOf(v);
  // Číslo napsané předem = zkratka bez tahu; napsané až při tahu potvrdí Enter (krok zůstává).
  const early = v.typed(0) && v.inputs.length < picks.length;
  if (early || parallel) return picks;
  return [...picks, point(`${what}: táhni od rohu – ${size} podle kurzoru; klik, nebo číslo + Enter`)];
};

export const FILLET: EditOp = {
  steps: cornerSteps('Zaoblit', 'poloměr'),
  fields: () => ['Poloměr'],
  // Nula = ostrý roh (AutoCAD FILLET 0).
  rules: [0],
  options: { K: 'křivka', O: 'bez oříznutí' },
  live: (v, next) => [cornerSize(v, next)],
  command: (v, next) => corner('draft.fillet', v, next, (radius) => ({ radius })),
};

export const CHAMFER: EditOp = {
  steps: cornerSteps('Zkosit', 'vzdálenost'),
  fields: (v) => (v.opt.has('U') ? ['Vzdálenost', 'Úhel'] : ['Vzdálenost 1', 'Vzdálenost 2']),
  rules: [0, 0],
  options: { K: 'křivka', O: 'bez oříznutí', U: 'úhlem' },
  live: (v, next) => [cornerSize(v, next)],
  command(v, next) {
    return corner('draft.chamfer', v, next, (d1) =>
      v.opt.has('U') ? { d1, angleDeg: v.num(1) ?? 45 } : { d1, d2: v.num(1) ?? d1 },
    );
  },
};

export const BREAK: EditOp = {
  steps: () => [
    pick('Rozdělit: klikni na položku v místě rozdělení'),
    point('Rozdělit: druhý bod vyřízne kus mezi body; Enter = rozdělit jen v prvním bodě'),
  ],
  command: (v, next) => {
    const a = first(v);
    return a.id ? { name: 'draft.break', params: { id: a.id, at: at(a), at2: at(next) } } : null;
  },
  enter: (v) => {
    const a = v.inputs[0];
    return a?.id ? { name: 'draft.break', params: { id: a.id, at: at(a) } } : null;
  },
};

export const JOIN: EditOp = {
  selection: 'toggle',
  idleHint: (v) =>
    `Spojit: klikem nebo oknem vyber navazující čáry, oblouky a křivky (vybráno ${v.sel.length}), Enter spojí`,
  steps: () => [],
  command: () => null,
  enter: (v) => (v.sel.length > 1 ? { name: 'draft.join', params: { ids: [...v.sel] } } : null),
};

export const EXPLODE: EditOp = {
  steps: (v) => [
    pick(
      v.sel.length
        ? `Rozložit: Enter rozloží vybrané (${v.sel.length}), nebo klikni na další položku`
        : 'Rozložit: klikni na křivku, obdélník nebo šrafu (nebo vyber víc předem a Enter)',
    ),
  ],
  command: (_v, next) => (next.id ? { name: 'draft.explode', params: { ids: [next.id] } } : null),
  enter: (v) => (v.sel.length ? { name: 'draft.explode', params: { ids: [...v.sel] } } : null),
};

export const MATCH: EditOp = {
  // Výběr předem = cíle (AutoCAD MATCHPROP): klik na vzor přenese vlastnosti na celý výběr.
  steps: (v) =>
    v.sel.length
      ? [pick(`Kopírovat vlastnosti: klikni na vzor – dostane ho vybraných ${v.sel.length}`)]
      : [
          pick('Kopírovat vlastnosti: klikni na položku, ze které se vlastnosti vezmou'),
          pick('Kopírovat vlastnosti: klikej na položky, které je dostanou (Esc končí)'),
        ],
  keep: 1,
  command: (v, next) => {
    if (v.sel.length && next.id) {
      const ids = v.sel.filter((id) => id !== next.id);
      return ids.length ? { name: 'draft.matchProps', params: { from: next.id, ids } } : null;
    }
    const from = v.inputs[0]?.id;
    return from && next.id && next.id !== from
      ? { name: 'draft.matchProps', params: { from, ids: [next.id] } }
      : null;
  },
};
