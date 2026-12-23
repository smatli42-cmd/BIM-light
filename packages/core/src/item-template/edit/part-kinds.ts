// Druhy dílů pro nabídku „Přidat díl“ a změnu tvaru (PS6): registr – editor i příkaz addPart berou seznam odsud.
// Nový tvar (Rotace, Trubka, Přechod) = jeden záznam; druh, který tu není, editor ukáže jen ke čtení.
import { CUT_ROLE, type CustomTemplateDef, type PartDef, type PartShape } from '../custom-types.ts';
import { partMountOf } from '../furniture-part.ts';
import { evaluateDraft } from './draft-eval.ts';
import { half, minus } from './expr.ts';
import { sizeExpr } from './size-expr.ts';

export interface PartKind {
  readonly key: string;
  readonly label: string;
  /** Druh tvaru v datech; výřez je kvádr s rolí `výřez`. */
  readonly shape: PartShape['kind'];
  readonly cut?: true;
  /** Potřebuje profil projektu (profil po dráze). */
  readonly needsProfile?: true;
  readonly make: (o: { dx: number; dy: number; dz: number; profileId: string }) => PartShape;
}

const rectangle = (dx: number, dy: number): readonly (readonly [number, number])[] => [
  [0, 0],
  [dx, 0],
  [dx, dy],
  [0, dy],
];

/** Měkký povrch do rozměru dílu: zaoblení a prošití se vejdou i do nízkého nebo úzkého dílu. */
const soft = (dx: number, dy: number, dz: number): PartShape => ({
  ...{ kind: 'cushion', axis: 'z', pattern: 'squares', pitch: '150' },
  depth: String(Math.min(15, Math.floor(dz / 4))),
  radius: String(Math.max(1, Math.min(20, Math.floor(Math.min(dx, dy, dz) / 5)))),
});

export const PART_KINDS: readonly PartKind[] = [
  { key: 'box', label: 'Kvádr', shape: 'box', make: () => ({ kind: 'box' }) },
  {
    key: 'roundedBox',
    label: 'Zaoblený kvádr',
    shape: 'roundedBox',
    make: () => ({ kind: 'roundedBox', r: '10' }),
  },
  { key: 'cylinder', label: 'Válec', shape: 'cylinder', make: () => ({ kind: 'cylinder', axis: 'z' }) },
  {
    key: 'extrusion',
    label: 'Vytažený obrys',
    shape: 'extrusion',
    make: ({ dx, dy }) => ({
      kind: 'extrusion',
      axis: 'z',
      fit: 'stretch',
      contour: { points: rectangle(dx, dy) },
    }),
  },
  {
    key: 'pathProfile',
    label: 'Profil po dráze',
    shape: 'pathProfile',
    needsProfile: true,
    make: ({ dx, profileId }) => ({
      kind: 'pathProfile',
      profileId,
      path: [
        { x: 0, y: 0, z: 0 },
        { x: dx, y: 0, z: 0 },
      ],
    }),
  },
  {
    key: 'cushion',
    label: 'Měkký povrch',
    shape: 'cushion',
    make: ({ dx, dy, dz }) => soft(dx, dy, dz),
  },
  { key: 'cut', label: 'Výřez', shape: 'box', cut: true, make: () => ({ kind: 'box' }) },
];

/** Druh dílu podle dat; undefined = novější tvar, který editor neumí upravit. */
export const partKindOf = (p: PartDef): PartKind | undefined =>
  p.role === CUT_ROLE && p.shape.kind === 'box'
    ? PART_KINDS.find((k) => k.cut)
    : PART_KINDS.find((k) => !k.cut && k.shape === p.shape.kind);

/** Volné id dílu (`p1`, `p2`…) – krátké, ať se cesta ke vzorci dá číst. */
export function freePartId(d: CustomTemplateDef): string {
  const used = new Set(d.parts.map((p) => p.id));
  let n = 1;
  while (used.has(`p${n}`)) n++;
  return `p${n}`;
}

/** Volný název dílu („Kvádr“, „Kvádr 2“). */
export function freePartName(d: CustomTemplateDef, base: string): string {
  const used = new Set(d.parts.map((p) => p.name));
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

const tidy = (v: number) => Math.max(10, Math.round(v / 20) * 10);

/** Tvar položený na desku: osa míří od desky ven, obrys a prošití leží v její ploše (STAV-calouneni 11). */
function onBoard(k: PartKind, o: { dx: number; dy: number; dz: number; profileId: string }): PartShape {
  const shape = k.make({ ...o, dy: o.dz, dz: o.dy });
  return 'axis' in shape && shape.axis === 'z' ? ({ ...shape, axis: 'y' } as PartShape) : shape;
}

/** První díl čalounění vyplní celou plochu desky a tloušťku pěny. */
const filling = (d: CustomTemplateDef) => ({
  ...{ x: '0', y: '0', z: '0' },
  ...{ dx: sizeExpr(d, 'x'), dy: sizeExpr(d, 'y'), dz: sizeExpr(d, 'z') },
});

/** Nový díl doprostřed kusu (maketa: „Díl se postaví doprostřed kusu“): poloviční míry kusu, stojí na podlaze. */
export function newPart(
  d: CustomTemplateDef,
  k: PartKind,
  o: { role: string; name?: string; profileId?: string; size?: { dx: number; dy: number; dz: number } },
) {
  const { values } = evaluateDraft(d);
  const size = (axis: 'x' | 'y' | 'z', fallback: number) => {
    const v = values[sizeExpr(d, axis)] ?? Number(sizeExpr(d, axis));
    return typeof v === 'number' && v > 0 ? v : fallback;
  };
  const soft = partMountOf(d) === 'upholstery' && !k.cut;
  const first = soft && !d.parts.length && k.shape !== 'pathProfile';
  const fit = first ? (v: number) => v : tidy;
  const [dx, dy, dz] = [fit(size('x', 600)), fit(size('y', 400)), fit(size('z', 400))];
  const all = { dx, dy, dz, ...o.size, profileId: o.profileId ?? '' };
  const shape = soft ? onBoard(k, all) : k.make(all);
  const centered = (axis: 'x' | 'y', s: number) => half(minus(sizeExpr(d, axis), String(s)));
  const sizes = k.shape === 'pathProfile' ? {} : { dx: String(dx), dy: String(dy), dz: String(dz) };
  const part: PartDef = {
    id: freePartId(d),
    name: o.name?.trim() || freePartName(d, k.label),
    role: k.cut ? CUT_ROLE : o.role,
    shape,
    x: centered('x', dx),
    y: centered('y', dy),
    z: '0',
    ...sizes,
    ...(first && filling(d)),
  };
  return part;
}
