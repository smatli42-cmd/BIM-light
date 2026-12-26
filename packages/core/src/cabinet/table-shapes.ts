// Generátor stolu na míru (atyp A4): deska a podnož z parametrů table.ts – rám (nohy a luby na tupo), nohy, nebo
// centrální noha s patkou z plechu. Dílce nesou klíč `table:…`, do stolu je vloží table-build.ts.
import type { Vec3 } from '../covering/frame.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Contour } from '../profile/types.ts';
import { customBaseProblem } from './custom-base.ts';
import type { CabinetProfilePart } from './profile-part.ts';
import { roleThickness } from './roles.ts';
import { aiLegProblem, legsFit } from './table-leg-shape.ts';
import { tableBars } from './table-bars.ts';
import { circleContour, footOf, TABLE_GEN, TABLE_TOP, type ShapedTable, type TableParams } from './table.ts';
import type { Board, Cabinet } from './types.ts';

type GenBoard = Omit<Board, 'id'>;
type GenPart = Omit<CabinetProfilePart, 'id'>;
export interface TableShapes {
  readonly boards: readonly GenBoard[];
  readonly parts: readonly GenPart[];
}

type Roles = Cabinet['roles'];
/** Stůl s podnoží z profilu knihovny. */
type ProfileTable = ShapedTable & { readonly profileId: Id };

function topBoard(p: TableParams, roles: Roles, outline?: Contour): GenBoard {
  const t = roleThickness(roles, 'tableTop');
  return {
    gen: TABLE_TOP,
    role: 'tableTop',
    name: 'deska stolu',
    orientation: 'flat',
    ...{ x: 0, y: 0, z: p.height - t, length: p.width, width: p.depth, thickness: t },
    ...(p.shape === 'round' ? { outline: circleContour(p.width) } : outline && { outline }),
  };
}

const part = (gen: string, name: string, path: Vec3[], profileId: Id, roll = 0): GenPart => ({
  gen,
  name,
  role: 'base',
  profileId,
  path,
  ...(roll && { roll }),
});

function pedestal(p: ProfileTable, roles: Roles, under: number): TableShapes {
  const f = footOf(p);
  const t = roleThickness(roles, 'base');
  const [cx, cy] = [p.width / 2, p.depth / 2];
  const foot: GenBoard = {
    gen: 'table:foot',
    role: 'base',
    name: 'patka',
    orientation: 'flat',
    ...{ x: cx - f / 2, y: cy - f / 2, z: 0, length: f, width: f, thickness: t },
    outline: circleContour(f),
  };
  const path = [
    { x: cx, y: cy, z: t },
    { x: cx, y: cy, z: under },
  ];
  return { boards: [foot], parts: [part('table:column', 'sloup', path, p.profileId)] };
}

/** Vygenerované dílce stolu: deska a podnož bez smazaných `removed` (bez id; prázdná podnož, když profil v projektu není). */
export function tableShapes(
  model: Model,
  roles: Roles,
  t: ShapedTable,
  removed: ReadonlySet<string> = new Set(),
): TableShapes {
  const top = topBoard(t, roles, t.outline);
  const under = top.z;
  const prof = t.base !== 'custom' && t.profileId ? model.profiles[t.profileId] : undefined;
  if (!prof) return { boards: [top], parts: [] };
  const p: ProfileTable = { ...t, profileId: prof.id };
  if (p.base === 'pedestal') {
    const s = pedestal(p, roles, under);
    return { boards: [top, ...s.boards], parts: s.parts };
  }
  const parts = tableBars(model, p, under, removed).map((b) => {
    const [foot, head] = [b.path[0] as Vec3, b.path[1] as Vec3];
    const leans = b.kind === 'leg' && Math.hypot(head.x - foot.x, head.y - foot.y) > 0.01;
    return {
      ...part(`${TABLE_GEN}${b.key}`, b.name, [...b.path], b.profileId, b.roll),
      ...(b.taper && { taper: b.taper }),
      ...((leans || b.taper) && { level: true }),
      ...(b.typeId && { typeId: b.typeId }),
    };
  });
  return { boards: [top], parts };
}

/** Proč stůl nejde postavit (hláška příkazu); null = v pořádku. */
export function tableProblem(model: Model, roles: Roles, p: ShapedTable): string | null {
  const t = roleThickness(roles, 'tableTop');
  if (p.width < 300 || p.depth < 300) return 'Deska stolu musí mít aspoň 300 × 300 mm';
  if (p.height < t + 200) return `Výška stolu musí být aspoň ${t + 200} mm (deska ${t} mm a podnož)`;
  if (p.base === 'custom') return customBaseProblem(model, roles, p);
  const prof = p.profileId ? model.profiles[p.profileId] : undefined;
  if (!prof) return `Profil ${p.profileId} v projektu není`;
  if (p.base === 'pedestal') {
    const f = footOf(p);
    return f > Math.min(p.width, p.depth) ? `Patka ø ${f} je větší než deska` : null;
  }
  const under = p.height - t;
  if (!legsFit(model, prof, p, under))
    return 'Nohy se pod desku nevejdou – zmenši jejich odsazení, sklon nebo průřez';
  const own = (p.bars ?? []).filter((b) => b.key.startsWith('leg:'));
  return [undefined, ...own].map((b) => aiLegProblem(model, p, b, under)).find(Boolean) ?? null;
}
