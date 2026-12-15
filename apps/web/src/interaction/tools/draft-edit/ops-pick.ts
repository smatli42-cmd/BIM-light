// Úpravy 2D kresby, které se zadávají klikem na položky (ED1; chování AutoCADu): Odsadit, Zaoblit, Zkosit,
// Rozdělit, Spojit, Rozložit, Kopírovat vlastnosti. Jen popis kroků a příkazu jádra – zbytek je motor.
import type { EditCmd, EditInput, EditOp, OpView } from './op-types.ts';

const pick = (hint: string) => ({ kind: 'pick' as const, hint });
const point = (hint: string) => ({ kind: 'point' as const, hint });
const at = (i: EditInput) => ({ x: i.point.x, y: i.point.y });
const first = (v: OpView) => v.inputs[0] as EditInput;

export const OFFSET: EditOp = {
  steps: () => [
    pick('Odsadit: napiš vzdálenost (bez čísla = bodem) a klikni na čáru, oblouk, kružnici nebo křivku'),
    point('Odsadit: klikni na stranu, kam odsadit (pak další položka, vzdálenost zůstane)'),
  ],
  fields: () => ['Vzdálenost'],
  defaults: [null],
  options: { B: 'bodem' },
  command(v, next) {
    const id = first(v).id;
    const d = v.num(0);
    if (!id) return null;
    if (v.opt.has('B') || d === null) return { name: 'draft.offset', params: { id, through: at(next) } };
    return { name: 'draft.offset', params: { id, distance: d, side: at(next) } };
  },
};

function corner(
  name: 'draft.fillet' | 'draft.chamfer',
  v: OpView,
  next: EditInput,
  extra: object,
): EditCmd | null {
  const a = v.opt.has('K') ? (v.inputs[0] ?? next) : v.inputs[0];
  if (!a?.id) return null;
  const trim = v.opt.has('O') ? { trim: false } : {};
  if (v.opt.has('K'))
    return { name, params: { a: { id: a.id, point: at(a) }, polyline: true, ...trim, ...extra } };
  if (!next.id) return null;
  return {
    name,
    params: { a: { id: a.id, point: at(a) }, b: { id: next.id, point: at(next) }, ...trim, ...extra },
  };
}

const cornerSteps = (what: string) => (v: OpView) =>
  v.opt.has('K')
    ? [pick(`${what}: klikni na křivku – upraví se všechny rohy`)]
    : [
        pick(`${what}: klikni na první čáru (u části, která zůstane)`),
        pick(`${what}: klikni na druhou čáru – náhled ukáže výsledek`),
      ];

export const FILLET: EditOp = {
  steps: cornerSteps('Zaoblit'),
  fields: () => ['Poloměr'],
  defaults: [10],
  options: { K: 'křivka', O: 'bez oříznutí' },
  command: (v, next) => corner('draft.fillet', v, next, { radius: v.num(0) ?? 0 }),
};

export const CHAMFER: EditOp = {
  steps: cornerSteps('Zkosit'),
  fields: (v) => (v.opt.has('U') ? ['Vzdálenost', 'Úhel'] : ['Vzdálenost 1', 'Vzdálenost 2']),
  defaults: [10, null],
  options: { K: 'křivka', O: 'bez oříznutí', U: 'úhlem' },
  command(v, next) {
    const d1 = v.num(0) ?? 0;
    const extra = v.opt.has('U') ? { d1, angleDeg: v.num(1) ?? 45 } : { d1, d2: v.num(1) ?? d1 };
    return corner('draft.chamfer', v, next, extra);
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
    `Spojit: klikem vyber navazující čáry, oblouky a křivky (vybráno ${v.sel.length}), Enter spojí, Esc končí`,
  steps: () => [],
  command: () => null,
  enter: (v) => (v.sel.length > 1 ? { name: 'draft.join', params: { ids: [...v.sel] } } : null),
};

export const EXPLODE: EditOp = {
  steps: () => [pick('Rozložit: klikni na křivku, obdélník nebo šrafu; Enter = rozložit vybrané')],
  command: (_v, next) => (next.id ? { name: 'draft.explode', params: { ids: [next.id] } } : null),
  enter: (v) => (v.sel.length ? { name: 'draft.explode', params: { ids: [...v.sel] } } : null),
};

export const MATCH: EditOp = {
  steps: () => [
    pick('Kopírovat vlastnosti: klikni na položku, ze které se vlastnosti vezmou'),
    pick('Kopírovat vlastnosti: klikej na položky, které je dostanou (Esc končí)'),
  ],
  keep: 1,
  command: (v, next) => {
    const from = first(v).id;
    return from && next.id && next.id !== from
      ? { name: 'draft.matchProps', params: { from, ids: [next.id] } }
      : null;
  },
};
